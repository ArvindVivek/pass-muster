import { requirements } from '../../src/engine';
import { NEVER_ON_PLAN } from '../../src/engine/rules';
import type { EngineState, Partial, PlanItemState, ReqId, ReqState, Status } from '../../src/engine';

export function allWith(status: Status): EngineState {
  const statuses: Record<ReqId, ReqState> = {};
  for (const r of requirements()) statuses[r.id] = { reqId: r.id, status, partial: 'none' };
  return { statuses, planItems: [] };
}

export const allMet = (): EngineState => allWith('met');

export function withStatus(state: EngineState, reqId: ReqId, status: Status, partial: Partial = 'none'): EngineState {
  return { statuses: { ...state.statuses, [reqId]: { reqId, status, partial } }, planItems: state.planItems };
}

export function withPlan(state: EngineState, item: Partial_<PlanItemState> & { reqId: ReqId }): EngineState {
  const full: PlanItemState = { jiraKey: null, ownerAccountId: 'owner-1', dueDate: '2027-01-15', state: 'open', ...item };
  return { statuses: state.statuses, planItems: [...state.planItems, full] };
}
type Partial_<T> = { [K in keyof T]?: T[K] };

/** Not met with a complete plan item, for each ID. */
export function gapsWithPlans(state: EngineState, ids: ReqId[], due = '2027-01-15'): EngineState {
  let s = state;
  for (const id of ids) s = withPlan(withStatus(s, id, 'not_met'), { reqId: id, dueDate: due });
  return s;
}

/** The 1-point IDs that may sit on a plan (not on the never-on-plan list), in table order. */
export function onePointIds(): ReqId[] {
  return requirements().filter((r) => r.points === 1 && !r.partialKind && !NEVER_ON_PLAN.includes(r.id)).map((r) => r.id);
}
