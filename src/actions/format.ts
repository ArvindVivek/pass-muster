// Rovo and MCP action answers (docs/design.md section 8). `answer` is built from templates only,
// never by AI, and every number in it is read from the same `data` the action returns, so the
// agent can quote the answer and the numbers can never disagree.
import { BRAND } from '../brand';
import { formatDate } from '../engine/dates';
import { listJoin } from '../engine/plan';
import { MAX_SCORE, PLAN_MIN_SCORE, RULES_CHECKED_ON, RULES_IN_FORCE_SINCE } from '../engine/rules';
import type { Change, Family, Finding, PathResult, PlanCheck, ReqId, WhatIfResult } from '../engine/types';
import type { ActionAnswer, BoardView, ReqRow, RowFlag } from '../contracts';
import type { GapKind } from './parse';

export const RULE_DATE = `Rules as in 32 CFR part 170, unchanged since ${formatDate(RULES_IN_FORCE_SINCE)}. Checked on ${RULES_CHECKED_ON}.`;
export const LIMITS = 'A working aid. The Affirming Official decides.';

/** Ours: list-gaps returns at most 25 rows, enough for a chat answer and well under Rovo's payload size. */
export const MAX_GAP_ROWS = 25;
/** Ours: the answer names the largest 3 rows; the rest are in `data`. */
const NAMED_IN_ANSWER = 3;

export const COULD_NOT_READ = `${BRAND.displayName} could not read the data just now. Try again in a minute.`;
export const TOO_SLOW = `${BRAND.displayName} took too long to answer. Try again in a minute.`;
/** When nothing is recorded on this site: an empty store would otherwise score -203 as if real. */
export const NO_ASSESSMENT = `No assessment found on this site yet. Open ${BRAND.displayName} in Jira first.`;
export function accessAnswer(projectKey: string | null, needsSetup: string): string {
  return projectKey ? `You need access to project ${projectKey} to use ${BRAND.displayName}.` : needsSetup;
}

export function reply<T>(ok: boolean, answer: string, data: T): ActionAnswer<T> {
  return { ok, answer, data, ruleDate: RULE_DATE, limits: LIMITS };
}

