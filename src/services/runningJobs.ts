// The Board's jobs that are still going, so a reload picks the progress bar back up. Starting an
// evidence check records its job id under CHECK_JOB_KEY; a sample load already records its id in
// the seed state (seedStatus.ts). Only job ids are kept, never an account id: kit.getJob decides
// what each viewer sees (the full job for people who could have started it, progress for others).
import { kvs } from '@forge/kvs';
import { getJob } from '../kit';
import { getSeedState } from '../store/settings';

export const CHECK_JOB_KEY = 'co:checkJob';

export interface RunningJobs { check: string | null; seed: string | null }

/** Records the evidence check that was just started (or handed back by its idem key). */
export async function noteCheckJob(jobId: string): Promise<void> {
  await kvs.set(CHECK_JOB_KEY, jobId);
}

/** The id when that job is queued or running; null when it finished, is unknown or cannot be read. */
export async function stillRunning(jobId: string | null | undefined): Promise<string | null> {
  if (typeof jobId !== 'string' || jobId === '') return null;
  try {
    const job = await getJob(jobId);
    return job.status === 'queued' || job.status === 'running' ? jobId : null;
  } catch (e) {
    console.error('[jobs] could not read a running job', e);
    return null;
  }
}

export async function runningJobs(): Promise<RunningJobs> {
  const [checkId, seed] = await Promise.all([kvs.get<string>(CHECK_JOB_KEY), getSeedState()]);
  const [check, seedJob] = await Promise.all([
    stillRunning(checkId),
    stillRunning(seed.state === 'loaded' ? null : seed.jobId),
  ]);
  return { check, seed: seedJob };
}
