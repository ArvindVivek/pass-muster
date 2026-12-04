// The caller's Board jobs that are still going, so a reload picks the progress bar back up. The
// kit's findActiveJob (C21) returns the newest queued or running job of a type for one owner, and
// skips jobs the reaper would call stale. The owner is always the resolver's context.accountId
// (handlers/resolver.ts runCall), never a value from the payload: whoever picks the owner could
// otherwise find another person's job.
import { findActiveJob } from '../kit';
import { JOB } from '../jobs/register';

export interface RunningJobs { check: string | null; seed: string | null }

export const NOTHING_RUNNING: RunningJobs = { check: null, seed: null };

export async function runningJobs(owner: string): Promise<RunningJobs> {
  const [check, seed] = await Promise.all([findActiveJob(JOB.evidence, owner), findActiveJob(JOB.seed, owner)]);
  return { check: check?.jobId ?? null, seed: seed?.jobId ?? null };
}
