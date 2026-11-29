// The fictional sample company (docs/design.md section 9). Pure data and a pure state builder:
// the seed job (A5, after the kit sync) writes these rows; the engine tests and the UI mock
// read them directly, so all three always agree on 84.
import { addDays } from '../engine/dates';
import { requirements } from '../engine/table';
import type { EngineState, Partial, PlanItemState, ReqId, ReqState, Status } from '../engine/types';

export const SEED_TAG = 'pass-muster-sample';
export const SAMPLE_PROJECT = { key: 'SECFIX', name: 'Security fix plan' } as const;
export const SAMPLE_SPACE = { key: 'SECEV', name: 'Security evidence' } as const;

export interface SampleGap { jiraKey: string; reqId: ReqId; partial: Partial; dueInDays: number }

/** The 12 open gaps: 26 points, so the working score is 84. */
export const SAMPLE_GAPS: readonly SampleGap[] = [
  { jiraKey: 'SECFIX-1', reqId: 'IA.L2-3.5.3', partial: 'none', dueInDays: 45 },
  { jiraKey: 'SECFIX-2', reqId: 'AU.L2-3.3.1', partial: 'none', dueInDays: 30 },
  { jiraKey: 'SECFIX-3', reqId: 'IR.L2-3.6.1', partial: 'none', dueInDays: 30 },
  { jiraKey: 'SECFIX-4', reqId: 'SC.L2-3.13.11', partial: 'encryption_not_fips', dueInDays: 120 },
  { jiraKey: 'SECFIX-5', reqId: 'PE.L2-3.10.3', partial: 'none', dueInDays: 14 },
  { jiraKey: 'SECFIX-6', reqId: 'AC.L2-3.1.8', partial: 'none', dueInDays: 60 },
  { jiraKey: 'SECFIX-7', reqId: 'AC.L2-3.1.9', partial: 'none', dueInDays: 60 },
  { jiraKey: 'SECFIX-8', reqId: 'AC.L2-3.1.10', partial: 'none', dueInDays: 90 },
  { jiraKey: 'SECFIX-9', reqId: 'AU.L2-3.3.4', partial: 'none', dueInDays: 90 },
  { jiraKey: 'SECFIX-10', reqId: 'CM.L2-3.4.9', partial: 'none', dueInDays: 150 },
  // 170 days: inside the last 14 days of the 180-day window once a Conditional date is set on seed day.
  { jiraKey: 'SECFIX-11', reqId: 'IA.L2-3.5.6', partial: 'none', dueInDays: 170 },
  { jiraKey: 'SECFIX-12', reqId: 'MP.L2-3.8.4', partial: 'none', dueInDays: 100 },
];

export const SAMPLE_SPECIAL: readonly { reqId: ReqId; status: Status; note: string }[] = [
  { reqId: 'MA.L2-3.7.6', status: 'met_enduring_exception', note: "Supervised by the shop lead; vendor laptop never left alone." },
  { reqId: 'AC.L2-3.1.16', status: 'na', note: "No wireless network inside the shop's controlled area." },
];

/** Builds the seeded engine state. `seedDay` is the UTC date the sample was loaded. */
export function sampleEngineState(seedDay: string, ownerAccountId = 'sample-owner'): EngineState {
  const statuses: Record<ReqId, ReqState> = {};
  for (const r of requirements()) statuses[r.id] = { reqId: r.id, status: 'met', partial: 'none' };
  for (const s of SAMPLE_SPECIAL) statuses[s.reqId] = { reqId: s.reqId, status: s.status, partial: 'none' };
  for (const g of SAMPLE_GAPS) statuses[g.reqId] = { reqId: g.reqId, status: 'not_met', partial: g.partial };
  const planItems: PlanItemState[] = SAMPLE_GAPS.map((g) => ({
    reqId: g.reqId, jiraKey: g.jiraKey, ownerAccountId, dueDate: addDays(seedDay, g.dueInDays), state: 'open',
  }));
  return { statuses, planItems };
}

/** The demo's steps: close work items, then a person confirms the requirement as met. */
export function closeAndConfirm(state: EngineState, jiraKeys: string[]): EngineState {
  const statuses = { ...state.statuses };
  const planItems = state.planItems.map((p) => {
    if (!p.jiraKey || !jiraKeys.includes(p.jiraKey)) return { ...p };
    statuses[p.reqId] = { reqId: p.reqId, status: 'met', partial: 'none' };
    return { ...p, state: 'done' as const };
  });
  return { statuses, planItems };
}
