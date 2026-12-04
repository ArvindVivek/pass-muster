// FROZEN SIGNATURES (main session, Nov 28). A2 owns this file and replaces the bodies; A4 imports
// these names. Do not change a signature without telling the main session.
//
// The Board view (docs/design.md section 5): one read of every table, then the engine and the
// weak evidence rule. Reads only: no Jira or Confluence call and no AI, so the Board stays fast
// and costs nothing to open.
import type { BoardView, EvidenceKind, ReqRow, RowFlag } from '../contracts';
import { checkPlan, computeScore, requirements, RULES_CHECKED_ON, shortestPath } from '../engine';
import { todayUtc } from '../engine/dates';
import { rowCost } from '../engine/score';
import type { EngineState, Status } from '../engine/types';
import {
  lastAssessment, listChecks, listEvidence, listPlanItems, listStatuses,
  type EvidenceCheckRow, type EvidenceLinkRow, type PlanItemRow, type StatusRow,
} from '../store/repo';
import { getConditionalDate, getSeedState, getSettings, type Settings } from '../store/settings';
import { NOTHING_RUNNING, runningJobs } from './runningJobs';
import { seedFailure } from './seedStatus';
import { isMetFamily, weakEvidence, WHY_DRAFT, WHY_NO_EVIDENCE, WHY_OFF_TOPIC, WHY_PARTLY } from './evidence';

/** Everything the Board and the fix plan read, in one round of queries. */
export interface BoardData {
  settings: Settings; conditionalDate: string | null; seed: 'none' | 'loaded'; seedFailed: string | null;
  statuses: StatusRow[]; planItems: PlanItemRow[]; links: EvidenceLinkRow[]; checks: EvidenceCheckRow[];
}

export async function loadBoardData(): Promise<BoardData> {
  const [settings, conditionalDate, seed, statuses, planItems, links, checks] = await Promise.all([
    getSettings(), getConditionalDate(), getSeedState(), listStatuses(), listPlanItems(), listEvidence(), listChecks(),
  ]);
  return { settings, conditionalDate, seed: seed.state, seedFailed: await seedFailure(seed), statuses, planItems, links, checks };
}

/** The engine's input from stored rows. A requirement with no row is not_assessed. */
export function engineStateOf(statuses: StatusRow[], planItems: PlanItemRow[]): EngineState {
  const st: EngineState['statuses'] = {};
  for (const r of statuses) st[r.reqId] = { reqId: r.reqId, status: r.status, partial: r.partial };
  return {
    statuses: st,
    planItems: planItems.map((p) => ({ reqId: p.reqId, jiraKey: p.jiraKey, ownerAccountId: p.ownerAccountId, dueDate: p.dueDate, state: p.state })),
  };
}

/**
 * Where an evidence link opens. Site-relative, so the UI's router.open() resolves it on the
 * person's own site; a URL is shown as it was pasted and never fetched.
 */
export function evidenceUrl(kind: EvidenceKind, ref: string): string {
  if (kind === 'confluence_page') return `/wiki/pages/viewpage.action?pageId=${encodeURIComponent(ref)}`;
  if (kind === 'jira_issue') return `/browse/${encodeURIComponent(ref)}`;
  return ref;
}

const FLAG_OF_WHY: Record<string, RowFlag> = {
  [WHY_NO_EVIDENCE]: 'no_evidence', [WHY_DRAFT]: 'draft', [WHY_OFF_TOPIC]: 'off_topic', [WHY_PARTLY]: 'partly',
};

// Higher is better, the same order the weak rule uses to pick a requirement's best verdict.
const VERDICT_RANK = { off_topic: 0, partly: 1, on_topic: 2 } as const;

