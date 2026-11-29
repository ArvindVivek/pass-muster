// Every rule constant the engine uses, each with its section of 32 CFR part 170
// (the CMMC program rule, 89 FR 83092, in force since Dec 16, 2024). Rules marked "ours" are
// Pass Muster's own conservative choices, and every finding they produce says so.
import type { FindingCode, ReqId, Status } from './types';

/** The date kill-gate step 1 last confirmed part 170 unchanged. Update it with `npm run rules:status`. */
export const RULES_CHECKED_ON = '2026-11-28';
/** The only amendment date of part 170 so far (eCFR versions API). */
export const RULES_IN_FORCE_SINCE = '2024-12-16';

/** 170.24(c)(2): every assessment starts from the maximum score of 110, one point per requirement. */
export const MAX_SCORE = 110 as const;
/** 170.24(c)(2): the lowest possible score when all 110 are not met (110 - 313). */
export const FLOOR_SCORE = -203 as const;

/**
 * 170.21(a)(2)(i): a Conditional status (a fix plan) needs a score of at least 80% of the
 * maximum, which is 88 of 110.
 */
export const PLAN_MIN_SCORE = 88;

/** 170.21(a)(2)(ii): only requirements worth 1 point may sit on a fix plan... */
export const PLAN_MAX_GAP_COST = 1;
/** ...except SC.L2-3.13.11 (encryption that is not FIPS-validated) scored at 3 under 170.24(c)(2)(i)(B)(4). */
export const PLAN_COST_EXCEPTION: { reqId: ReqId; cost: number } = { reqId: 'SC.L2-3.13.11', cost: 3 };

/** 170.21(a)(2)(iii): these six may never be on a fix plan, whatever the score. */
export const NEVER_ON_PLAN: readonly ReqId[] = [
  'AC.L2-3.1.20', 'AC.L2-3.1.22', 'CA.L2-3.12.4', 'PE.L2-3.10.3', 'PE.L2-3.10.4', 'PE.L2-3.10.5',
];

/**
 * 170.24(c)(2)(i)(B)(4) and (5): the only partial credit. Multi-factor sign-in used for remote
 * and privileged access but not for all staff, and encryption in place that is not FIPS-validated,
 * each cost 3 instead of 5.
 */
export const PARTIAL_COST = 3;

/** 170.24(b)(1)(i)-(ii) and (b)(3): these statuses lose no points. */
export const FREE_STATUSES: ReadonlySet<Status> = new Set<Status>([
  'met', 'met_enduring_exception', 'met_temporary_deficiency', 'na',
]);
/** Ours: a requirement nobody has assessed yet counts as not met, so the score never flatters. */
export const NOT_ASSESSED_COUNTS_AS_NOT_MET = true;

/** 170.24(c)(2)(i)(B)(6): without a system security plan (CA.L2-3.12.4) there is no score to report. */
export const SSP_REQ_ID: ReqId = 'CA.L2-3.12.4';
export const REPORT_BLOCK_TEXT = 'Score cannot be reported until the system security plan is in place.';

/** 170.21(b): every plan item must be closed within 180 days of the Conditional status date. */
export const CLOSEOUT_DAYS = 180;
/**
 * Ours, from 170.16(a)(1)(ii)(B): the closeout is a new self-assessment whose score must be
 * posted. A due date in the last 14 days before the deadline leaves little room for that, so it
 * warns. 14 days is our margin, not a regulatory number.
 */
export const LAST_DAYS_WARNING = 14;

/** Ours: what-if input is one string from a chat agent; 20 changes covers any real question. */
export const MAX_CHANGES = 20 as const;

/** Section reference and "ours" flag for every finding code, in the order findings are listed. */
export const FINDING_RULES: Record<FindingCode, { ruleRef: string; ours: boolean }> = {
  SCORE_BELOW_88: { ruleRef: '32 CFR 170.21(a)(2)(i)', ours: false },
  GAP_OVER_1_POINT: { ruleRef: '32 CFR 170.21(a)(2)(ii)', ours: false },
  NEVER_ON_PLAN: { ruleRef: '32 CFR 170.21(a)(2)(iii)', ours: false },
  NO_PLAN_ITEM: { ruleRef: '32 CFR 170.24(c)(2)(i)(B)(6)', ours: false },
  PLAN_ITEM_INCOMPLETE: { ruleRef: 'Our rule', ours: true },
  DUE_AFTER_DEADLINE: { ruleRef: '32 CFR 170.21(b)', ours: false },
  DUE_IN_LAST_14_DAYS: { ruleRef: 'Our rule, from 32 CFR 170.16(a)(1)(ii)(B)', ours: true },
};

export const WHAT_IF_ASSUMPTION = 'Assumes you would add a fix plan item for each new gap.';

/** Ours: the shortest-path list stays short enough to read in a chat answer. */
export const MAX_SUGGESTED = 10;
