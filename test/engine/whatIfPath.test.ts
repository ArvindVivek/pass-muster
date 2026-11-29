import { describe, expect, it } from 'vitest';
import { checkPlan, shortestPath, whatIf } from '../../src/engine';
import { allMet, gapsWithPlans, withPlan, withStatus } from './helpers';

describe('whatIf', () => {
  it('[ours] reports the score before and after, and the change between them', () => {
    const r = whatIf(allMet(), [{ reqId: 'AC.L2-3.1.1', status: 'not_met', partial: 'none' }]);
    expect(r).toMatchObject({ scoreBefore: 110, scoreAfter: 105, delta: -5, allowedBefore: true, allowedAfter: false });
    expect(r.assumption).toBe('Assumes you would add a fix plan item for each new gap.');
  });

  it('[ours] assumes a plan item for each changed requirement, so a new 1-point gap stays allowed', () => {
    const r = whatIf(allMet(), [{ reqId: 'AC.L2-3.1.10', status: 'not_met', partial: 'none' }]);
    expect(r.allowedAfter).toBe(true);
    expect(r.reasons).toEqual([]);
  });

  it('[ours] newReasons lists only codes that are new or that gained a requirement', () => {
    const s = gapsWithPlans(allMet(), ['AU.L2-3.3.1']);
    const r = whatIf(s, [
      { reqId: 'IR.L2-3.6.1', status: 'not_met', partial: 'none' },
      { reqId: 'PE.L2-3.10.3', status: 'not_met', partial: 'none' },
    ]);
    expect(r.reasons.map((f) => f.code)).toEqual(['GAP_OVER_1_POINT', 'NEVER_ON_PLAN']);
    expect(r.newReasons.map((f) => f.code)).toEqual(['GAP_OVER_1_POINT', 'NEVER_ON_PLAN']);
    const none = whatIf(s, [{ reqId: 'AC.L2-3.1.10', status: 'not_met', partial: 'none' }]);
    expect(none.newReasons).toEqual([]);
  });

  it('[ours] never changes the state it was given', () => {
    const s = allMet();
    const before = JSON.stringify(s);
    whatIf(s, [{ reqId: 'AC.L2-3.1.1', status: 'not_met', partial: 'none' }]);
    expect(JSON.stringify(s)).toBe(before);
  });

  it('[ours] a fix can make a blocked plan allowed', () => {
    const s = gapsWithPlans(allMet(), ['AU.L2-3.3.1']);
    const r = whatIf(s, [{ reqId: 'AU.L2-3.3.1', status: 'met', partial: 'none' }]);
    expect(r).toMatchObject({ scoreBefore: 105, scoreAfter: 110, delta: 5, allowedBefore: false, allowedAfter: true, newReasons: [] });
  });
});

describe('shortestPath', () => {
  it('[170.21(a)(2)(i)] points needed is 88 minus the score, never below 0', () => {
    expect(shortestPath(allMet()).pointsNeeded).toBe(0);
    expect(shortestPath(gapsWithPlans(allMet(), ['AU.L2-3.3.1', 'IR.L2-3.6.1', 'IA.L2-3.5.3', 'SI.L2-3.14.1', 'SI.L2-3.14.2'])).pointsNeeded).toBe(3);
  });

  it('[170.21(a)(2)(ii)] gaps over 1 point and never-on-plan gaps must close, blockers first', () => {
    let s = gapsWithPlans(allMet(), ['AC.L2-3.1.8', 'PE.L2-3.10.3']);
    s = withPlan(withStatus(s, 'AU.L2-3.3.1', 'not_met'), { reqId: 'AU.L2-3.3.1', jiraKey: 'SECFIX-2' });
    const r = shortestPath(s);
    expect(r.mustClose).toEqual(['AU.L2-3.3.1', 'PE.L2-3.10.3']);
    expect(r.suggested).toEqual([
      { reqId: 'AU.L2-3.3.1', jiraKey: 'SECFIX-2', points: 5 },
      { reqId: 'PE.L2-3.10.3', jiraKey: null, points: 1 },
      { reqId: 'AC.L2-3.1.8', jiraKey: null, points: 1 },
    ]);
  });

  it('[ours] suggests at most 10 items', () => {
    const ids = ['AC.L2-3.1.8', 'AC.L2-3.1.9', 'AC.L2-3.1.10', 'AC.L2-3.1.11', 'AU.L2-3.3.4', 'CM.L2-3.4.9', 'IA.L2-3.5.6', 'MP.L2-3.8.4', 'AU.L2-3.3.1', 'IR.L2-3.6.1', 'IA.L2-3.5.3', 'SI.L2-3.14.1'];
    expect(shortestPath(gapsWithPlans(allMet(), ids)).suggested).toHaveLength(10);
  });

  it('[ours] FIPS encryption at 3 points is not a must-close gap', () => {
    const s = withPlan(withStatus(allMet(), 'SC.L2-3.13.11', 'not_met', 'encryption_not_fips'), { reqId: 'SC.L2-3.13.11' });
    expect(checkPlan(s).allowed).toBe(true);
    expect(shortestPath(s).mustClose).toEqual([]);
  });
});
