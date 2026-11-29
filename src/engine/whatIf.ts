// What if: the score and plan answer after a change, before anyone makes it.
import { checkPlan } from './plan';
import { computeScore } from './score';
import { WHAT_IF_ASSUMPTION } from './rules';
import type { Change, EngineState, Finding, WhatIfResult } from './types';

export function applyChanges(state: EngineState, changes: Change[]): EngineState {
  const statuses = { ...state.statuses };
  for (const c of changes) statuses[c.reqId] = { reqId: c.reqId, status: c.status, partial: c.partial };
  return { statuses, planItems: state.planItems.map((p) => ({ ...p })) };
}

/** Findings whose code is new, or whose reqIds gained an ID, compared with `before`. */
export function newFindings(before: Finding[], after: Finding[]): Finding[] {
  return after.filter((f) => {
    const prev = before.find((b) => b.code === f.code);
    return !prev || f.reqIds.some((id) => !prev.reqIds.includes(id));
  });
}

/**
 * The after state assumes a fix plan item would be added for every changed requirement
 * (ignoreNoPlanFor), and the answer says so. The before state is checked with the same dates.
 */
export function whatIf(state: EngineState, changes: Change[], opts: { conditionalDate?: string; today?: string } = {}): WhatIfResult {
  const before = computeScore(state);
  const planBefore = checkPlan(state, opts);
  const next = applyChanges(state, changes);
  const after = computeScore(next);
  const planAfter = checkPlan(next, { ...opts, ignoreNoPlanFor: changes.map((c) => c.reqId) });
  return {
    scoreBefore: before.score,
    scoreAfter: after.score,
    delta: after.score - before.score,
    allowedBefore: planBefore.allowed,
    allowedAfter: planAfter.allowed,
    reasons: planAfter.reasons,
    newReasons: newFindings(planBefore.reasons, planAfter.reasons),
    assumption: WHAT_IF_ASSUMPTION,
  };
}
