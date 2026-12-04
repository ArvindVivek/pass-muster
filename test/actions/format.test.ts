// The action answer templates on the seeded sample company, pushed through the real engine.
// The rule: every number in `answer` equals a number in `data` (build plan A4).
import { describe, expect, it } from 'vitest';
import {
  LIMITS, MAX_GAP_ROWS, RULE_DATE, accessAnswer, failure, formatGaps, formatPath, formatPlan, formatScore, formatWhatIf,
  shortRef,
} from '../../src/actions/format';
import { parseWhatIfChanges } from '../../src/actions/parse';
import { checkPlan, computeScore, requirements, RULES_CHECKED_ON, shortestPath, whatIf } from '../../src/engine';
import type { EngineState, ReqId } from '../../src/engine';
import { closeAndConfirm, sampleEngineState } from '../../src/seed/sampleCompany';
import type { ActionAnswer, BoardView, ReqRow, RowFlag } from '../../src/contracts';
import { allMet, gapsWithPlans, onePointIds } from '../engine/helpers';

const SEED_DAY = '2026-12-01';
const DEMO_CLOSED = ['SECFIX-1', 'SECFIX-2', 'SECFIX-3', 'SECFIX-5'];
// The seed's weak evidence with AI off (test/seed/seedJob.test.ts): a draft (5) and no link (1).
const SEED_WEAK = [
  { reqId: 'AT.L2-3.2.1', points: 5, why: 'Evidence is a draft', flag: 'draft' as RowFlag },
  { reqId: 'MP.L2-3.8.9', points: 1, why: 'No evidence linked', flag: 'no_evidence' as RowFlag },
];

function boardFrom(state: EngineState, opts: { conditionalDate?: string; today?: string; ready?: ReqId[] } = {}): BoardView {
  const score = computeScore(state);
  const cost = new Map(score.gaps.map((g) => [g.reqId, g.cost]));
  const rows: ReqRow[] = requirements().map((r) => {
    const st = state.statuses[r.id];
    const item = state.planItems.find((p) => p.reqId === r.id);
    const weak = SEED_WEAK.find((w) => w.reqId === r.id);
    return {
      id: r.id, family: r.family, shortName: r.shortName, plainName: r.plainName, points: r.points,
      partialKind: r.partialKind, neverOnPlan: r.neverOnPlan,
      status: st?.status ?? 'not_assessed', partial: st?.partial ?? 'none', cost: cost.get(r.id) ?? 0,
      readyToConfirm: opts.ready?.includes(r.id) ?? false, confirmedBy: null, confirmedAt: null, note: null,
      jiraKey: item?.jiraKey ?? null, evidence: [], flags: weak ? [weak.flag] : [], quote: null, reason: null,
    };
  });
  return {
    projectKey: 'SECFIX', hasConfluence: true, aiOn: false,
    score, plan: checkPlan(state, { conditionalDate: opts.conditionalDate, today: opts.today }), path: shortestPath(state),
    weak: { points: 6, items: SEED_WEAK.map(({ reqId, points, why }) => ({ reqId, points, why })) },
    rows, lastAssessment: null, rulesCheckedOn: RULES_CHECKED_ON, seed: 'loaded', seedFailed: null,
    running: { check: null, seed: null },
  };
}

const seeded = (): BoardView => boardFrom(sampleEngineState(SEED_DAY));
const demoState = (): EngineState => closeAndConfirm(sampleEngineState(SEED_DAY), DEMO_CLOSED);

/** Numbers a person reads in the answer: requirement IDs, Jira keys, section numbers, dates and list markers removed. */
function answerNumbers(answer: string): number[] {
  const plain = answer
    .replace(/[A-Z]{2}\.L2-\d+\.\d+\.\d+/g, ' ')
    .replace(/[A-Z][A-Z0-9]+-\d+/g, ' ')
    .replace(/\d+\.\d+(\([a-z0-9]+\))+/gi, ' ')
    .replace(/[A-Z][a-z]{2} \d{1,2}, \d{4}/g, ' ')
    .replace(/(^|\. )\d+\) /g, ' ');
  return [...plain.matchAll(/\d+/g)].map((m) => Number(m[0]));
}

