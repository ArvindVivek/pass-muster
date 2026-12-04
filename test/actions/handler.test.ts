// The action handler against mocked services and store: access first, identity from the Forge
// context only, reads only, no AI, and a plain answer for every failure.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/llm', async () => (await import('../../src/kit/testing/llm')).llmModule());

const h = vi.hoisted(() => ({
  allow: true,
  projectKey: 'SECFIX' as string | null,
  conditionalDate: null as string | null,
  board: null as unknown,
  boardError: null as Error | null,
  boardHangs: false,
}));

vi.mock('../../src/services/access', () => ({
  NEEDS_SETUP_MESSAGE: 'Ask a Jira admin to set up Pass Muster.',
  hasPermission: vi.fn(async () => h.allow),
}));
vi.mock('../../src/services/board', () => ({
  buildBoard: vi.fn(async () => {
    if (h.boardError) throw h.boardError;
    if (h.boardHangs) return new Promise(() => {});
    return h.board;
  }),
}));
vi.mock('../../src/store/state', async () => {
  const { sampleEngineState } = await import('../../src/seed/sampleCompany');
  return { loadEngineState: vi.fn(async () => sampleEngineState('2026-12-01')) };
});
vi.mock('../../src/store/settings', () => ({
  getSettings: vi.fn(async () => ({ projectKey: h.projectKey, aiOn: true, confluenceSpaceKey: null, hasConfluence: null })),
  getConditionalDate: vi.fn(async () => h.conditionalDate),
  updateSettings: vi.fn(),
  setConditionalDate: vi.fn(),
  setSeedState: vi.fn(),
}));

import { fakeLlm } from '../../src/kit/testing/llm';
import { hasPermission } from '../../src/services/access';
import { buildBoard } from '../../src/services/board';
import { loadEngineState } from '../../src/store/state';
import * as settings from '../../src/store/settings';
import {
  ACTION_TIME_LIMIT_MS, checkPlanAction, getScoreAction, listGapsAction, shortestPathAction, whatIfAction,
} from '../../src/handlers/actions';
import { COULD_NOT_READ, LIMITS, NO_ASSESSMENT, RULE_DATE, TOO_SLOW } from '../../src/actions/format';
import { checkPlan, computeScore, requirements, RULES_CHECKED_ON, shortestPath } from '../../src/engine';
import { sampleEngineState } from '../../src/seed/sampleCompany';
import type { BoardView, ReqRow } from '../../src/contracts';

const CTX = { principal: { accountId: 'acct-ctx' } };

function seededBoard(): BoardView {
  const state = sampleEngineState('2026-12-01');
  const score = computeScore(state);
  const cost = new Map(score.gaps.map((g) => [g.reqId, g.cost]));
  const rows: ReqRow[] = requirements().map((r) => ({
    id: r.id, family: r.family, shortName: r.shortName, plainName: r.plainName, points: r.points, neverOnPlan: r.neverOnPlan,
    status: state.statuses[r.id]?.status ?? 'not_assessed', partial: state.statuses[r.id]?.partial ?? 'none', cost: cost.get(r.id) ?? 0,
    readyToConfirm: false, confirmedBy: null, confirmedAt: null, note: null,
    jiraKey: state.planItems.find((p) => p.reqId === r.id)?.jiraKey ?? null, evidence: [], flags: [], quote: null, reason: null,
  }));
  return {
    projectKey: 'SECFIX', hasConfluence: true, aiOn: true, score, plan: checkPlan(state), path: shortestPath(state),
    weak: { points: 0, items: [] }, rows, lastAssessment: null, rulesCheckedOn: RULES_CHECKED_ON, seed: 'loaded', seedFailed: null,
    running: { check: null, seed: null },
  };
}

beforeEach(() => {
  Object.assign(h, { allow: true, projectKey: 'SECFIX', conditionalDate: null, board: seededBoard(), boardError: null, boardHangs: false });
  vi.clearAllMocks();
  fakeLlm.reset();
});
afterEach(() => { vi.useRealTimers(); });

describe('the five actions', () => {
  it('[design 8] each action checks BROWSE_PROJECTS for the context account, then answers', async () => {
    const score = await getScoreAction({}, CTX);
    expect(score).toEqual({
      ok: true, answer: 'The working score is 84 of 110. 26 points are lost across 12 gaps. Last saved assessment: none.',
      data: expect.objectContaining({ score: 84 }), ruleDate: RULE_DATE, limits: LIMITS,
    });
    expect(hasPermission).toHaveBeenCalledWith('acct-ctx', 'BROWSE_PROJECTS');
    expect((await checkPlanAction({}, CTX)).answer).toMatch(/^No, these gaps cannot wait on a fix plan yet\./);
    expect((await listGapsAction({ kind: 'gaps' }, CTX)).answer).toMatch(/^12 open gaps, 26 points\./);
    expect((await shortestPathAction({}, CTX)).answer).toMatch(/^You need 4 more points/);
    const w = await whatIfAction({ changes: 'IA.L2-3.5.3=not_met:mfa_remote_privileged' }, CTX);
    expect(w.ok).toBe(true);
    expect(w.answer).toMatch(/^86 of 110 \(\+2\)\./);
    expect(hasPermission).toHaveBeenCalledTimes(5);
  });

  it('[design 8] what-if reads the engine state and the Conditional date, not the board', async () => {
    h.conditionalDate = '2026-12-01';
    await whatIfAction({ changes: 'PE.L2-3.10.3=met' }, CTX);
    expect(loadEngineState).toHaveBeenCalledTimes(1);
    expect(settings.getConditionalDate).toHaveBeenCalledTimes(1);
    expect(buildBoard).not.toHaveBeenCalled();
  });

  it('[design 8] what-if input errors are plain ok-false answers, with no read', async () => {
    const a = await whatIfAction({ changes: '3.5.33=not_met' }, CTX);
    expect(a).toEqual({ ok: false, answer: 'I do not know requirement 3.5.33. Use an ID like IA.L2-3.5.3.', data: null, ruleDate: RULE_DATE, limits: LIMITS });
    expect((await whatIfAction({ changes: 'IA.L2-3.5.3=not_met:encryption_not_fips' }, CTX)).answer).toBe('encryption_not_fips applies only to SC.L2-3.13.11.');
    expect(loadEngineState).not.toHaveBeenCalled();
  });

  it('[ours] list-gaps with an unknown kind answers plainly and reads nothing', async () => {
    const a = await listGapsAction({ kind: 'closed' }, CTX);
    expect(a.ok).toBe(false);
    expect(a.answer).toBe('I do not know the kind "closed". Use gaps, weak or ready.');
    expect(buildBoard).not.toHaveBeenCalled();
  });

  it('[design 8] all five are reads with no AI call: no settings write and no model call', async () => {
    for (const run of [getScoreAction, checkPlanAction, listGapsAction, shortestPathAction]) await run({}, CTX);
    await whatIfAction({ changes: 'IA.L2-3.5.3=met' }, CTX);
    expect(settings.updateSettings).not.toHaveBeenCalled();
    expect(settings.setConditionalDate).not.toHaveBeenCalled();
    expect(settings.setSeedState).not.toHaveBeenCalled();
    expect(fakeLlm.calls).toHaveLength(0);
  });
});

