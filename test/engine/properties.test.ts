// Property tests: rules that must hold for every possible state, not just the examples.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { checkPlan, closeoutDates, computeScore, normalizeReqId, parseChanges, requirements, whatIf } from '../../src/engine';
import { addDays, daysBetween } from '../../src/engine/dates';
import { PLAN_COST_EXCEPTION } from '../../src/engine/rules';
import type { Change, EngineState, Partial, PlanItemState, ReqState, Status } from '../../src/engine';

const STATUSES: Status[] = ['met', 'not_met', 'na', 'not_assessed', 'met_enduring_exception', 'met_temporary_deficiency'];
const IDS = requirements().map((r) => r.id);
const partialFor = (id: string): Partial => requirements().find((r) => r.id === id)?.partialKind ?? 'none';

const reqState = (id: string) => fc.record({
  status: fc.constantFrom(...STATUSES),
  usePartial: fc.boolean(),
}).map(({ status, usePartial }): ReqState => ({
  reqId: id, status, partial: usePartial && status === 'not_met' ? partialFor(id) : 'none',
}));

const isoDate = fc.integer({ min: 0, max: 3650 }).map((n) => addDays('2025-01-01', n));

const planItem = fc.record({
  reqId: fc.constantFrom(...IDS),
  owner: fc.option(fc.constant('owner-1'), { nil: null }),
  due: fc.option(isoDate, { nil: null }),
  done: fc.boolean(),
}).map(({ reqId, owner, due, done }): PlanItemState => ({ reqId, jiraKey: null, ownerAccountId: owner, dueDate: due, state: done ? 'done' : 'open' }));

const engineState: fc.Arbitrary<EngineState> = fc.tuple(
  fc.tuple(...IDS.map(reqState)),
  fc.array(planItem, { maxLength: 30 }),
).map(([rows, planItems]) => ({ statuses: Object.fromEntries(rows.map((r) => [r.reqId, r])), planItems }));

const change: fc.Arbitrary<Change> = fc.tuple(fc.constantFrom(...IDS), fc.constantFrom(...STATUSES), fc.boolean())
  .map(([reqId, status, p]) => ({ reqId, status, partial: p && status === 'not_met' ? partialFor(reqId) : 'none' }));

const RUNS = { numRuns: 300 };

describe('engine properties', () => {
  it('[170.24(c)(2)] the score always sits between -203 and 110', () => {
    fc.assert(fc.property(engineState, (s) => {
      const r = computeScore(s);
      return r.score >= -203 && r.score <= 110;
    }), RUNS);
  });

  it('[170.24(c)(2)] the score is 110 minus the cost of the gaps, and lost equals the family totals', () => {
    fc.assert(fc.property(engineState, (s) => {
      const r = computeScore(s);
      const sumGaps = r.gaps.reduce((n, g) => n + g.cost, 0);
      const sumFamilies = Object.values(r.lostByFamily).reduce((n, v) => n + v, 0);
      return r.score === 110 - sumGaps && r.lost === sumGaps && r.lost === sumFamilies;
    }), RUNS);
  });

  it('[170.24(c)(2)] marking any requirement not met never raises the score', () => {
    fc.assert(fc.property(engineState, fc.constantFrom(...IDS), (s, id) => {
      const worse = { ...s, statuses: { ...s.statuses, [id]: { reqId: id, status: 'not_met' as const, partial: 'none' as const } } };
      return computeScore(worse).score <= computeScore(s).score;
    }), RUNS);
  });

  it('[170.21(a)(2)] an allowed plan always means at least 88 and no blocking gap above 1 point', () => {
    fc.assert(fc.property(engineState, (s) => {
      if (!checkPlan(s).allowed) return true;
      const r = computeScore(s);
      return r.score >= 88 && r.gaps.every((g) => g.cost <= 1 || (g.reqId === PLAN_COST_EXCEPTION.reqId && g.cost === PLAN_COST_EXCEPTION.cost));
    }), RUNS);
  });

  it('[ours] warnings never decide the answer: allowed is exactly "no reasons"', () => {
    fc.assert(fc.property(engineState, isoDate, (s, cond) => {
      const r = checkPlan(s, { conditionalDate: cond, today: cond });
      return r.allowed === (r.reasons.length === 0);
    }), RUNS);
  });

  it('[ours] a what-if with no changes changes nothing', () => {
    fc.assert(fc.property(engineState, (s) => {
      const r = whatIf(s, []);
      return r.delta === 0 && r.newReasons.length === 0 && r.allowedBefore === r.allowedAfter;
    }), RUNS);
  });

  it('[ours] a what-if score always matches scoring the changed state directly', () => {
    fc.assert(fc.property(engineState, fc.array(change, { maxLength: 20 }), (s, changes) => {
      const statuses = { ...s.statuses };
      for (const c of changes) statuses[c.reqId] = { ...c };
      return whatIf(s, changes).scoreAfter === computeScore({ statuses, planItems: s.planItems }).score;
    }), RUNS);
  });

  it('[ours] any list of up to 20 changes survives a write-then-parse round trip', () => {
    fc.assert(fc.property(fc.array(change, { minLength: 1, maxLength: 20 }), (changes) => {
      const text = changes.map((c) => `${c.reqId}=${c.status}${c.partial === 'none' ? '' : `:${c.partial}`}`).join(', ');
      expect(parseChanges(text)).toEqual({ ok: true, changes });
    }), RUNS);
  });

  it('[ours] every ID normalizes to itself in any letter case and with the eCFR hyphen', () => {
    for (const id of IDS) {
      expect(normalizeReqId(id)).toBe(id);
      expect(normalizeReqId(id.toLowerCase())).toBe(id);
      expect(normalizeReqId(id.replace('.L2-', '-L2-'))).toBe(id);
    }
  });

  it('[170.21(b)] for any Conditional date the deadline is exactly 180 days later', () => {
    fc.assert(fc.property(isoDate, (cond) => daysBetween(cond, closeoutDates(cond, cond).deadline) === 180), RUNS);
  });
});
