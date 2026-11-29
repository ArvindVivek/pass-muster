// The skill's worked examples (skill/pass-muster/examples.json) must agree with the engine exactly.
// Each example is rebuilt into an EngineState and run through computeScore and checkPlan.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkPlan, computeScore, requirements } from '../../src/engine';
import type { EngineState, FindingCode, Partial, PlanItemState, ReqId, ReqState, Status } from '../../src/engine';

interface Example {
  id: string;
  description: string;
  statuses: Record<ReqId, { status: Status; partial?: Partial }>;
  conditionalDate?: string;
  today?: string;
  planDue?: string;
  unplanned?: ReqId[];
  expect: { score: number; reportable: boolean; allowed: boolean; reasonCodes: FindingCode[]; warnings: FindingCode[] };
}

const root = (p: string): string => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const examples = JSON.parse(readFileSync(root('skill/pass-muster/examples.json'), 'utf8')) as Example[];

/** The default plan due date when an example has no Conditional date and no planDue (as SKILL.md says). */
const DEFAULT_DUE = '2027-01-15';

/**
 * The rule SKILL.md documents: every row not listed is met. Every listed not_met or not_assessed
 * row has a complete open plan item (owner set), due `planDue`, else 60 days after
 * `conditionalDate`, else 2027-01-15, unless the row is in `unplanned`.
 */
function buildState(ex: Example): EngineState {
  const statuses: Record<ReqId, ReqState> = {};
  for (const r of requirements()) statuses[r.id] = { reqId: r.id, status: 'met', partial: 'none' };
  for (const [id, row] of Object.entries(ex.statuses)) statuses[id] = { reqId: id, status: row.status, partial: row.partial ?? 'none' };
  const dueDate = ex.planDue ?? (ex.conditionalDate ? addDaysUtc(ex.conditionalDate, 60) : DEFAULT_DUE);
  const planItems: PlanItemState[] = Object.entries(ex.statuses)
    .filter(([id, row]) => (row.status === 'not_met' || row.status === 'not_assessed') && !(ex.unplanned ?? []).includes(id))
    .map(([id]) => ({ reqId: id, jiraKey: null, ownerAccountId: 'owner', dueDate, state: 'open' }));
  return { statuses, planItems };
}

function addDaysUtc(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

describe('the skill worked examples', () => {
  it('[ours] there are 12 examples with unique IDs, listing only real requirement IDs', () => {
    expect(examples).toHaveLength(12);
    expect(new Set(examples.map((e) => e.id)).size).toBe(12);
    const ids = new Set(requirements().map((r) => r.id));
    for (const ex of examples) for (const id of Object.keys(ex.statuses)) expect(ids.has(id), `${ex.id}: ${id}`).toBe(true);
  });

  it.each(examples.map((e) => [e.id, e] as const))('[170.24, 170.21] example %s matches the engine', (_id, ex) => {
    const state = buildState(ex);
    const score = computeScore(state);
    const plan = checkPlan(state, { conditionalDate: ex.conditionalDate, today: ex.today });
    expect({
      score: score.score,
      reportable: score.reportable,
      allowed: plan.allowed,
      reasonCodes: plan.reasons.map((f) => f.code),
      warnings: plan.warnings.map((f) => f.code),
    }).toEqual(ex.expect);
  });

  it('[ours] the demo numbers are all present: 84, 94, 100, the what-if 97, and 87 versus 88', () => {
    const byId = new Map(examples.map((e) => [e.id, e.expect]));
    expect(byId.get('seeded-84')).toMatchObject({ score: 84, allowed: false });
    expect(byId.get('seeded-94')).toMatchObject({ score: 94, allowed: false, reasonCodes: ['GAP_OVER_1_POINT', 'NEVER_ON_PLAN'] });
    expect(byId.get('seeded-100')).toMatchObject({ score: 100, allowed: true });
    expect(byId.get('what-if-97')).toMatchObject({ score: 97, allowed: false, reasonCodes: ['GAP_OVER_1_POINT'] });
    expect(byId.get('score-87')).toMatchObject({ score: 87, allowed: false, reasonCodes: ['SCORE_BELOW_88'] });
    expect(byId.get('score-88')).toMatchObject({ score: 88, allowed: true });
    expect(byId.get('ssp-gate')).toMatchObject({ score: 110, reportable: false, allowed: false });
    expect(byId.get('due-in-last-14-days')).toMatchObject({ allowed: true, warnings: ['DUE_IN_LAST_14_DAYS'] });
  });

  it('[ours] no Forge code is loaded: the engine and this test import no @forge package', () => {
    const forgeImport = /(from|import\(|require\()\s*['"]@forge\//;
    const engineDir = root('src/engine');
    const files = (readdirSync(engineDir, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) expect(forgeImport.test(readFileSync(`${engineDir}/${f}`, 'utf8')), f).toBe(false);
    expect(forgeImport.test(readFileSync(fileURLToPath(import.meta.url), 'utf8'))).toBe(false);
    const cache = createRequire(import.meta.url).cache ?? {};
    expect(Object.keys(cache).filter((k) => k.includes('@forge'))).toEqual([]);
  });
});
