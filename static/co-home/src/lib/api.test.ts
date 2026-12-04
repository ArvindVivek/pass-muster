import { afterEach, describe, expect, it, vi } from 'vitest';
import { CALL_FAILED, invoke, onSettingUp, setTransport, SETUP_MAX_TRIES, SETUP_POLL_MS } from './api';

describe('api.invoke', () => {
  afterEach(() => vi.restoreAllMocks());

  it('[ours] passes the name and payload to the transport and returns the envelope', async () => {
    const send = vi.fn(async () => ({ ok: true, data: { jobId: 'j1' } }));
    setTransport(send);
    await expect(invoke('startEvidenceCheck', { reqId: 'AC.L2-3.1.1' })).resolves.toEqual({ ok: true, data: { jobId: 'j1' } });
    expect(send).toHaveBeenCalledWith('startEvidenceCheck', { reqId: 'AC.L2-3.1.1' });
  });

  it('[ours] a thrown call becomes a plain message, and the detail goes to the console', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    setTransport(async () => { throw new Error('socket hang up'); });
    const res = await invoke('getBoard', {});
    expect(res).toEqual({ ok: false, error: { code: 'INTERNAL', message: CALL_FAILED } });
    expect(JSON.stringify(res)).not.toContain('socket');
    expect(log).toHaveBeenCalled();
  });

  it('[ours] a site still setting up is asked again until it answers, and the page is told meanwhile', async () => {
    vi.useFakeTimers();
    try {
      let n = 0;
      setTransport(async () => (++n < 3 ? { ok: false, error: { code: 'NOT_READY', message: 'setting up' } } : { ok: true, data: { jobId: 'j1' } }));
      const seen: boolean[] = [];
      const stop = onSettingUp((on) => seen.push(on));
      const res = invoke('getBoard', {});
      await vi.advanceTimersByTimeAsync(SETUP_POLL_MS * 2);
      await expect(res).resolves.toEqual({ ok: true, data: { jobId: 'j1' } });
      expect(n).toBe(3);
      expect(seen).toEqual([false, true, false]);
      stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it('[ours] a site that never finishes setting up ends in the normal plain failure', async () => {
    vi.useFakeTimers();
    try {
      setTransport(async () => ({ ok: false, error: { code: 'NOT_READY', message: 'setting up' } }));
      const res = invoke('getBoard', {});
      await vi.advanceTimersByTimeAsync(SETUP_POLL_MS * SETUP_MAX_TRIES);
      await expect(res).resolves.toEqual({ ok: false, error: { code: 'INTERNAL', message: CALL_FAILED } });
    } finally {
      vi.useRealTimers();
    }
  });

  it('[ours] an answer that is not an envelope is treated as a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setTransport(async () => 'oops');
    await expect(invoke('getPlan', {})).resolves.toMatchObject({ ok: false });
  });
});
