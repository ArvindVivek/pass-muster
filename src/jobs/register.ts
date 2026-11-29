// Seam (main session). Names every kit job Closeout runs. The job bodies land with their
// packages (A5 seed and unseed, A3b evidence, A6 eval) and are registered here with the
// kit's defineJob() after the Dec 5 kit sync.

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

/** Registers every job. Waiting on the kit: until then nothing is registered. */
export function registerJobs(): readonly JobType[] {
  return Object.values(JOB);
}
