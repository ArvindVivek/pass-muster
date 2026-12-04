import { beforeEach, describe, expect, it, vi } from 'vitest';

const findActiveJob = vi.hoisted(() => vi.fn());
vi.mock('../../src/kit', async (importOriginal) => ({ ...(await importOriginal<object>()), findActiveJob }));

import { JOB } from '../../src/jobs/register';
import { runningJobs } from '../../src/services/runningJobs';

beforeEach(() => {
  findActiveJob.mockReset();
});

describe('running jobs (reload picks the progress bar back up)', () => {
  it('[ours] asks the kit for the owner\'s running evidence check and sample load', async () => {
    findActiveJob.mockImplementation(async (type: string) => ({ jobId: `${type}-1` }));
    expect(await runningJobs('acct-owner')).toEqual({ check: `${JOB.evidence}-1`, seed: `${JOB.seed}-1` });
    expect(findActiveJob).toHaveBeenCalledWith(JOB.evidence, 'acct-owner');
    expect(findActiveJob).toHaveBeenCalledWith(JOB.seed, 'acct-owner');
    expect(findActiveJob).toHaveBeenCalledTimes(2);
  });

  it('[ours] nothing running gives nulls', async () => {
    findActiveJob.mockResolvedValue(null);
    expect(await runningJobs('acct-owner')).toEqual({ check: null, seed: null });
  });
});
