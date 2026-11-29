import { describe, expect, it } from 'vitest';
import { invoke } from './bridge';

describe('[ours] mock bridge', () => {
  it('[ours] kit.getJob on an unknown id gives the kit not-found status, with no envelope', async () => {
    expect(await invoke('kit.getJob', { jobId: 'nope' })).toEqual({ status: 'failed', step: 0, total: 0, message: 'This job was not found.' });
  });

  it('[ours] kit.getJob follows a job the app started', async () => {
    const started = (await invoke('startEvidenceCheck', {})) as { ok: boolean; data: { jobId: string } };
    expect(started.ok).toBe(true);
    const status = (await invoke('kit.getJob', { jobId: started.data.jobId })) as Record<string, unknown>;
    expect(status).toMatchObject({ status: 'running', total: 96 });
    expect(status).not.toHaveProperty('ok');
  });

  it('[ours] kit.limits gives LimitsInfo with a reset at the next UTC midnight', async () => {
    const limits = (await invoke('kit.limits')) as { aiOn: boolean; usedTokens: number; dailyLimit: number; resetsAt: string };
    expect(limits.aiOn).toBe(true);
    expect(limits.dailyLimit).toBe(150_000);
    expect(limits.usedTokens).toBeLessThanOrEqual(limits.dailyLimit);
    expect(limits.resetsAt).toMatch(/T00:00:00\.000Z$/);
  });

  it('[ours] app calls still return the ApiResult envelope', async () => {
    expect(await invoke('getSetup', {})).toMatchObject({ ok: true });
  });
});
