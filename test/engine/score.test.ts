import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeScore } from '../../src/engine';
import { allMet, allWith, withStatus } from './helpers';

describe('computeScore', () => {
  afterEach(() => vi.restoreAllMocks());

  it('[170.24(c)(2)] all met gives 110 with no gaps', () => {
    const r = computeScore(allMet());
    expect(r).toMatchObject({ score: 110, max: 110, floor: -203, lost: 0, gaps: [], reportable: true, reportBlock: null });
  });

  it('[170.24(c)(2)] all not met gives the floor of -203', () => {
    const r = computeScore(allWith('not_met'));
    expect(r.score).toBe(-203);
    expect(r.score).toBe(r.floor);
    expect(r.lost).toBe(313);
  });

  it('[ours] an empty state counts every requirement as not assessed, so it scores like not met', () => {
    expect(computeScore({ statuses: {}, planItems: [] }).score).toBe(-203);
  });

  it('[ours] not_assessed costs the same as not_met', () => {
    expect(computeScore(withStatus(allMet(), 'AC.L2-3.1.1', 'not_assessed')).score).toBe(105);
    expect(computeScore(withStatus(allMet(), 'AC.L2-3.1.1', 'not_met')).score).toBe(105);
  });

  it('[170.24(b)(1)] both Met sub-statuses cost nothing', () => {
    expect(computeScore(withStatus(allMet(), 'MA.L2-3.7.6', 'met_enduring_exception')).score).toBe(110);
    expect(computeScore(withStatus(allMet(), 'AU.L2-3.3.1', 'met_temporary_deficiency')).score).toBe(110);
  });

  it('[170.24(b)(3)] not applicable costs nothing', () => {
    expect(computeScore(withStatus(allMet(), 'AC.L2-3.1.16', 'na')).score).toBe(110);
  });

  it('[170.24(c)(2)] a 5-point, a 3-point and a 1-point gap cost 5, 3 and 1', () => {
    let s = withStatus(allMet(), 'AC.L2-3.1.1', 'not_met');
    s = withStatus(s, 'AC.L2-3.1.5', 'not_met');
    s = withStatus(s, 'AC.L2-3.1.8', 'not_met');
    const r = computeScore(s);
    expect(r.score).toBe(101);
    expect(r.gaps.map((g) => [g.reqId, g.cost])).toEqual([['AC.L2-3.1.1', 5], ['AC.L2-3.1.5', 3], ['AC.L2-3.1.8', 1]]);
  });

  it('[170.24(c)(2)(i)(B)] multi-factor sign-in costs 5, or 3 with the remote and privileged partial', () => {
    expect(computeScore(withStatus(allMet(), 'IA.L2-3.5.3', 'not_met')).score).toBe(105);
    const r = computeScore(withStatus(allMet(), 'IA.L2-3.5.3', 'not_met', 'mfa_remote_privileged'));
    expect(r.score).toBe(107);
    expect(r.gaps).toEqual([{ reqId: 'IA.L2-3.5.3', cost: 3, partial: 'mfa_remote_privileged' }]);
  });

  it('[170.24(c)(2)(i)(B)] encryption costs 5, or 3 when it is in place but not FIPS-validated', () => {
    expect(computeScore(withStatus(allMet(), 'SC.L2-3.13.11', 'not_met')).score).toBe(105);
    expect(computeScore(withStatus(allMet(), 'SC.L2-3.13.11', 'not_met', 'encryption_not_fips')).score).toBe(107);
  });

  it('[170.24(c)(2)(i)(B)] a stored partial on the wrong requirement is ignored and logged', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const r = computeScore(withStatus(allMet(), 'IA.L2-3.5.3', 'not_met', 'encryption_not_fips'));
    expect(r.score).toBe(105);
    expect(r.gaps[0]?.partial).toBe('none');
    expect(warn).toHaveBeenCalledOnce();
  });

  it('[170.24(c)(2)(i)(B)] a stored partial with a status other than not_met is ignored', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(computeScore(withStatus(allMet(), 'IA.L2-3.5.3', 'not_assessed', 'mfa_remote_privileged')).score).toBe(105);
    expect(computeScore(withStatus(allMet(), 'IA.L2-3.5.3', 'met', 'mfa_remote_privileged')).score).toBe(110);
  });

  it('[170.24(c)(2)(i)(B)(6)] no security plan costs 0 points but blocks reporting the score', () => {
    const r = computeScore(withStatus(allMet(), 'CA.L2-3.12.4', 'not_met'));
    expect(r.score).toBe(110);
    expect(r.reportable).toBe(false);
    expect(r.reportBlock).toBe('Score cannot be reported until the system security plan is in place.');
    expect(r.gaps).toEqual([{ reqId: 'CA.L2-3.12.4', cost: 0, partial: 'none' }]);
  });

  it('[ours] points lost are totaled per family', () => {
    let s = withStatus(allMet(), 'AC.L2-3.1.1', 'not_met');
    s = withStatus(s, 'AC.L2-3.1.8', 'not_met');
    s = withStatus(s, 'SI.L2-3.14.1', 'not_met');
    const r = computeScore(s);
    expect(r.lostByFamily.AC).toBe(6);
    expect(r.lostByFamily.SI).toBe(5);
    expect(Object.keys(r.lostByFamily)).toHaveLength(14);
  });

  it('[ours] gaps are sorted by cost, then in table order (3.1.2 before 3.1.10)', () => {
    let s = withStatus(allMet(), 'AC.L2-3.1.10', 'not_met');
    s = withStatus(s, 'AC.L2-3.1.8', 'not_met');
    s = withStatus(s, 'AC.L2-3.1.2', 'not_met');
    expect(computeScore(s).gaps.map((g) => g.reqId)).toEqual(['AC.L2-3.1.2', 'AC.L2-3.1.8', 'AC.L2-3.1.10']);
  });
});
