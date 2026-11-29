// Loads what the engine needs from the store: one query per table (design.md section 4), then the
// pure functions in src/engine/ do the rest. A requirement with no row is not_assessed.
import type { EngineState, ReqState } from '../engine/types';
import { listPlanItems, listStatuses } from './repo';

export async function loadEngineState(): Promise<EngineState> {
  const [statusRows, planRows] = await Promise.all([listStatuses(), listPlanItems()]);
  const statuses: EngineState['statuses'] = {};
  for (const r of statusRows) {
    const s: ReqState = { reqId: r.reqId, status: r.status, partial: r.partial };
    statuses[r.reqId] = s;
  }
  return {
    statuses,
    planItems: planRows.map((p) => ({
      reqId: p.reqId, jiraKey: p.jiraKey, ownerAccountId: p.ownerAccountId, dueDate: p.dueDate, state: p.state,
    })),
  };
}
