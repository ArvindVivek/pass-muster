// A failed sample load stays visible after a reload (src/services/seedStatus.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getJob = vi.hoisted(() => vi.fn());
vi.mock('../../src/kit', () => ({ getJob }));
vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());

import { JOB_FAILED_MESSAGE, JOB_NOT_FOUND_MESSAGE } from '../../src/kit/config';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { noteSeedJob, SEED_FAILED, seedFailure } from '../../src/services/seedStatus';
import { getSeedState, setSeedState } from '../../src/store/settings';

beforeEach(() => {
  fakeKvs.reset();
  getJob.mockReset();
});

const failed = (message: string) => ({ status: 'failed', step: 0, total: 5, message });

describe('the last sample load', () => {
  it('[ours] a failed load is read back on the next view, with the plain message', async () => {
    await noteSeedJob('job-1');
    getJob.mockResolvedValue(failed(JOB_FAILED_MESSAGE));
    expect(await seedFailure(await getSeedState())).toBe(SEED_FAILED);
    expect(getJob).toHaveBeenCalledWith('job-1');
  });

  it('[ours] a message the seed wrote for people is shown as it is', async () => {
    await noteSeedJob('job-1');
    getJob.mockResolvedValue(failed('A Jira project with the key SECFIX is left from an earlier install.'));
    expect(await seedFailure(await getSeedState())).toBe('A Jira project with the key SECFIX is left from an earlier install.');
  });

  it('[ours] a running or finished load, or a job the kit no longer has, is no failure', async () => {
    await noteSeedJob('job-1');
    getJob.mockResolvedValueOnce({ status: 'running', step: 1, total: 5, message: '' });
    expect(await seedFailure(await getSeedState())).toBeNull();
    getJob.mockResolvedValueOnce(failed(JOB_NOT_FOUND_MESSAGE));
    expect(await seedFailure(await getSeedState())).toBeNull();
  });

  it('[ours] a loaded sample keeps its own job id and shows no failure', async () => {
    await setSeedState({ state: 'loaded', loadedAt: '2026-12-04T10:00:00.000Z', jobId: 'job-ok', loadedBy: 'acc-1' });
    await noteSeedJob('job-2');
    expect((await getSeedState()).jobId).toBe('job-ok');
    expect(await seedFailure(await getSeedState())).toBeNull();
    expect(getJob).not.toHaveBeenCalled();
  });
});