/** Every number in `data`: numeric leaves (as absolute values) and the digits in engine finding texts. */
function dataNumbers(data: unknown, out = new Set<number>()): Set<number> {
  if (typeof data === 'number') out.add(Math.abs(data));
  else if (Array.isArray(data)) data.forEach((d) => dataNumbers(d, out));
  else if (data && typeof data === 'object') {
    for (const [k, v] of Object.entries(data)) {
      if (k === 'text' && typeof v === 'string') answerNumbers(v).forEach((n) => out.add(n));
      else dataNumbers(v, out);
    }
  }
  return out;
}

// The fixed rule numbers the templates may name: the maximum score and the plan minimum.
const RULE_NUMBERS = [110, 88];

function expectNumbersMatch(a: ActionAnswer<unknown>): void {
  const nums = answerNumbers(a.answer);
  expect(nums.length).toBeGreaterThan(0);
  const allowed = dataNumbers(a.data);
  for (const n of RULE_NUMBERS) allowed.add(n);
  for (const n of nums) expect(allowed, `${n} in "${a.answer}"`).toContain(n);
}

describe('answers on the seeded state', () => {
  it('[design 8] get-score: 84 of 110, 26 points across 12 gaps', () => {
    const a = formatScore(seeded());
    expect(a.answer).toBe('The working score is 84 of 110. 26 points are lost across 12 gaps. Last saved assessment: none.');
    expect(a.data).toMatchObject({ score: 84, lost: 26, gapsCount: 12, reportable: true, lastAssessment: null });
    expect(a.data.lostByFamily.IA).toBe(6);   // multi-factor sign-in (5) and IA.L2-3.5.6 (1)
  });

  it('[design 8] check-plan: no, with the three reasons and their section numbers', () => {
    const a = formatPlan(seeded());
    expect(a.answer).toBe([
      'No, these gaps cannot wait on a fix plan yet.',
      '1) The score is 84 of 110. A fix plan needs at least 88 (80% of 110) (170.21(a)(2)(i)).',
      '2) 3 open gaps are worth more than 1 point: Audit records (5), Multi-factor sign-in (5), Incident handling (5). Only 1-point gaps may wait on a plan (170.21(a)(2)(ii)).',
      '3) Escort visitors can never be on a fix plan. It must be met (170.21(a)(2)(iii)).',
    ].join(' '));
    expect(a.data.allowed).toBe(false);
    expect(a.data.reasons.map((r) => r.code)).toEqual(['SCORE_BELOW_88', 'GAP_OVER_1_POINT', 'NEVER_ON_PLAN']);
  });

  it('[design 8] list-gaps: 12 open gaps, 26 points, the largest first with their work items', () => {
    const a = formatGaps(seeded(), 'gaps');
    expect(a.answer).toBe('12 open gaps, 26 points. Largest: AU.L2-3.3.1 Audit records (5, SECFIX-2), IA.L2-3.5.3 Multi-factor sign-in (5, SECFIX-1) and IR.L2-3.6.1 Incident handling (5, SECFIX-3).');
    expect(a.data.count).toBe(12);
    expect(a.data.points).toBe(26);
    expect(a.data.rows[1]).toEqual({ reqId: 'IA.L2-3.5.3', plainName: 'Multi-factor sign-in', cost: 5, jiraKey: 'SECFIX-1', flags: [] });
  });

  it('[design 8] list-gaps weak: the draft and the missing link, 6 points at risk', () => {
    const a = formatGaps(seeded(), 'weak');
    expect(a.answer).toMatch(/^2 requirements marked met have weak evidence, 6 points at risk\. Largest: AT\.L2-3\.2\.1 .+ \(5, evidence is a draft\) and MP\.L2-3\.8\.9 .+ \(1, no evidence linked\)\.$/);
    expect(a.data.rows.map((r) => [r.reqId, r.cost, r.flags])).toEqual([['AT.L2-3.2.1', 5, ['draft']], ['MP.L2-3.8.9', 1, ['no_evidence']]]);
  });

  it('[design 8] list-gaps ready: rows a person can confirm, largest first', () => {
    const a = formatGaps(boardFrom(sampleEngineState(SEED_DAY), { ready: ['AC.L2-3.1.8', 'IA.L2-3.5.3'] }), 'ready');
    expect(a.answer).toBe('2 requirements are ready for a person to confirm, worth 6 points. Largest: IA.L2-3.5.3 Multi-factor sign-in (5, SECFIX-1) and AC.L2-3.1.8 '
      + `${a.data.rows[1]!.plainName} (1, SECFIX-6).`);
    expect(formatGaps(seeded(), 'ready').answer).toBe('No requirement is ready for a person to confirm.');
  });

  it('[design 8] shortest-path: 4 more points, 4 gaps must close, and their work items', () => {
    const a = formatPath(seeded());
    expect(a.answer).toBe('You need 4 more points, and 4 gaps must close before any plan is allowed: AU.L2-3.3.1 Audit records, '
      + 'IA.L2-3.5.3 Multi-factor sign-in, IR.L2-3.6.1 Incident handling and PE.L2-3.10.3 Escort visitors. '
      + 'Close SECFIX-2, SECFIX-1, SECFIX-3 and SECFIX-5 first.');
    expect(a.data).toMatchObject({ pointsNeeded: 4, mustClose: ['AU.L2-3.3.1', 'IA.L2-3.5.3', 'IR.L2-3.6.1', 'PE.L2-3.10.3'] });
  });

  it('[design 8] what-if after the demo closes: 97 of 110 (-3), a fix plan is no longer allowed', () => {
    const changes = parseWhatIfChanges('IA.L2-3.5.3=not_met:mfa_remote_privileged');
    if (!changes.ok) throw new Error(changes.answer);
    const a = formatWhatIf(whatIf(demoState(), changes.value), changes.value);
    expect(a.answer).toBe('97 of 110 (−3). A fix plan is no longer allowed: multi-factor sign-in is worth 3 points, so it cannot wait on a plan (170.21(a)(2)(ii)). '
      + 'This assumes you would add a fix plan item for the new gap.');
    expect(a.data).toMatchObject({ scoreBefore: 100, scoreAfter: 97, delta: -3, allowedBefore: true, allowedAfter: false });
  });

  it('[build plan A4] answer numbers equal data numbers for all five tools', () => {
    const board = seeded();
    const demo = boardFrom(demoState(), { conditionalDate: SEED_DAY, today: SEED_DAY, ready: ['IA.L2-3.5.6'] });
    const answers: ActionAnswer<unknown>[] = [
      formatScore(board), formatScore({ ...board, lastAssessment: { score: 82, allowed: false, savedAt: '2026-11-20T09:00:00Z' } }),
      formatPlan(board), formatPlan(demo),
      formatGaps(board, 'gaps'), formatGaps(board, 'weak'), formatGaps(demo, 'ready'), formatGaps(demo, 'gaps'),
      formatPath(board), formatPath(demo),
    ];
    for (const input of ['IA.L2-3.5.3=not_met:mfa_remote_privileged', 'PE.L2-3.10.3=met, AU.L2-3.3.1=met', 'AC.L2-3.1.1=not_met,AC.L2-3.1.2=not_met']) {
      const c = parseWhatIfChanges(input);
      if (!c.ok) throw new Error(c.answer);
      answers.push(formatWhatIf(whatIf(sampleEngineState(SEED_DAY), c.value), c.value));
      answers.push(formatWhatIf(whatIf(demoState(), c.value), c.value));
    }
    for (const a of answers) expectNumbersMatch(a);
  });
});

