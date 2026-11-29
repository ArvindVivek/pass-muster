// An in-memory stand-in for src/store/repo.ts with the same write rules: upsertStatus replaces
// every column but seed_tag (COALESCE), upsertPlanItem is keyed by jira_key when one is given,
// and insertAssessment hands back the same objects it was given (as the real one does).
// Use: vi.mock('../../src/store/repo', async () => (await import('../services/fakeRepo')).repoModule());
import type { AssessmentRow } from '../../src/contracts';
import { addDays } from '../../src/engine/dates';
import { requirements } from '../../src/engine';
import { getRequirement } from '../../src/engine/table';
import { SAMPLE_GAPS, SAMPLE_SPECIAL, SEED_TAG } from '../../src/seed/sampleCompany';
import { EVIDENCE_PAGES } from '../../src/seed/evidenceTexts';
import type {
  CheckInput, EvidenceCheckRow, EvidenceInput, EvidenceLinkRow, PlanItemInput, PlanItemRow, PlanState, StatusInput, StatusRow,
} from '../../src/store/repo';

let counter = 0;
const nextId = (p: string): string => `${p}-${++counter}`;
const now = (): string => new Date().toISOString();

export const db = {
  statuses: new Map<string, StatusRow>(),
  plan: new Map<string, PlanItemRow>(),
  links: new Map<string, EvidenceLinkRow>(),
  checks: [] as EvidenceCheckRow[],
  assessments: [] as AssessmentRow[],
  writes: [] as { fn: string; input: unknown }[],
  reset(): void {
    this.statuses.clear(); this.plan.clear(); this.links.clear();
    this.checks = []; this.assessments = []; this.writes = []; counter = 0;
  },
};

export const fakeRepo = {
  async upsertStatus(input: StatusInput): Promise<void> {
    db.writes.push({ fn: 'upsertStatus', input });
    const old = db.statuses.get(input.reqId);
    db.statuses.set(input.reqId, {
      reqId: input.reqId, status: input.status, partial: input.partial ?? 'none', readyToConfirm: !!input.readyToConfirm,
      confirmedBy: input.confirmedBy ?? null, confirmedAt: input.confirmedAt ?? null, note: input.note ?? null,
      seedTag: input.seedTag ?? old?.seedTag ?? null, updatedAt: now(),
    });
  },
  async listStatuses(): Promise<StatusRow[]> {
    return [...db.statuses.values()].map((r) => ({ ...r }));
  },
  async upsertPlanItem(input: PlanItemInput): Promise<string> {
    db.writes.push({ fn: 'upsertPlanItem', input });
    const found = input.jiraKey ? [...db.plan.values()].find((p) => p.jiraKey === input.jiraKey) : undefined;
    const id = found?.id ?? input.id ?? nextId('plan');
    const old = db.plan.get(id);
    db.plan.set(id, {
      id, reqId: input.reqId, weakness: input.weakness, milestone: input.milestone ?? null,
      ownerAccountId: input.ownerAccountId ?? null, dueDate: input.dueDate ?? null, state: input.state ?? 'open',
      jiraKey: found ? found.jiraKey : (input.jiraKey ?? null), seedTag: input.seedTag ?? old?.seedTag ?? null, updatedAt: now(),
    });
    return id;
  },
  async setPlanStateByJiraKey(jiraKey: string, state: PlanState): Promise<number> {
    let n = 0;
    for (const p of db.plan.values()) if (p.jiraKey === jiraKey) { p.state = state; n++; }
    return n;
  },
  async listPlanItems(reqId?: string): Promise<PlanItemRow[]> {
    return [...db.plan.values()].filter((p) => !reqId || p.reqId === reqId).map((p) => ({ ...p }));
  },
  async addEvidence(input: EvidenceInput): Promise<EvidenceLinkRow> {
    db.writes.push({ fn: 'addEvidence', input });
    const row: EvidenceLinkRow = {
      id: input.id ?? nextId('ev'), reqId: input.reqId, kind: input.kind, ref: input.ref, title: input.title,
      state: input.state ?? 'confirmed', addedBy: input.addedBy, addedAt: now(), seedTag: input.seedTag ?? null,
    };
    db.links.set(row.id, row);
    return { ...row };
  },
  async removeEvidence(id: string): Promise<boolean> {
    db.checks = db.checks.filter((c) => c.evidenceId !== id);
    return db.links.delete(id);
  },
  async listEvidence(reqId?: string): Promise<EvidenceLinkRow[]> {
    return [...db.links.values()].filter((l) => !reqId || l.reqId === reqId).map((l) => ({ ...l }));
  },
  async upsertCheck(input: CheckInput): Promise<void> {
    db.checks = db.checks.filter((c) => !(c.evidenceId === input.evidenceId && c.reqId === input.reqId));
    db.checks.push({ ...input, id: nextId('chk'), checkedAt: now() });
  },
  async listChecks(reqId?: string): Promise<EvidenceCheckRow[]> {
    return db.checks.filter((c) => !reqId || c.reqId === reqId).map((c) => ({ ...c }));
  },
  async insertAssessment(input: Omit<AssessmentRow, 'id' | 'savedAt'>): Promise<AssessmentRow> {
    db.writes.push({ fn: 'insertAssessment', input });
    const row = { ...input, id: nextId('as'), savedAt: now() };
    db.assessments.push(row);
    return row;
  },
  async lastAssessment(): Promise<AssessmentRow | null> {
    return db.assessments.at(-1) ?? null;
  },
  async deleteBySeedTag(): Promise<{ statuses: number; planItems: number; evidence: number; checks: number }> {
    return { statuses: 0, planItems: 0, evidence: 0, checks: 0 };
  },
  sqlNow: now,
};

