// The shortest path to a fix plan: points still needed for 88, the gaps that must close no
// matter what, and the work items to close first.
import { checkPlan } from './plan';
import { computeScore } from './score';
import { MAX_SUGGESTED, PLAN_MIN_SCORE } from './rules';
import type { EngineState, PathResult, ReqId } from './types';

export function shortestPath(state: EngineState): PathResult {
  const score = computeScore(state);
  const plan = checkPlan(state);
  const mustClose: ReqId[] = [];
  for (const f of plan.reasons) {
    if (f.code !== 'GAP_OVER_1_POINT' && f.code !== 'NEVER_ON_PLAN') continue;
    for (const id of f.reqIds) if (!mustClose.includes(id)) mustClose.push(id);
  }
  const keyOf = (id: ReqId): string | null => {
    const items = state.planItems.filter((p) => p.reqId === id);
    return (items.find((p) => p.state === 'open') ?? items[0])?.jiraKey ?? null;
  };
  const costOf = new Map(score.gaps.map((g) => [g.reqId, g.cost]));
  const rest = score.gaps.filter((g) => !mustClose.includes(g.reqId)).map((g) => g.reqId);   // already cost desc, then table order
  const suggested = [...mustClose, ...rest].slice(0, MAX_SUGGESTED)
    .map((reqId) => ({ reqId, jiraKey: keyOf(reqId), points: costOf.get(reqId) ?? 0 }));
  return { pointsNeeded: Math.max(0, PLAN_MIN_SCORE - score.score), mustClose, suggested };
}
