// The steps of the co.eval kit job (docs/design.md section 10, jobs table): load the frozen set and
// check the daily allowance, run it, report. The main session registers these with
// defineJob('co.eval', ...) in src/jobs/register.ts.
import { canRerun, KitUserError, lastEval } from '../kit';
import type { EvalResult, JobStep } from '../kit/types';
import { EVAL_SET_ID, evalItems, runEvidenceEval } from './runEvidenceEval';

export interface EvalJobState {
  /** When step 1 ran. A stored result at or after this time is this job's own, from before a retry. */
  startedAt: string;
  n: number;
  result?: EvalResult;
}

export const evalJobSteps: JobStep<Record<string, never>, EvalJobState>[] = [
  {
    name: 'Loading the 40 test pairs',
    async run(ctx) {
      // On a retry of a later step this state is already stored; only the first try gets here.
      if (ctx.state) return ctx.state;
      if (!(await canRerun(EVAL_SET_ID))) {
        // One run per site per day keeps the model cost bounded (kit evals, contract C12).
        // A KitUserError keeps its words on the failed job; any other error shows the kit's generic text.
        throw new KitUserError('The check ran today already. Try again tomorrow.');
      }
      return { startedAt: new Date().toISOString(), n: evalItems().length };
    },
  },
  {
    name: 'Checking the 40 pairs',
    async run(ctx) {
      const state = ctx.state as EvalJobState;
      if (state.result) return state;
      // A crash after the run was stored but before this step's state was saved must not run it twice.
      const stored = await lastEval(EVAL_SET_ID);
      if (stored && stored.ranAt >= state.startedAt) return { ...state, result: stored };
      await ctx.progress('Checking the 40 pairs against their requirements');
      return { ...state, result: await runEvidenceEval() };
    },
  },
  {
    name: 'Writing the results',
    async run(ctx) {
      const state = ctx.state as EvalJobState;
      const m = state.result?.metrics ?? {};
      const right = Math.round((m['pass_muster.accuracy'] ?? 0) * state.n);
      await ctx.progress(`Done: ${right} of ${state.n} pairs matched the label`);
      return state;
    },
  },
];
