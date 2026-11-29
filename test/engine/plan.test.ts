import { describe, expect, it } from 'vitest';
import { checkPlan } from '../../src/engine';
import { plainNameOf } from '../../src/engine/table';
import { FINDING_RULES, NEVER_ON_PLAN } from '../../src/engine/rules';
import { allMet, gapsWithPlans, onePointIds, withPlan, withStatus } from './helpers';

const codes = (s: Parameters<typeof checkPlan>[0], o?: Parameters<typeof checkPlan>[1]) => checkPlan(s, o).reasons.map((r) => r.code);
// Conditional date Dec 15, 2026, so the 180-day deadline is Jun 13, 2027.
const DATES = { conditionalDate: '2026-12-15', today: '2026-12-15' };

describe('checkPlan: the score floor', () => {
  it('[170.21(a)(2)(i)] all met is allowed with no reasons', () => {
    expect(checkPlan(allMet())).toEqual({ allowed: true, reasons: [], warnings: [], deadline: null, daysLeft: null });
  });

  it('[170.21(a)(2)(i)] 87 is below 88 and says so in plain words', () => {
    const r = checkPlan(gapsWithPlans(allMet(), onePointIds().slice(0, 23)));
    expect(r.allowed).toBe(false);
    expect(r.reasons).toHaveLength(1);
    expect(r.reasons[0]).toMatchObject({ code: 'SCORE_BELOW_88', reqIds: [], text: 'The score is 87 of 110. A fix plan needs at least 88 (80% of 110).' });
  });

  it('[170.21(a)(2)(i)] exactly 88 with only 1-point gaps on the plan is allowed', () => {
    expect(checkPlan(gapsWithPlans(allMet(), onePointIds().slice(0, 22))).allowed).toBe(true);
  });
});

describe('checkPlan: gaps worth more than 1 point', () => {
  it('[170.21(a)(2)(ii)] a 5-point gap cannot wait on a plan', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['AU.L2-3.3.1']));
    expect(r.reasons).toEqual([expect.objectContaining({
      code: 'GAP_OVER_1_POINT', reqIds: ['AU.L2-3.3.1'], text: 'Audit records is worth 5 points, so it cannot wait on a plan.',
    })]);
  });

  it('[170.21(a)(2)(ii)] an ordinary 3-point gap cannot wait on a plan', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['AC.L2-3.1.5']));
    expect(r.reasons[0]?.text).toBe(`${plainNameOf('AC.L2-3.1.5')} is worth 3 points, so it cannot wait on a plan.`);
  });

  it('[170.21(a)(2)(ii)] FIPS-validated encryption at 3 points may wait on a plan', () => {
    const s = withPlan(withStatus(allMet(), 'SC.L2-3.13.11', 'not_met', 'encryption_not_fips'), { reqId: 'SC.L2-3.13.11' });
    expect(checkPlan(s).allowed).toBe(true);
  });

  it('[170.21(a)(2)(ii)] FIPS-validated encryption at the full 5 points may not', () => {
    expect(codes(gapsWithPlans(allMet(), ['SC.L2-3.13.11']))).toEqual(['GAP_OVER_1_POINT']);
  });

  it('[170.21(a)(2)(ii)] multi-factor sign-in at 3 points may not wait on a plan', () => {
    const s = withPlan(withStatus(allMet(), 'IA.L2-3.5.3', 'not_met', 'mfa_remote_privileged'), { reqId: 'IA.L2-3.5.3' });
    expect(checkPlan(s).reasons[0]?.text).toBe('Multi-factor sign-in is worth 3 points, so it cannot wait on a plan.');
  });

  it('[170.21(a)(2)(ii)] several big gaps make one finding, listed by cost then table order', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['IR.L2-3.6.1', 'IA.L2-3.5.3', 'AU.L2-3.3.1']));
    const f = r.reasons.find((x) => x.code === 'GAP_OVER_1_POINT')!;
    expect(f.reqIds).toEqual(['AU.L2-3.3.1', 'IA.L2-3.5.3', 'IR.L2-3.6.1']);
    expect(f.text).toBe('3 open gaps are worth more than 1 point: Audit records (5), Multi-factor sign-in (5), Incident handling (5). Only 1-point gaps may wait on a plan.');
  });
});

