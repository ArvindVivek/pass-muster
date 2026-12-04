// Seam (main session). Names every kit job Pass Muster runs and registers its steps with the kit's
// defineJob(). src/index.ts calls registerJobs() once at module load, because the kit's job
// consumer looks job types up in a registry that is filled at load (design.md section 2).
import { evalJobSteps } from '../eval/evalJob';
import { defineJob } from '../kit';
import { seedJobSteps, unseedJobSteps } from '../seed/seedJob';
import { evidenceFetchers } from '../services/evidenceText';
import { evidenceJobSteps } from './evidenceJob';

export const JOB = {
  seed: 'co.seed',
  unseed: 'co.unseed',
  evidence: 'co.evidence',
  eval: 'co.eval',
} as const;

export type JobType = (typeof JOB)[keyof typeof JOB];

/** Idempotency keys from design.md section 2, "Events and jobs". */
export const idemKey = {
  /**
   * One fixed key each. Since kit v0.2.0, enqueue reuses a job only while it is queued or running
   * and starts a new one once it is done or failed, so a double click folds into one job and a
   * later Load or Remove always runs.
   */
  seed: (): string => 'seed',
  unseed: (): string => 'unseed',
  evidence: (pairHashDigest: string): string => `evidence:${pairHashDigest}`,
  /**
   * One key per eval run. The kit allows one run a day (EVAL_RUNS_PER_DAY in src/ai/budget.ts),
   * but an owner can raise that with init({ evalRerunsPerDay }), and then a single key per day
   * would hand the second press the first run's finished job. After a run today, the key names
   * that run's time, so a double click on one run still gives one job.
   */
  eval: (todayIso: string, lastRanAt: string | null): string => {
    const day = todayIso.slice(0, 10);
    const ranToday = lastRanAt !== null && lastRanAt.slice(0, 10) === day;
    return ranToday ? `eval:co-evidence-40:${day}:after-${lastRanAt}` : `eval:co-evidence-40:${day}`;
  },
};

/**
 * Registers every job with the kit. The evidence job runs as the app, because a person started
 * it and the queue consumer has no user to act as (design.md section 6).
 */
export function registerJobs(): readonly JobType[] {
  defineJob(JOB.seed, seedJobSteps);
  defineJob(JOB.unseed, unseedJobSteps);
  defineJob(JOB.evidence, evidenceJobSteps(evidenceFetchers('app')));
  defineJob(JOB.eval, evalJobSteps);
  return Object.values(JOB);
}
