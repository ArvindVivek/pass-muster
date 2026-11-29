import { describe, expect, it, vi } from 'vitest';
import type { PlanView } from '@contracts';
import { compareReqIds } from '@engine/table';
import { EVAL_LIMIT_TEXT, EVAL_RUNS_PER_DAY } from '../../../../src/ai/budget';
import { SAMPLE_GAPS, SAMPLE_PEOPLE } from '../../../../src/seed/sampleCompany';
import { CSV_HEADER } from '../../../../src/services/csv';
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

  it('[ours] the sample plan says what the real seed writes: each gap in its own words, four owners, real order', async () => {
    resetMock();
    const plan = (await invoke('getPlan', {})) as { ok: boolean; data: PlanView };
    expect(plan.ok).toBe(true);
    const items = plan.data.items;
    expect(items).toHaveLength(SAMPLE_GAPS.length);
    for (const g of SAMPLE_GAPS) {
      expect(items.find((i) => i.reqId === g.reqId), g.reqId).toMatchObject({
        weakness: g.weakness, milestone: g.milestone, owner: SAMPLE_PEOPLE[g.owner].name,
      });
    }
    expect(new Set(items.map((i) => i.owner)).size).toBe(4);
    expect(items.map((i) => i.reqId)).toEqual([...items.map((i) => i.reqId)].sort(compareReqIds));
  });

  it('[ours] the sample plan downloads through the real CSV writer, which quotes the commas in a gap', async () => {
    resetMock();
    const out = (await invoke('exportCsv', {})) as { ok: boolean; data: { filename: string; csv: string } };
    const lines = out.data.csv.split('\r\n');
    expect(lines[0]).toBe(CSV_HEADER.join(','));
    expect(lines).toHaveLength(SAMPLE_GAPS.length + 2);
    const fips = SAMPLE_GAPS.find((g) => g.reqId === 'SC.L2-3.13.11')!;
    expect(out.data.csv).toContain(`SC.L2-3.13.11,"${fips.weakness}",Priya Raman,`);
    expect(out.data.filename).toMatch(/^pass-muster-plan-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it('[ours] app calls still return the ApiResult envelope', async () => {
    expect(await invoke('getSetup', {})).toMatchObject({ ok: true });
  });
});