describe('other states', () => {
  it('[design 8] get-score names the last saved assessment and the system security plan block', () => {
    const state = { ...sampleEngineState(SEED_DAY) };
    state.statuses = { ...state.statuses, 'CA.L2-3.12.4': { reqId: 'CA.L2-3.12.4', status: 'not_met', partial: 'none' } };
    const a = formatScore({ ...boardFrom(state), lastAssessment: { score: 82, allowed: false, savedAt: '2026-11-20T09:00:00Z' } });
    expect(a.answer).toContain('Score cannot be reported until the system security plan is in place.');
    expect(a.answer).toMatch(/Last saved assessment: 82 of 110, saved Nov 20, 2026\.$/);
  });

  it('[design 8] check-plan: yes, with the deadline and the last-14-days warning', () => {
    const a = formatPlan(boardFrom(demoState(), { conditionalDate: SEED_DAY, today: SEED_DAY }));
    expect(a.answer).toMatch(/^Yes, the open gaps may wait on a fix plan\. The 180-day deadline is May 30, 2027 \(180 days left\)\. Warning: .+\(our rule, from 170\.16\(a\)\(1\)\(ii\)\(B\)\)\.$/);
    expect(a.data.allowed).toBe(true);
  });

  it('[ours] check-plan with no gaps says nothing needs a plan', () => {
    expect(formatPlan(boardFrom(allMet())).answer).toBe('There are no open gaps, so nothing needs a fix plan.');
  });

  it('[ours] shortest-path when nothing blocks: at 88 already, or the fewest gaps that reach it', () => {
    expect(formatPath(boardFrom(demoState())).answer).toBe('The score already reaches 88, and no gap has to close before a plan is allowed.');
    const ids = onePointIds().slice(0, 23);
    const a = formatPath(boardFrom(gapsWithPlans(allMet(), ids)));
    expect(a.data.pointsNeeded).toBe(1);
    expect(a.answer).toBe(`You need 1 more point, and no gap has to close before a plan is allowed. Close ${ids[0]} first.`);
  });

  it('[ours] list-gaps caps rows at 25 and says so', () => {
    const ids = onePointIds().slice(0, 30);
    const a = formatGaps(boardFrom(gapsWithPlans(allMet(), ids)), 'gaps');
    expect(a.data.count).toBe(30);
    expect(a.data.points).toBe(30);
    expect(a.data.rows).toHaveLength(MAX_GAP_ROWS);
    expect(a.answer).toMatch(/\(1, no work item\)\. The list shows the first 25\.$/);
    expect(formatGaps(boardFrom(allMet()), 'gaps').answer).toBe('No open gaps.');
  });

  it('[ours] what-if when the plan stays blocked, and when a change opens it', () => {
    const seedState = sampleEngineState(SEED_DAY);
    const onePoint = onePointIds().find((id) => seedState.statuses[id]?.status === 'met')!;
    const same = parseWhatIfChanges(`${onePoint}=not_met`);
    if (!same.ok) throw new Error(same.answer);
    expect(formatWhatIf(whatIf(seedState, same.value), same.value).answer)
      .toBe('83 of 110 (−1). A fix plan is still not allowed, for the same reasons as now. This assumes you would add a fix plan item for the new gap.');
    const worse = parseWhatIfChanges('AC.L2-3.1.1=not_met');
    if (!worse.ok) throw new Error(worse.answer);
    expect(formatWhatIf(whatIf(seedState, worse.value), worse.value).answer)
      .toMatch(/^79 of 110 \(−5\)\. A fix plan is still not allowed, and there is a new reason: 4 open gaps are worth more than 1 point: .+ \(170\.21\(a\)\(2\)\(ii\)\)\. This assumes/);
    const close = parseWhatIfChanges('AU.L2-3.3.1=met, IA.L2-3.5.3=met, IR.L2-3.6.1=met, PE.L2-3.10.3=met');
    if (!close.ok) throw new Error(close.answer);
    expect(formatWhatIf(whatIf(sampleEngineState(SEED_DAY), close.value), close.value).answer)
      .toBe('100 of 110 (+16). A fix plan would now be allowed.');
  });

  it('[design 8] every answer carries the rule date and the limits line', () => {
    expect(RULE_DATE).toBe(`Rules as in 32 CFR part 170, unchanged since Dec 16, 2024. Checked on ${RULES_CHECKED_ON}.`);
    expect(LIMITS).toBe('A working aid. The Affirming Official decides.');
    expect(formatScore(seeded())).toMatchObject({ ok: true, ruleDate: RULE_DATE, limits: LIMITS });
    expect(failure('x')).toEqual({ ok: false, answer: 'x', data: null, ruleDate: RULE_DATE, limits: LIMITS });
  });

  it('[design 8] the access answer names the project, or asks for setup', () => {
    expect(accessAnswer('SECFIX', 'Ask a Jira admin to set up Pass Muster.')).toBe('You need access to project SECFIX to use Pass Muster.');
    expect(accessAnswer(null, 'Ask a Jira admin to set up Pass Muster.')).toBe('Ask a Jira admin to set up Pass Muster.');
  });

  it('[ours] section numbers drop the "32 CFR" prefix and keep our own rules marked', () => {
    expect(shortRef('32 CFR 170.21(a)(2)(ii)')).toBe('170.21(a)(2)(ii)');
    expect(shortRef('Our rule')).toBe('our rule');
    expect(shortRef('Our rule, from 32 CFR 170.16(a)(1)(ii)(B)')).toBe('our rule, from 170.16(a)(1)(ii)(B)');
  });
});
