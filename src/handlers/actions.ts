// The five Rovo and MCP actions (docs/design.md section 8): get-score, check-plan, list-gaps,
// shortest-path and what-if. All are reads: no writes and no AI call. Each checks access first,
// then reads the store once and lets the engine and the answer templates do the rest.
import { runInRovoAction } from '../kit';
import { BRAND } from '../brand';
import { whatIf } from '../engine';
import { hasPermission, NEEDS_SETUP_MESSAGE } from '../services/access';
import { buildBoard } from '../services/board';
import { loadEngineState } from '../store/state';
import { getConditionalDate, getSettings } from '../store/settings';
import { accountIdOf, parseKind, parseWhatIfChanges } from '../actions/parse';
import {
  COULD_NOT_READ, NO_ASSESSMENT, TOO_SLOW, accessAnswer, failure, formatGaps, formatPath, formatPlan,
  formatScore, formatWhatIf,
} from '../actions/format';
import type { ActionAnswer, ActionKey, BoardView } from '../contracts';

/**
 * Rovo stops waiting for an action at 55 s. Answer 5 s before that, so the agent always gets a
 * plain answer instead of a timeout. A normal action is one SQL read plus the engine, under 2 s.
 */
export const ACTION_TIME_LIMIT_MS = 50_000;

type Answer = ActionAnswer<unknown>;

function input(payload: unknown, key: string): unknown {
  return payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>)[key] : undefined;
}

async function denied(): Promise<Answer> {
  let projectKey: string | null = null;
  try {
    projectKey = (await getSettings()).projectKey;
  } catch (err) {
    console.error(`[${BRAND.slug}] action: settings read failed`, err);
  }
  return failure(accessAnswer(projectKey, NEEDS_SETUP_MESSAGE));
}

/**
 * Answers from the board, or says nothing is recorded yet. Why: an installation with an empty
 * store (nobody opened the app, or an outside tool reached a storage the Jira page never wrote)
 * scores every requirement Not met, -203, which reads like a real result. Never send that.
 */
async function withBoard(format: (board: BoardView) => Answer): Promise<Answer> {
  const board = await buildBoard();
  return board.rows.every((r) => r.status === 'not_assessed') ? failure(NO_ASSESSMENT) : format(board);
}

async function answerFor(key: ActionKey, payload: unknown, context: unknown): Promise<Answer> {
  // Identity from the Forge context only; an accountId in the inputs is never read.
  const accountId = accountIdOf(context);
  if (!accountId || !(await hasPermission(accountId, 'BROWSE_PROJECTS'))) return denied();

  switch (key) {
    case 'get-score': return withBoard(formatScore);
    case 'check-plan': return withBoard(formatPlan);
    case 'shortest-path': return withBoard(formatPath);
    case 'list-gaps': {
      const kind = parseKind(input(payload, 'kind'));
      if (!kind.ok) return failure(kind.answer);
      return withBoard((board) => formatGaps(board, kind.value));
    }
    case 'what-if': {
      const changes = parseWhatIfChanges(input(payload, 'changes'));
      if (!changes.ok) return failure(changes.answer);
      const [state, conditionalDate] = await Promise.all([loadEngineState(), getConditionalDate()]);
      if (Object.keys(state.statuses).length === 0) return failure(NO_ASSESSMENT);
      const result = whatIf(state, changes.value, conditionalDate ? { conditionalDate } : {});
      return formatWhatIf(result, changes.value);
    }
  }
}

/** Runs one action inside the kit's Rovo context, with the time limit and a themed fallback. */
export async function runAction(key: ActionKey, payload: unknown, context: unknown): Promise<Answer> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Answer>((resolve) => {
    timer = setTimeout(() => {
      console.error(`[${BRAND.slug}] action ${key} passed ${ACTION_TIME_LIMIT_MS} ms`);
      resolve(failure(TOO_SLOW));
    }, ACTION_TIME_LIMIT_MS);
  });
  const work = runInRovoAction(() => answerFor(key, payload, context)).catch((err: unknown) => {
    console.error(`[${BRAND.slug}] action ${key} failed`, err);
    return failure(COULD_NOT_READ);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

// One handler per action: the manifest gives each action its own function key, so no handler has
// to work out which action ran from the invocation.
export const getScoreAction = (payload: unknown, context: unknown): Promise<Answer> => runAction('get-score', payload, context);
export const checkPlanAction = (payload: unknown, context: unknown): Promise<Answer> => runAction('check-plan', payload, context);
export const listGapsAction = (payload: unknown, context: unknown): Promise<Answer> => runAction('list-gaps', payload, context);
export const shortestPathAction = (payload: unknown, context: unknown): Promise<Answer> => runAction('shortest-path', payload, context);
export const whatIfAction = (payload: unknown, context: unknown): Promise<Answer> => runAction('what-if', payload, context);
