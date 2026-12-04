// Whether the last sample load failed, so a reload still shows why and offers Try again. Pressing
// Load records the job id in the seed state (before it finishes); a failed job with that id is the
// failure. The job's own message is shown when the seed step wrote one for people (KitUserError);
// the kit's generic text is swapped for a plain one.
import { getJob } from '../kit';
import { JOB_FAILED_MESSAGE, JOB_NOT_FOUND_MESSAGE } from '../kit/config';
import { SEED_FAILED } from '../seed/sampleCompany';
import { getSeedState, setSeedState, type SeedState } from '../store/settings';

export { SEED_FAILED };

/** Records the job that is loading the sample, unless a sample is already loaded. */
export async function noteSeedJob(jobId: string): Promise<void> {
  const seed = await getSeedState();
  if (seed.state !== 'loaded') await setSeedState({ ...seed, jobId });
}

/** The plain failure of the last load, or null when it did not fail (or is still running). */
export async function seedFailure(seed: SeedState): Promise<string | null> {
  if (seed.state === 'loaded' || !seed.jobId) return null;
  try {
    const job = await getJob(seed.jobId);
    // A job the kit no longer has reads as failed with its not-found text: that is no failure to show.
    if (job.status !== 'failed' || job.message === JOB_NOT_FOUND_MESSAGE) return null;
    return job.message && job.message !== JOB_FAILED_MESSAGE ? job.message : SEED_FAILED;
  } catch (e) {
    console.error('[seed] could not read the last sample job', e);
    return null;
  }
}
