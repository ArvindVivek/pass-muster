// FROZEN CONTRACT. Copied exactly from docs/design.md section 3 by F0.
// Change it only through the main session, and change design.md in the same commit.

export type ReqId = string;                       // canonical form 'AC.L2-3.1.1'
export type Family = 'AC'|'AT'|'AU'|'CM'|'IA'|'IR'|'MA'|'MP'|'PS'|'PE'|'RA'|'CA'|'SC'|'SI';
export type Status = 'met'|'met_enduring_exception'|'met_temporary_deficiency'|'not_met'|'na'|'not_assessed';
export type Partial = 'none'|'mfa_remote_privileged'|'encryption_not_fips';

export interface Requirement {
  id: ReqId;
  family: Family;
  familyName: string;        // 'Access Control'
  shortName: string;         // 'Escort Visitors' (from the regulation and the DoD Assessment Guide)
  plainName: string;         // 'Escort visitors' (used in reason text)
  statement: string;         // NIST SP 800-171 Rev 2 text
  points: 0 | 1 | 3 | 5;     // cost when not met with no partial credit (CA.L2-3.12.4 is 0)
  partialKind?: 'mfa_remote_privileged' | 'encryption_not_fips';   // only IA.L2-3.5.3 and SC.L2-3.13.11
  neverOnPlan: boolean;      // the six of 170.21(a)(2)(iii)
  gate?: 'ssp';              // only CA.L2-3.12.4
}

export interface ReqState { reqId: ReqId; status: Status; partial: Partial; }
export interface PlanItemState {
  reqId: ReqId; jiraKey: string | null; ownerAccountId: string | null;
  dueDate: string | null;    // 'YYYY-MM-DD'
  state: 'open' | 'done';
}
export interface EngineState {
  statuses: Partial_<Record<ReqId, ReqState>>;   // a missing ID means not_assessed
  planItems: PlanItemState[];
}
type Partial_<T> = { [K in keyof T]?: T[K] };

export interface Gap { reqId: ReqId; cost: number; partial: Partial; }
export interface ScoreResult {
  score: number; max: 110; floor: -203;
  lost: number;
  lostByFamily: Record<Family, number>;
  gaps: Gap[];               // sorted by cost desc, then ID
  reportable: boolean;       // false when CA.L2-3.12.4 is not met
  reportBlock: string | null;// 'Score cannot be reported until the system security plan is in place.'
}

export type FindingCode =
  | 'SCORE_BELOW_88' | 'GAP_OVER_1_POINT' | 'NEVER_ON_PLAN' | 'NO_PLAN_ITEM'
  | 'PLAN_ITEM_INCOMPLETE' | 'DUE_AFTER_DEADLINE' | 'DUE_IN_LAST_14_DAYS';
export interface Finding { code: FindingCode; reqIds: ReqId[]; text: string; ruleRef: string; ours: boolean; }
export interface PlanCheck {
  allowed: boolean; reasons: Finding[]; warnings: Finding[];
  deadline: string | null;   // conditionalDate + 180 days
  daysLeft: number | null;   // from `today` to deadline; negative once past
}
export interface Change { reqId: ReqId; status: Status; partial: Partial; }
export interface WhatIfResult {
  scoreBefore: number; scoreAfter: number; delta: number;
  allowedBefore: boolean; allowedAfter: boolean;
  reasons: Finding[];        // reasons after the change
  newReasons: Finding[];     // codes or reqIds not present before
  assumption: string;        // 'Assumes you would add a fix plan item for each new gap.'
}
export interface PathResult {
  pointsNeeded: number;      // max(0, 88 - score)
  mustClose: ReqId[];        // reqIds behind GAP_OVER_1_POINT and NEVER_ON_PLAN
  suggested: { reqId: ReqId; jiraKey: string | null; points: number }[];  // blockers first, then cost desc; at most 10
}
export type EngineError =
  | { code: 'UNKNOWN_REQUIREMENT'; input: string }
  | { code: 'BAD_STATUS'; input: string }
  | { code: 'BAD_PARTIAL'; input: string; reason: string }
  | { code: 'TOO_MANY_CHANGES'; max: 20 }
  | { code: 'EMPTY_CHANGES' };
