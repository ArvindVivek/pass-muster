import { describe, expect, it, vi } from 'vitest';
import { EVAL_LIMIT_TEXT, EVAL_RUNS_PER_DAY } from '../../../../src/ai/budget';
import { resetMock } from './backend';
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
    // The cap src/index.ts gives the kit with init({ dailyTokens }) (src/ai/budget.ts, design.md section 12).
    expect(limits.dailyLimit).toBe(220_000);
    expect(limits.usedTokens).toBeLessThanOrEqual(limits.dailyLimit);
    expect(limits.resetsAt).toMatch(/T00:00:00\.000Z$/);
  });

  it('[ours] the eval runs once a day, then says why it cannot run again', async () => {
    resetMock();
    // Only the clock is faked: the mock's 250 ms latency still runs on real timers.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      for (let run = 0; run < EVAL_RUNS_PER_DAY; run += 1) {
        const started = (await invoke('startEval', {})) as { ok: boolean; data: { jobId: string } };
        expect(started.ok, `run ${run + 1}`).toBe(true);
        vi.setSystemTime(Date.now() + 600_000);
        expect(await invoke('kit.getJob', { jobId: started.data.jobId })).toMatchObject({ status: 'done' });
      }
      expect(await invoke('getMath', {})).toMatchObject({ ok: true, data: { canRerun: false } });
      expect(await invoke('startEval', {})).toMatchObject({ ok: false, error: { message: EVAL_LIMIT_TEXT } });
    } finally {
      vi.useRealTimers();
      resetMock();
    }
  });

  it('[ours] app calls still return the ApiResult envelope', async () => {
    expect(await invoke('getSetup', {})).toMatchObject({ ok: true });
  });
});
