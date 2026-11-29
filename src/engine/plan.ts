// The fix-plan check: may the open gaps wait on a plan (a Conditional status)?
// 32 CFR 170.21, 170.24(c) and 170.16. No AI, no I/O.
import { computeScore } from './score';
import { closeoutDates, formatDate, isIsoDate, toDay, todayUtc } from './dates';
import { compareReqIds, plainNameOf } from './table';
import { FINDING_RULES, NEVER_ON_PLAN, PLAN_COST_EXCEPTION, PLAN_MAX_GAP_COST, PLAN_MIN_SCORE } from './rules';
import type { EngineState, Finding, FindingCode, Gap, PlanCheck, PlanItemState, ReqId } from './types';

export interface PlanOptions { conditionalDate?: string; today?: string; ignoreNoPlanFor?: ReqId[] }

function finding(code: FindingCode, reqIds: ReqId[], text: string): Finding {
  return { code, reqIds, text, ...FINDING_RULES[code] };
}

/** 'A', 'A and B', 'A, B and C'. */
export function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function blocksOverOnePoint(g: Gap): boolean {
  if (g.cost <= PLAN_MAX_GAP_COST) return false;
  return !(g.reqId === PLAN_COST_EXCEPTION.reqId && g.cost === PLAN_COST_EXCEPTION.cost);
}

function uniqueSorted(ids: ReqId[]): ReqId[] {
  return [...new Set(ids)].sort(compareReqIds);
}

export function checkPlan(state: EngineState, opts: PlanOptions = {}): PlanCheck {
  const score = computeScore(state);
  const openGaps = [...score.gaps].sort((a, b) => compareReqIds(a.reqId, b.reqId));
  const reasons: Finding[] = [];
  const warnings: Finding[] = [];

  // 1. 170.21(a)(2)(i)
  if (score.score < PLAN_MIN_SCORE) {
    reasons.push(finding('SCORE_BELOW_88', [],
      `The score is ${score.score} of 110. A fix plan needs at least 88 (80% of 110).`));
  }

  // 2. 170.21(a)(2)(ii): in the same order as the score's gaps (cost, then table order).
  const over = score.gaps.filter(blocksOverOnePoint);
  if (over.length === 1) {
    const g = over[0]!;
    reasons.push(finding('GAP_OVER_1_POINT', [g.reqId], `${plainNameOf(g.reqId)} is worth ${g.cost} points, so it cannot wait on a plan.`));
  } else if (over.length > 1) {
    const parts = over.map((g) => `${plainNameOf(g.reqId)} (${g.cost})`);
    reasons.push(finding('GAP_OVER_1_POINT', over.map((g) => g.reqId),
      `${over.length} open gaps are worth more than 1 point: ${parts.join(', ')}. Only 1-point gaps may wait on a plan.`));
  }

  // 3. 170.21(a)(2)(iii)
  const never = openGaps.filter((g) => NEVER_ON_PLAN.includes(g.reqId)).map((g) => g.reqId);
  if (never.length === 1) {
    reasons.push(finding('NEVER_ON_PLAN', never, `${plainNameOf(never[0]!)} can never be on a fix plan. It must be met.`));
  } else if (never.length > 1) {
    reasons.push(finding('NEVER_ON_PLAN', never,
      `${never.length} open gaps can never be on a fix plan: ${listJoin(never.map(plainNameOf))}. They must be met.`));
  }

  // 4a. 170.24(c)(2)(i)(B)(6): every open gap needs a plan item (open or done).
  const planned = new Set(state.planItems.map((p) => p.reqId));
  const ignore = new Set(opts.ignoreNoPlanFor ?? []);
  const unplanned = openGaps.map((g) => g.reqId).filter((id) => !planned.has(id) && !ignore.has(id));
  if (unplanned.length === 1) {
    reasons.push(finding('NO_PLAN_ITEM', unplanned, `${plainNameOf(unplanned[0]!)} has no fix plan item.`));
  } else if (unplanned.length > 1) {
    reasons.push(finding('NO_PLAN_ITEM', unplanned,
      `${unplanned.length} open gaps have no fix plan item: ${listJoin(unplanned.map(plainNameOf))}.`));
  }

  // 4b. Ours: an open plan item needs an owner and a due date.
  const open = [...state.planItems].filter((p) => p.state === 'open').sort((a, b) => compareReqIds(a.reqId, b.reqId));
  const incomplete = open.filter((p) => !p.ownerAccountId || !p.dueDate);
  if (incomplete.length > 0) {
    const missing = (p: PlanItemState): string =>
      !p.ownerAccountId && !p.dueDate ? 'owner and no due date' : !p.ownerAccountId ? 'owner' : 'due date';
    const ids = uniqueSorted(incomplete.map((p) => p.reqId));
    const text = incomplete.length === 1
      ? `${plainNameOf(incomplete[0]!.reqId)} has a plan item with no ${missing(incomplete[0]!)}.`
      : `${incomplete.length} plan items are missing an owner or a due date: ${listJoin(incomplete.map((p) => `${plainNameOf(p.reqId)} (no ${missing(p)})`))}.`;
    reasons.push(finding('PLAN_ITEM_INCOMPLETE', ids, text));
  }

  // 5 and W. 170.21(b), and our last-14-days warning, once the Conditional date is known.
  let deadline: string | null = null;
  let daysLeft: number | null = null;
  if (opts.conditionalDate) {
    const dates = closeoutDates(opts.conditionalDate, opts.today ?? todayUtc());
    deadline = dates.deadline;
    daysLeft = dates.daysLeft;
    const dated = open.filter((p) => p.dueDate && isIsoDate(p.dueDate));
    const late = dated.filter((p) => toDay(p.dueDate!) > toDay(dates.deadline));
    const tight = dated.filter((p) => toDay(p.dueDate!) >= toDay(dates.warnFrom) && toDay(p.dueDate!) <= toDay(dates.deadline));
    const dl = formatDate(dates.deadline);
    if (late.length === 1) {
      const p = late[0]!;
      reasons.push(finding('DUE_AFTER_DEADLINE', [p.reqId],
        `${plainNameOf(p.reqId)} is due ${formatDate(p.dueDate!)}, after the 180-day deadline of ${dl}.`));
    } else if (late.length > 1) {
      reasons.push(finding('DUE_AFTER_DEADLINE', uniqueSorted(late.map((p) => p.reqId)),
        `${late.length} plan items are due after the 180-day deadline of ${dl}: ${listJoin(late.map((p) => `${plainNameOf(p.reqId)} (${formatDate(p.dueDate!)})`))}.`));
    }
    if (tight.length === 1) {
      const p = tight[0]!;
      warnings.push(finding('DUE_IN_LAST_14_DAYS', [p.reqId],
        `${plainNameOf(p.reqId)} is due ${formatDate(p.dueDate!)}, in the last 14 days. Leave time to re-assess and post the score before ${dl}.`));
    } else if (tight.length > 1) {
      warnings.push(finding('DUE_IN_LAST_14_DAYS', uniqueSorted(tight.map((p) => p.reqId)),
        `${tight.length} plan items are due in the last 14 days: ${listJoin(tight.map((p) => `${plainNameOf(p.reqId)} (${formatDate(p.dueDate!)})`))}. Leave time to re-assess and post the score before ${dl}.`));
    }
  }

  return { allowed: reasons.length === 0, reasons, warnings, deadline, daysLeft };
}
