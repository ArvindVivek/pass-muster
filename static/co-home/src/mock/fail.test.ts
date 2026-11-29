// The ?fail= switch of the mock backend (src/mock/backend.ts), which the screen captures use for
// the error states. The backend reads the URL once at load, so each case sets the URL first and
// then loads a fresh copy of the module.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as Backend from './backend';

async function backendAt(search: string): Promise<typeof Backend> {
  window.history.replaceState(null, '', `/${search}`);
  vi.resetModules();
  return import('./backend');
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.useRealTimers();
});

/** Calls the transport with its 250 ms delay skipped by fake timers. */
async function callNow(mod: typeof Backend, name: string): Promise<unknown> {
  vi.useFakeTimers();
  const pending = mod.mockTransport(name, {});
  await vi.runAllTimersAsync();
  return pending;
}

describe('[ours] mock ?fail= switch', () => {
  it('[ours] the listed calls answer INTERNAL with a plain sentence, and the others still work', async () => {
    const mod = await backendAt('?fail=getBoard,getPlan');
    const failed = { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong. Try again in a moment.' } };
    expect(await callNow(mod, 'getBoard')).toEqual(failed);
    expect(await callNow(mod, 'getPlan')).toEqual(failed);
    expect(await callNow(mod, 'getSetup')).toMatchObject({ ok: true });
  });

  it('[ours] with no ?fail= nothing fails, and an unknown call is still NOT_FOUND', async () => {
    const mod = await backendAt('');
    expect(await callNow(mod, 'getBoard')).toMatchObject({ ok: true });
    expect(await callNow(mod, 'noSuchCall')).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  });

  it('[ours] ?fail= naming a call that does not exist keeps the NOT_FOUND answer', async () => {
    const mod = await backendAt('?fail=noSuchCall');
    expect(await callNow(mod, 'noSuchCall')).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  });
});
