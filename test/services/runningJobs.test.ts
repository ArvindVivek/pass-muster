import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
const getJob = vi.hoisted(() => vi.fn());
vi.mock('../../src/kit', async (importOriginal) => ({ ...(await importOriginal<object>()), getJob }));

import { fakeKvs } from '../../src/kit/testing/kvs';
import type { JobStatus } from '../../src/kit/types';
import { CHECK_JOB_KEY, noteCheckJob, runningJobs, stillRunning } from '../../src/services/runningJobs';
import { setSeedState } from '../../src/store/settings';

const job = (status: JobStatus['status']): JobStatus => ({ status, step: 2, total: 13, message: '' });

beforeEach(() => {
  fakeKvs.reset();
  getJob.mockReset();
});

describe('running jobs (reload picks the progress bar back up)', () => {
  it('[ours] a queued or running job is still running; done, failed and unknown ones are not', async () => {
    for (const [status, want] of [['queued', 'j1'], ['running', 'j1'], ['done', null], ['failed', null]] as const) {
      getJob.mockResolvedValueOnce(job(status));
      expect(await stillRunning('j1')).toBe(want);
    }
    expect(await stillRunning(null)).toBeNull();
    expect(await stillRunning('')).toBeNull();
    expect(getJob).toHaveBeenCalledTimes(4);
  });

  it('[ours] a job that cannot be read counts as not running, and the error goes to the console', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getJob.mockRejectedValueOnce(new Error('sql down'));
    expect(await stillRunning('j1')).toBeNull();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it('[ours] reports the noted check and the loading sample while they run', async () => {
    await noteCheckJob('check-1');
    await setSeedState({ state: 'none', loadedAt: null, jobId: 'seed-1' });
    getJob.mockResolvedValue(job('running'));
    expect(await runningJobs()).toEqual({ check: 'check-1', seed: 'seed-1' });
    expect(fakeKvs.peek(CHECK_JOB_KEY)?.value).toBe('check-1');
  });

  it('[ours] a loaded sample has no running load, and nothing noted means nothing running', async () => {
    await setSeedState({ state: 'loaded', loadedAt: '2026-12-04T00:00:00.000Z', jobId: 'seed-1', loadedBy: null });
    getJob.mockResolvedValue(job('running'));
    expect(await runningJobs()).toEqual({ check: null, seed: null });
    expect(getJob).not.toHaveBeenCalled();
  });

  it('[ours] a finished check is not reported', async () => {
    await noteCheckJob('check-1');
    getJob.mockResolvedValue(job('done'));
    expect((await runningJobs()).check).toBeNull();
  });
});