function newestFirst(a: EvidenceCheckRow, b: EvidenceCheckRow): number {
  if (a.checkedAt !== b.checkedAt) return a.checkedAt < b.checkedAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** The check whose quote and reason the row shows: the draft flag, else the best AI verdict. */
function shownCheck(mine: EvidenceCheckRow[], flags: RowFlag[], aiOn: boolean): EvidenceCheckRow | null {
  const ok = mine.filter((c) => !c.failed);
  if (flags.includes('draft')) return ok.find((c) => c.flagDraft) ?? null;
  if (!aiOn) return null;
  let best: EvidenceCheckRow | null = null;
  for (const c of ok) {
    if (!c.verdict) continue;
    if (!best || VERDICT_RANK[c.verdict] > VERDICT_RANK[best.verdict!]) best = c;   // `ok` is newest first
  }
  return best;
}

export function boardFrom(d: BoardData, today = todayUtc()): BoardView {
  const aiOn = d.settings.aiOn;
  const state = engineStateOf(d.statuses, d.planItems);
  const score = computeScore(state);
  const plan = checkPlan(state, { today, ...(d.conditionalDate ? { conditionalDate: d.conditionalDate } : {}) });
  const path = shortestPath(state);

  const statusOf = new Map(d.statuses.map((s) => [s.reqId, s]));
  const confirmed = d.links.filter((l) => l.state === 'confirmed');
  const reqs = requirements();
  const weak = weakEvidence(
    reqs.map((req) => ({ req, status: (statusOf.get(req.id)?.status ?? 'not_assessed') as Status })),
    confirmed, d.checks, { aiOn },
  );
  const whyOf = new Map(weak.items.map((i) => [i.reqId, i.why]));
  const sortedChecks = [...d.checks].sort(newestFirst);

  const rows: ReqRow[] = reqs.map((req) => {
    const s = statusOf.get(req.id);
    const status = s?.status ?? 'not_assessed';
    const links = confirmed.filter((l) => l.reqId === req.id);
    const linkIds = new Set(links.map((l) => l.id));
    const mine = sortedChecks.filter((c) => c.reqId === req.id && linkIds.has(c.evidenceId));
    const flags: RowFlag[] = [];
    const why = whyOf.get(req.id);
    const weakFlag = why ? FLAG_OF_WHY[why] : undefined;
    if (weakFlag) flags.push(weakFlag);
    // A link whose newest check failed shows "Could not check this one"; it is never weak.
    const newestPerLink = new Map<string, EvidenceCheckRow>();
    for (const c of mine) if (!newestPerLink.has(c.evidenceId)) newestPerLink.set(c.evidenceId, c);
    if ([...newestPerLink.values()].some((c) => c.failed)) flags.push('check_failed');
    const shown = shownCheck(mine, flags, aiOn);
    const item = d.planItems.find((p) => p.reqId === req.id && p.state === 'open') ?? d.planItems.find((p) => p.reqId === req.id);
    return {
      id: req.id, family: req.family, shortName: req.shortName, plainName: req.plainName, points: req.points,
      ...(req.partialKind ? { partialKind: req.partialKind } : {}), neverOnPlan: req.neverOnPlan,
      status, partial: s?.partial ?? 'none', cost: rowCost(req, s).cost,
      // A requirement already Met (or not applicable) has nothing left to confirm.
      readyToConfirm: Boolean(s?.readyToConfirm) && !isMetFamily(status) && status !== 'na',
      confirmedBy: s?.confirmedBy ?? null, confirmedAt: s?.confirmedAt ?? null, note: s?.note ?? null,
      jiraKey: item?.jiraKey ?? null,
      evidence: links.map((l) => ({ id: l.id, kind: l.kind, title: l.title, url: evidenceUrl(l.kind, l.ref) })),
      flags,
      quote: shown?.quote ?? null, reason: shown?.reason ?? null,
    };
  });

  return {
    projectKey: d.settings.projectKey, hasConfluence: d.settings.hasConfluence, aiOn,
    score, plan, path, weak, rows, lastAssessment: null,
    rulesCheckedOn: RULES_CHECKED_ON, seed: d.seed, seedFailed: d.seedFailed,
    running: { check: null, seed: null },
  };
}

/**
 * The whole Board view, read from SQL and KVS and computed by the engine (design.md section 5).
 * `rows` has all 110 requirements, with `jiraKey` from the plan item and `flags` from the weak
 * evidence rule and the newest check. Reads only: no Jira or Confluence calls, no AI. `owner`
 * (the resolver's context.accountId, never a payload value) adds that person's running check and
 * sample load; without it, `running` is empty.
 */
export async function buildBoard(owner?: string): Promise<BoardView> {
  const [data, last, running] = await Promise.all([
    loadBoardData(), lastAssessment(), owner ? runningJobs(owner) : NOTHING_RUNNING,
  ]);
  const view = boardFrom(data);
  view.lastAssessment = last ? { score: last.score, allowed: last.allowed, savedAt: last.savedAt } : null;
  view.running = { ...running };
  return view;
}