describe('checkPlan: requirements that can never be on a plan', () => {
  it('[170.21(a)(2)(iii)] escorting visitors can never be on a fix plan', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['PE.L2-3.10.3']));
    expect(r.reasons).toEqual([expect.objectContaining({
      code: 'NEVER_ON_PLAN', reqIds: ['PE.L2-3.10.3'], text: 'Escort visitors can never be on a fix plan. It must be met.',
    })]);
  });

  it('[170.21(a)(2)(iii)] each of the six listed requirements blocks on its own', () => {
    for (const id of NEVER_ON_PLAN) {
      expect(codes(gapsWithPlans(allMet(), [id]))).toContain('NEVER_ON_PLAN');
    }
  });

  it('[170.21(a)(2)(iii)] several make one finding with a plural text', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['PE.L2-3.10.4', 'PE.L2-3.10.3']));
    const f = r.reasons.find((x) => x.code === 'NEVER_ON_PLAN')!;
    expect(f.reqIds).toEqual(['PE.L2-3.10.3', 'PE.L2-3.10.4']);
    expect(f.text).toBe(`2 open gaps can never be on a fix plan: Escort visitors and ${plainNameOf('PE.L2-3.10.4')}. They must be met.`);
  });

  it('[170.24(c)(2)(i)(B)(6)] no security plan costs 0 points and still blocks the fix plan', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['CA.L2-3.12.4']));
    expect(r.allowed).toBe(false);
    expect(r.reasons.map((x) => x.code)).toEqual(['NEVER_ON_PLAN']);
  });
});

describe('checkPlan: plan items', () => {
  it('[170.24(c)(2)(i)(B)(6)] an open gap with no plan item blocks', () => {
    const r = checkPlan(withStatus(allMet(), 'AC.L2-3.1.10', 'not_met'));
    expect(r.reasons).toEqual([expect.objectContaining({ code: 'NO_PLAN_ITEM', reqIds: ['AC.L2-3.1.10'], text: 'Session lock has no fix plan item.' })]);
  });

  it('[170.24(c)(2)(i)(B)(6)] several unplanned gaps make one finding in table order', () => {
    const s = withStatus(withStatus(withStatus(allMet(), 'AC.L2-3.1.10', 'not_met'), 'AC.L2-3.1.8', 'not_met'), 'AC.L2-3.1.9', 'not_met');
    const f = checkPlan(s).reasons[0]!;
    expect(f.reqIds).toEqual(['AC.L2-3.1.8', 'AC.L2-3.1.9', 'AC.L2-3.1.10']);
    expect(f.text).toBe('3 open gaps have no fix plan item: Limit failed sign-in attempts, Privacy and security notices and Session lock.');
  });

  it('[ours] a done plan item still counts as a plan item for a gap that reopened', () => {
    const s = withPlan(withStatus(allMet(), 'AC.L2-3.1.10', 'not_met'), { reqId: 'AC.L2-3.1.10', state: 'done' });
    expect(checkPlan(s).allowed).toBe(true);
  });

  it('[ours] ignoreNoPlanFor skips the plan-item check for those IDs only', () => {
    const s = withStatus(withStatus(allMet(), 'AC.L2-3.1.10', 'not_met'), 'AC.L2-3.1.8', 'not_met');
    const r = checkPlan(s, { ignoreNoPlanFor: ['AC.L2-3.1.10'] });
    expect(r.reasons[0]?.reqIds).toEqual(['AC.L2-3.1.8']);
  });

  it('[ours] an open plan item needs an owner and a due date', () => {
    const noOwner = withPlan(withStatus(allMet(), 'AC.L2-3.1.10', 'not_met'), { reqId: 'AC.L2-3.1.10', ownerAccountId: null });
    expect(checkPlan(noOwner).reasons[0]).toMatchObject({ code: 'PLAN_ITEM_INCOMPLETE', text: 'Session lock has a plan item with no owner.' });
    const noDue = withPlan(withStatus(allMet(), 'AC.L2-3.1.10', 'not_met'), { reqId: 'AC.L2-3.1.10', dueDate: null });
    expect(checkPlan(noDue).reasons[0]?.text).toBe('Session lock has a plan item with no due date.');
    const neither = withPlan(withStatus(allMet(), 'AC.L2-3.1.10', 'not_met'), { reqId: 'AC.L2-3.1.10', dueDate: null, ownerAccountId: null });
    expect(checkPlan(neither).reasons[0]?.text).toBe('Session lock has a plan item with no owner and no due date.');
  });

  it('[ours] a done plan item without an owner is not flagged', () => {
    const s = withPlan(allMet(), { reqId: 'AC.L2-3.1.10', ownerAccountId: null, dueDate: null, state: 'done' });
    expect(checkPlan(s).allowed).toBe(true);
  });
});