export function repoModule() {
  return fakeRepo;
}

/**
 * Writes what the seed job writes (src/seed/seedJob.ts, "Writing the board"): 110 statuses, the
 * 12 open fix plan items (SECFIX-41 and up), one Jira link per evidence page and requirement,
 * and the draft page's code-decided check.
 */
export async function seedLikeTheJob(owner: string, seedDay: string): Promise<void> {
  const gaps = new Map(SAMPLE_GAPS.map((g) => [g.reqId, g]));
  const special = new Map(SAMPLE_SPECIAL.map((s) => [s.reqId, s]));
  const at = `${seedDay}T09:00:00.000Z`;
  for (const r of requirements()) {
    const gap = gaps.get(r.id);
    const sp = special.get(r.id);
    if (gap) await fakeRepo.upsertStatus({ reqId: r.id, status: 'not_met', partial: gap.partial, seedTag: SEED_TAG });
    else if (sp) await fakeRepo.upsertStatus({ reqId: r.id, status: sp.status, note: sp.note, confirmedBy: owner, confirmedAt: at, seedTag: SEED_TAG });
    else await fakeRepo.upsertStatus({ reqId: r.id, status: 'met', confirmedBy: owner, confirmedAt: at, seedTag: SEED_TAG });
  }
  let n = 40;
  for (const gap of SAMPLE_GAPS) {
    await fakeRepo.upsertPlanItem({
      reqId: gap.reqId, jiraKey: `SECFIX-${++n}`, weakness: `Not in place yet: ${getRequirement(gap.reqId)?.plainName ?? gap.reqId}`,
      ownerAccountId: owner, dueDate: addDays(seedDay, gap.dueInDays), state: 'open', seedTag: SEED_TAG,
    });
  }
  let page = 0;
  for (const p of EVIDENCE_PAGES) {
    const ref = `SECEV-${++page}`;
    for (const reqId of p.reqIds) {
      const link = await fakeRepo.addEvidence({ reqId, kind: 'jira_issue', ref, title: p.title, addedBy: owner, seedTag: SEED_TAG });
      if (p.draft) {
        await fakeRepo.upsertCheck({
          reqId, evidenceId: link.id, verdict: null, quote: null, reason: 'The title starts with DRAFT.',
          flagDraft: true, failed: false, inputHash: 'seed',
        });
      }
    }
  }
}
