// Seam (main session). Names every kit job Closeout runs and registers its steps with the kit's
// defineJob(). src/index.ts calls registerJobs() once at module load, because the kit's job
// consumer looks job types up in a registry that is filled at load (design.md section 2).
import { evalJobSteps } from '../eval/evalJob';
import { defineJob } from '../kit';
import { seedJobSteps, unseedJobSteps } from '../seed/seedJob';
import { NOT_YET_FETCHERS } from '../services/evidenceText';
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
  seed: (): string => 'seed:closeout-sample',
  unseed: (nowIso: string): string => `unseed:${nowIso.slice(0, 13).replace('T', '-')}`,
  evidence: (pairHashDigest: string): string => `evidence:${pairHashDigest}`,
  eval: (todayIso: string): string => `eval:co-evidence-40:${todayIso.slice(0, 10)}`,
};

/**
 * Registers every job with the kit. The evidence job reads page and work item text through
 * NOT_YET_FETCHERS until A2 builds the Jira and Confluence readers; swap them in here.
 */
export function registerJobs(): readonly JobType[] {
  defineJob(JOB.seed, seedJobSteps);
  defineJob(JOB.unseed, unseedJobSteps);
  defineJob(JOB.evidence, evidenceJobSteps(NOT_YET_FETCHERS));
  defineJob(JOB.eval, evalJobSteps);
  return Object.values(JOB);
}
