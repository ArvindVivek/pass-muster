// Weak evidence (docs/design.md section 4, "Weak evidence"), computed at read time from the
// statuses, the confirmed links and the stored checks. It is a list with points, not a second
// score: the score never depends on it, and AI only feeds rule (c).
import type { WeakItem } from '../contracts';
import type { Requirement, Status } from '../engine/types';
import type { EvidenceCheckRow, EvidenceLinkRow, Verdict } from '../store/repo';

export const WHY_NO_EVIDENCE = 'No evidence linked';
export const WHY_DRAFT = 'Evidence is a draft';
export const WHY_OFF_TOPIC = 'Evidence is off topic';
export const WHY_PARTLY = 'Evidence covers only part of it';

// The Met family: a person has said the requirement is in place. 'na' is not in it, because a
// requirement that does not apply needs no evidence.
const MET_FAMILY: ReadonlySet<Status> = new Set<Status>(['met', 'met_enduring_exception', 'met_temporary_deficiency']);

export function isMetFamily(status: Status): boolean {
  return MET_FAMILY.has(status);
}

/**
 * Points at risk if this evidence fails: the requirement's points, and the full 5 for the two
 * partial-credit requirements, because weak evidence puts the whole requirement in doubt, not
 * only the part that partial credit covers.
 */
export function pointsAtRisk(req: Requirement): number {
  return req.partialKind ? 5 : req.points;
}

// Higher is better: one on-topic piece of evidence is enough to back the requirement.
const VERDICT_RANK: Record<Verdict, number> = { off_topic: 0, partly: 1, on_topic: 2 };

function newestFirst(a: EvidenceCheckRow, b: EvidenceCheckRow): number {
  if (a.checkedAt !== b.checkedAt) return a.checkedAt < b.checkedAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/**
 * The weak list. A Met-family requirement is weak when (a) it has no confirmed link, (b) its
 * newest check is flagged draft, or (c) its best AI verdict is off_topic or partly. The first
 * rule that holds gives the reason. Rule (c) is skipped when AI is off. A failed check never
 * counts as weak: it shows "Could not check this one" instead.
 */
export function weakEvidence(
  rows: { req: Requirement; status: Status }[],
  links: EvidenceLinkRow[],
  checks: EvidenceCheckRow[],
  opts?: { aiOn?: boolean },
): { points: number; items: WeakItem[] } {
  const aiOn = opts?.aiOn !== false;
  const confirmed = new Map<string, Set<string>>();
  for (const l of links) {
    if (l.state !== 'confirmed') continue;
    const set = confirmed.get(l.reqId) ?? new Set<string>();
    set.add(l.id);
    confirmed.set(l.reqId, set);
  }

  const items: WeakItem[] = [];
  for (const { req, status } of rows) {
    if (!isMetFamily(status)) continue;
    const linkIds = confirmed.get(req.id);
    const why = weakWhy(req.id, linkIds, checks, aiOn);
    if (why) items.push({ reqId: req.id, points: pointsAtRisk(req), why });
  }

  items.sort((a, b) => b.points - a.points || (a.reqId < b.reqId ? -1 : a.reqId > b.reqId ? 1 : 0));
  return { points: items.reduce((sum, i) => sum + i.points, 0), items };
}

function weakWhy(reqId: string, linkIds: Set<string> | undefined, checks: EvidenceCheckRow[], aiOn: boolean): string | null {
  if (!linkIds || linkIds.size === 0) return WHY_NO_EVIDENCE;
  // Only checks of this requirement's confirmed links count, and never a failed one.
  const mine = checks.filter((c) => c.reqId === reqId && linkIds.has(c.evidenceId) && !c.failed).sort(newestFirst);
  if (mine[0]?.flagDraft) return WHY_DRAFT;
  if (!aiOn) return null;
  let best: Verdict | null = null;
  for (const c of mine) {
    if (c.verdict && (best === null || VERDICT_RANK[c.verdict] > VERDICT_RANK[best])) best = c.verdict;
  }
  if (best === 'off_topic') return WHY_OFF_TOPIC;
  if (best === 'partly') return WHY_PARTLY;
  return null;
}
