import { afterEach, describe, expect, it, vi } from 'vitest';
import { CALL_FAILED, invoke, setTransport } from './api';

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

  it('[ours] an answer that is not an envelope is treated as a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    setTransport(async () => 'oops');
    await expect(invoke('getPlan', {})).resolves.toMatchObject({ ok: false });
  });
});