export function failure(answer: string): ActionAnswer<null> {
  return reply(false, answer, null);
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** '32 CFR 170.21(a)(2)(ii)' -> '170.21(a)(2)(ii)'; 'Our rule, from 32 CFR ...' -> 'our rule, from ...'. */
export function shortRef(ruleRef: string): string {
  const s = ruleRef.replace(/32 CFR /g, '');
  return s.startsWith('Our rule') ? `o${s.slice(1)}` : s;
}

/** A finding as one clause: its text, then its section number in parentheses. */
export function findingClause(f: Finding): string {
  return `${f.text.replace(/\.$/, '')} (${shortRef(f.ruleRef)})`;
}

/** Lowercases the first letter when the clause follows a colon ('Multi-factor' -> 'multi-factor'), but never an acronym. */
function lowerFirst(s: string): string {
  return /^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s;
}

// ---- get-score ----

export interface ScoreData {
  score: number; lost: number; lostByFamily: Record<Family, number>; gapsCount: number;
  reportable: boolean; lastAssessment: BoardView['lastAssessment'];
}

export function formatScore(board: BoardView): ActionAnswer<ScoreData> {
  const s = board.score;
  const data: ScoreData = {
    score: s.score, lost: s.lost, lostByFamily: s.lostByFamily, gapsCount: s.gaps.length,
    reportable: s.reportable, lastAssessment: board.lastAssessment,
  };
  const parts = [`The working score is ${data.score} of ${MAX_SCORE}.`];
  parts.push(data.lost === 0
    ? 'No points are lost.'
    : `${plural(data.lost, 'point')} ${data.lost === 1 ? 'is' : 'are'} lost across ${plural(data.gapsCount, 'gap')}.`);
  if (!data.reportable && s.reportBlock) parts.push(s.reportBlock);
  const last = data.lastAssessment;
  parts.push(last
    ? `Last saved assessment: ${last.score} of ${MAX_SCORE}, saved ${formatDate(last.savedAt.slice(0, 10))}.`
    : 'Last saved assessment: none.');
  return reply(true, parts.join(' '), data);
}

// ---- check-plan ----

export function formatPlan(board: BoardView): ActionAnswer<PlanCheck> {
  const plan = board.plan;
  const parts: string[] = [];
  if (!plan.allowed) {
    parts.push('No, these gaps cannot wait on a fix plan yet.');
    plan.reasons.forEach((f, i) => parts.push(`${i + 1}) ${findingClause(f)}.`));
  } else if (board.score.gaps.length === 0) {
    parts.push('There are no open gaps, so nothing needs a fix plan.');
  } else {
    parts.push('Yes, the open gaps may wait on a fix plan.');
  }
  if (plan.deadline && plan.daysLeft !== null) {
    const when = plan.daysLeft >= 0 ? `${plural(plan.daysLeft, 'day')} left` : `passed ${plural(-plan.daysLeft, 'day')} ago`;
    parts.push(`The 180-day deadline is ${formatDate(plan.deadline)} (${when}).`);
  }
  for (const w of plan.warnings) parts.push(`Warning: ${findingClause(w)}.`);
  return reply(true, parts.join(' '), plan);
}

// ---- list-gaps ----

export interface GapRow { reqId: ReqId; plainName: string; cost: number; jiraKey: string | null; flags: RowFlag[] }
export interface GapsData { kind: GapKind; count: number; points: number; rows: GapRow[] }

function rowLookup(board: BoardView): (id: ReqId) => ReqRow | undefined {
  const byId = new Map(board.rows.map((r) => [r.id, r]));
  return (id) => byId.get(id);
}

function gapRow(id: ReqId, cost: number, row: ReqRow | undefined): GapRow {
  return { reqId: id, plainName: row?.plainName ?? id, cost, jiraKey: row?.jiraKey ?? null, flags: row?.flags ?? [] };
}

function named(rows: GapRow[], detail: (r: GapRow) => string): string {
  return listJoin(rows.slice(0, NAMED_IN_ANSWER).map((r) => `${r.reqId} ${r.plainName} (${r.cost}, ${detail(r)})`));
}

export function formatGaps(board: BoardView, kind: GapKind): ActionAnswer<GapsData> {
  const row = rowLookup(board);
  let all: GapRow[];
  let why = new Map<ReqId, string>();
  if (kind === 'gaps') {
    all = board.score.gaps.map((g) => gapRow(g.reqId, g.cost, row(g.reqId)));
  } else if (kind === 'weak') {
    all = board.weak.items.map((w) => gapRow(w.reqId, w.points, row(w.reqId)));
    why = new Map(board.weak.items.map((w) => [w.reqId, w.why]));
  } else {
    all = board.rows.filter((r) => r.readyToConfirm).map((r) => gapRow(r.id, r.cost, r))
      .sort((a, b) => b.cost - a.cost);   // stable: ties stay in table order
  }
  const data: GapsData = { kind, count: all.length, points: all.reduce((n, r) => n + r.cost, 0), rows: all.slice(0, MAX_GAP_ROWS) };
  const workItem = (r: GapRow): string => r.jiraKey ?? 'no work item';

  let answer: string;
  if (kind === 'gaps') {
    answer = data.count === 0
      ? 'No open gaps.'
      : `${plural(data.count, 'open gap')}, ${plural(data.points, 'point')}. Largest: ${named(data.rows, workItem)}.`;
  } else if (kind === 'weak') {
    answer = data.count === 0
      ? 'No requirement marked met has weak evidence.'
      : `${plural(data.count, 'requirement')} marked met ${data.count === 1 ? 'has' : 'have'} weak evidence, ${plural(data.points, 'point')} at risk. Largest: ${named(data.rows, (r) => lowerFirst(why.get(r.reqId) ?? 'weak evidence'))}.`;
  } else {
    answer = data.count === 0
      ? 'No requirement is ready for a person to confirm.'
      : `${plural(data.count, 'requirement')} ${data.count === 1 ? 'is' : 'are'} ready for a person to confirm, worth ${plural(data.points, 'point')}. Largest: ${named(data.rows, workItem)}.`;
  }
  if (data.count > MAX_GAP_ROWS) answer += ` The list shows the first ${MAX_GAP_ROWS}.`;
  return reply(true, answer, data);
}

// ---- shortest-path ----

export function formatPath(board: BoardView): ActionAnswer<PathResult> {
  const path = board.path;
  const row = rowLookup(board);
  const ref = (id: ReqId): string =>
    path.suggested.find((s) => s.reqId === id)?.jiraKey ?? row(id)?.jiraKey ?? id;
  const parts: string[] = [];

  const need = path.pointsNeeded > 0
    ? `You need ${plural(path.pointsNeeded, 'more point')}`
    : `The score already reaches ${PLAN_MIN_SCORE}`;
  if (path.mustClose.length > 0) {
    const names = path.mustClose.map((id) => `${id} ${row(id)?.plainName ?? id}`);
    parts.push(`${need}, and ${plural(path.mustClose.length, 'gap')} must close before any plan is allowed: ${listJoin(names)}.`);
    parts.push(`Close ${listJoin(path.mustClose.map(ref))} first.`);
  } else {
    parts.push(`${need}, and no gap has to close before a plan is allowed.`);
    if (path.pointsNeeded > 0) {
      // The fewest suggested items, largest first, whose points cover what is needed.
      const pick: ReqId[] = [];
      let got = 0;
      for (const s of path.suggested) {
        if (got >= path.pointsNeeded) break;
        pick.push(s.reqId);
        got += s.points;
      }
      if (pick.length > 0) parts.push(`Close ${listJoin(pick.map(ref))} first.`);
    } else if (!board.plan.allowed) {
      parts.push('Check the fix plan for the other reasons.');
    }
  }
  return reply(true, parts.join(' '), path);
}

// ---- what-if ----

const OPEN_STATUSES = new Set(['not_met', 'not_assessed']);

export function formatWhatIf(result: WhatIfResult, changes: Change[]): ActionAnswer<WhatIfResult> {
  const d = result.delta;
  // U+2212, the minus sign the design uses.
  const delta = d === 0 ? 'no change' : d > 0 ? `+${d}` : `−${-d}`;
  const parts = [`${result.scoreAfter} of ${MAX_SCORE} (${delta}).`];
  const fresh = result.newReasons.map((f) => lowerFirst(findingClause(f))).join('; ');

  if (result.allowedBefore && !result.allowedAfter) {
    parts.push(`A fix plan is no longer allowed: ${fresh || result.reasons.map((f) => lowerFirst(findingClause(f))).join('; ')}.`);
  } else if (!result.allowedBefore && !result.allowedAfter) {
    parts.push(fresh ? `A fix plan is still not allowed, and there is a new reason: ${fresh}.` : 'A fix plan is still not allowed, for the same reasons as now.');
  } else if (!result.allowedBefore && result.allowedAfter) {
    parts.push('A fix plan would now be allowed.');
  } else {
    parts.push('A fix plan is still allowed.');
  }

  const opened = changes.filter((c) => OPEN_STATUSES.has(c.status)).length;
  if (opened > 0) {
    parts.push(opened === 1
      ? 'This assumes you would add a fix plan item for the new gap.'
      : `This ${lowerFirst(result.assumption)}`);
  }
  return reply(true, parts.join(' '), result);
}