describe('access and identity', () => {
  it('[design 8] an accountId in the inputs is ignored: the Forge context account is checked', async () => {
    await listGapsAction({ accountId: 'acct-attacker', kind: 'gaps' }, CTX);
    expect(hasPermission).toHaveBeenCalledWith('acct-ctx', 'BROWSE_PROJECTS');
    expect(hasPermission).not.toHaveBeenCalledWith('acct-attacker', expect.anything());
  });

  it('[design 8] with no account in the Forge context, inputs cannot supply one', async () => {
    const a = await getScoreAction({ accountId: 'acct-attacker', context: { accountId: 'acct-attacker' } }, {});
    expect(a).toMatchObject({ ok: false, answer: 'You need access to project SECFIX to use Pass Muster.' });
    expect(hasPermission).not.toHaveBeenCalled();
    expect(buildBoard).not.toHaveBeenCalled();
  });

  it('[design 8] without access: the project answer, and no read', async () => {
    h.allow = false;
    const a = await getScoreAction({}, CTX);
    expect(a).toEqual({ ok: false, answer: 'You need access to project SECFIX to use Pass Muster.', data: null, ruleDate: RULE_DATE, limits: LIMITS });
    expect(buildBoard).not.toHaveBeenCalled();
    const w = await whatIfAction({ changes: 'IA.L2-3.5.3=met' }, CTX);
    expect(w.ok).toBe(false);
    expect(loadEngineState).not.toHaveBeenCalled();
  });

  it('[design 5] before a project is set, a denied caller is asked to get setup done', async () => {
    h.allow = false;
    h.projectKey = null;
    expect((await getScoreAction({}, CTX)).answer).toBe('Ask a Jira admin to set up Pass Muster.');
  });
});

describe('nothing recorded on this site', () => {
  it('[ours] every action says no assessment was found instead of scoring an empty store at -203', async () => {
    const board = seededBoard();
    h.board = { ...board, rows: board.rows.map((r) => ({ ...r, status: 'not_assessed' })) };
    vi.mocked(loadEngineState).mockResolvedValueOnce({ ...sampleEngineState('2026-12-01'), statuses: {} });
    const answers = await Promise.all([
      getScoreAction({}, CTX), checkPlanAction({}, CTX), shortestPathAction({}, CTX),
      listGapsAction({ kind: 'gaps' }, CTX), whatIfAction({ changes: 'IA.L2-3.5.3=NOT_MET' }, CTX),
    ]);
    for (const a of answers) {
      expect(a).toEqual({ ok: false, answer: NO_ASSESSMENT, data: null, ruleDate: RULE_DATE, limits: LIMITS });
      expect(a.answer).not.toMatch(/-?\d{2,}/);
    }
    expect(NO_ASSESSMENT).toBe('No assessment found on this site yet. Open Pass Muster in Jira first.');
  });

  it('[ours] one recorded requirement is enough to answer with numbers', async () => {
    const board = seededBoard();
    h.board = { ...board, rows: board.rows.map((r, i) => ({ ...r, status: i === 0 ? 'met' : 'not_assessed' })) };
    expect((await getScoreAction({}, CTX)).ok).toBe(true);
  });
});

describe('failures', () => {
  it('[ours] a read error goes to the console; the agent gets a plain answer', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.boardError = new Error('SQL timeout at shard 3');
    const a = await getScoreAction({}, CTX);
    expect(a).toEqual({ ok: false, answer: COULD_NOT_READ, data: null, ruleDate: RULE_DATE, limits: LIMITS });
    expect(a.answer).not.toContain('SQL');
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });

  it('[design 8] an action that would pass 55 s answers at the time limit instead', async () => {
    vi.useFakeTimers();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    h.boardHangs = true;
    const pending = getScoreAction({}, CTX);
    await vi.advanceTimersByTimeAsync(ACTION_TIME_LIMIT_MS);
    expect(await pending).toMatchObject({ ok: false, answer: TOO_SLOW });
    expect(ACTION_TIME_LIMIT_MS).toBeLessThan(55_000);
    err.mockRestore();
  });
});