describe('checkPlan: the 180-day deadline', () => {
  it('[170.21(b)] the deadline and days left are reported once the Conditional date is set', () => {
    const r = checkPlan(allMet(), { conditionalDate: '2026-12-15', today: '2027-01-14' });
    expect(r.deadline).toBe('2027-06-13');
    expect(r.daysLeft).toBe(150);
  });

  it('[170.21(b)] a plan item due after the deadline blocks', () => {
    const s = gapsWithPlans(allMet(), ['AC.L2-3.1.10'], '2027-06-14');
    const r = checkPlan(s, DATES);
    expect(r.reasons).toEqual([expect.objectContaining({
      code: 'DUE_AFTER_DEADLINE', text: 'Session lock is due Jun 14, 2027, after the 180-day deadline of Jun 13, 2027.',
    })]);
  });

  it('[170.21(b)] without a Conditional date there is no deadline and no date finding', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['AC.L2-3.1.10'], '2030-01-01'));
    expect(r).toMatchObject({ allowed: true, deadline: null, daysLeft: null, warnings: [] });
  });

  it('[ours] due on the deadline warns but does not block', () => {
    const r = checkPlan(gapsWithPlans(allMet(), ['AC.L2-3.1.10'], '2027-06-13'), DATES);
    expect(r.allowed).toBe(true);
    expect(r.warnings).toEqual([expect.objectContaining({
      code: 'DUE_IN_LAST_14_DAYS',
      text: 'Session lock is due Jun 13, 2027, in the last 14 days. Leave time to re-assess and post the score before Jun 13, 2027.',
    })]);
  });

  it('[ours] the last 14 days start at the deadline minus 13, not minus 14', () => {
    expect(checkPlan(gapsWithPlans(allMet(), ['AC.L2-3.1.10'], '2027-05-31'), DATES).warnings).toHaveLength(1);
    expect(checkPlan(gapsWithPlans(allMet(), ['AC.L2-3.1.10'], '2027-05-30'), DATES).warnings).toHaveLength(0);
  });

  it('[ours] a done plan item is never late', () => {
    const s = withPlan(allMet(), { reqId: 'AC.L2-3.1.10', dueDate: '2028-01-01', state: 'done' });
    expect(checkPlan(s, DATES).allowed).toBe(true);
  });
});

describe('checkPlan: the answer as a whole', () => {
  it('[ours] reasons come in the fixed order and every finding cites its rule', () => {
    let s = gapsWithPlans(allMet(), ['AU.L2-3.3.1', 'IR.L2-3.6.1', 'IA.L2-3.5.3', 'PE.L2-3.10.3', 'SI.L2-3.14.1'], '2027-07-01');
    s = withStatus(s, 'AC.L2-3.1.10', 'not_met');
    s = withPlan(withStatus(s, 'AC.L2-3.1.8', 'not_met'), { reqId: 'AC.L2-3.1.8', ownerAccountId: null });
    const r = checkPlan(s, DATES);
    expect(r.reasons.map((x) => x.code)).toEqual([
      'SCORE_BELOW_88', 'GAP_OVER_1_POINT', 'NEVER_ON_PLAN', 'NO_PLAN_ITEM', 'PLAN_ITEM_INCOMPLETE', 'DUE_AFTER_DEADLINE',
    ]);
    for (const f of r.reasons) expect(f).toMatchObject(FINDING_RULES[f.code]);
  });
});
