// The demo story from docs/design.md section 9, step by step, on the seeded sample company.
import { describe, expect, it } from 'vitest';
import { checkPlan, computeScore, parseChanges, shortestPath, whatIf } from '../../src/engine';
import { closeAndConfirm, sampleEngineState, SAMPLE_GAPS } from '../../src/seed/sampleCompany';
import { withStatus } from './helpers';

const SEED_DAY = '2026-12-01';
const seeded = () => sampleEngineState(SEED_DAY);

describe('the sample company', () => {
  it('[170.24(c)(2)] 12 open gaps worth 26 points give a working score of 84', () => {
    const r = computeScore(seeded());
    expect(r.score).toBe(84);
    expect(r.gaps).toHaveLength(12);
    expect(SAMPLE_GAPS).toHaveLength(12);
    expect(r.reportable).toBe(true);
  });

  it('[170.21(a)(2)] at 84 the plan is blocked by the score, three 5-point gaps and escorting visitors', () => {
    const r = checkPlan(seeded());
    expect(r.reasons.map((f) => [f.code, f.reqIds])).toEqual([
      ['SCORE_BELOW_88', []],
      ['GAP_OVER_1_POINT', ['AU.L2-3.3.1', 'IA.L2-3.5.3', 'IR.L2-3.6.1']],
      ['NEVER_ON_PLAN', ['PE.L2-3.10.3']],
    ]);
  });

  it('[170.21(a)(2)] closing audit records and incident handling gives 94, still blocked twice', () => {
    const s = closeAndConfirm(seeded(), ['SECFIX-2', 'SECFIX-3']);
    expect(computeScore(s).score).toBe(94);
    expect(checkPlan(s).reasons.map((f) => [f.code, f.reqIds])).toEqual([
      ['GAP_OVER_1_POINT', ['IA.L2-3.5.3']],
      ['NEVER_ON_PLAN', ['PE.L2-3.10.3']],
    ]);
  });

  it('[170.21(a)(2)] closing multi-factor sign-in and escorting visitors too gives 100, and the plan is allowed', () => {
    const s = closeAndConfirm(seeded(), ['SECFIX-1', 'SECFIX-2', 'SECFIX-3', 'SECFIX-5']);
    expect(computeScore(s).score).toBe(100);
    const r = checkPlan(s);
    expect(r.allowed).toBe(true);
    expect(computeScore(s).gaps.map((g) => g.cost)).toEqual([3, 1, 1, 1, 1, 1, 1, 1]);
  });

  it('[170.21(a)(2)(ii)] the what-if from 100: multi-factor sign-in at 3 points drops to 97 and blocks', () => {
    const s = closeAndConfirm(seeded(), ['SECFIX-1', 'SECFIX-2', 'SECFIX-3', 'SECFIX-5']);
    const parsed = parseChanges('IA.L2-3.5.3=not_met:mfa_remote_privileged');
    if (!parsed.ok) throw new Error('parse failed');
    const r = whatIf(s, parsed.changes);
    expect(r).toMatchObject({ scoreBefore: 100, scoreAfter: 97, delta: -3, allowedBefore: true, allowedAfter: false });
    expect(r.newReasons.map((f) => f.text)).toEqual(['Multi-factor sign-in is worth 3 points, so it cannot wait on a plan.']);
  });

  it('[170.21(a)(2)(i)] the shortest path at 84 needs 4 points and closes the four blockers first', () => {
    const r = shortestPath(seeded());
    expect(r.pointsNeeded).toBe(4);
    expect(r.mustClose).toEqual(['AU.L2-3.3.1', 'IA.L2-3.5.3', 'IR.L2-3.6.1', 'PE.L2-3.10.3']);
    expect(r.suggested.slice(0, 4).map((x) => x.jiraKey)).toEqual(['SECFIX-2', 'SECFIX-1', 'SECFIX-3', 'SECFIX-5']);
    expect(r.suggested[4]).toEqual({ reqId: 'SC.L2-3.13.11', jiraKey: 'SECFIX-4', points: 3 });
  });

  it('[170.24(c)(2)(i)(B)(6)] the video edit: limiting system access set to not met gives 79 and a gap with no plan item', () => {
    const s = withStatus(seeded(), 'AC.L2-3.1.1', 'not_met');
    expect(computeScore(s).score).toBe(79);
    const f = checkPlan(s).reasons.find((x) => x.code === 'NO_PLAN_ITEM');
    expect(f?.text).toBe('Limit system access to authorized users has no fix plan item.');
  });

  it('[ours] with the Conditional date on seed day, the item due in 170 days warns', () => {
    const r = checkPlan(seeded(), { conditionalDate: SEED_DAY, today: SEED_DAY });
    expect(r.deadline).toBe('2027-05-30');
    expect(r.warnings.map((w) => w.reqIds)).toEqual([['IA.L2-3.5.6']]);
    expect(r.reasons.some((x) => x.code === 'DUE_AFTER_DEADLINE')).toBe(false);
  });
});
