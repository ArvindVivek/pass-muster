// Seam (main session). The one way the UI calls the backend: a typed invoke() over the frozen
// ResolverCalls map. The transport is swappable so tests and `--mode mock` never load the
// Forge bridge. Raw errors go to the console; callers only ever see the plain-English envelope.
import { BRAND } from '@brand';
import type { ApiResult, ResolverCalls, ResolverName } from '@contracts';

export type Transport = (name: string, payload: unknown) => Promise<unknown>;

let transport: Transport | null = null;

export function setTransport(next: Transport): void {
  transport = next;
}

async function bridgeTransport(name: string, payload: unknown): Promise<unknown> {
  const { invoke } = await import('@forge/bridge');
  return invoke(name, payload as Record<string, unknown>);
}

/** Shown when the call itself fails (network, timeout, a thrown resolver). */
export const CALL_FAILED = 'Something went wrong. Try again in a moment.';

/**
 * The kit ErrorState title when a tab cannot load. The kit's `appName` default ("<app> hit a
 * problem") is vaguer, so the tabs pass this title instead.
 */
export const LOAD_FAILED = `${BRAND.displayName} could not load this. Try again.`;

/** What the kit's JobProgress hands `onDone` (kit v0.1.0 passes the whole final job; its type is not exported). */
export interface FinishedJob { status: string; message: string }

function isEnvelope(value: unknown): value is ApiResult<unknown> {
  return typeof value === 'object' && value !== null && 'ok' in value && typeof (value as { ok: unknown }).ok === 'boolean';
}

/**
 * A fresh install answers NOT_READY until its tables exist (about 1.5 minutes after install).
 * invoke asks again every SETUP_POLL_MS, so the tab keeps its skeleton and the page shows its
 * "Setting up" line; after SETUP_MAX_TRIES (5 minutes, well past the slowest install seen) it gives
 * up with the normal load failure and its Try again button.
 */
export const SETUP_POLL_MS = 5000;
export const SETUP_MAX_TRIES = 60;

type Listener = (settingUp: boolean) => void;
const listeners = new Set<Listener>();
let waiting = 0;

/** Tells the page when some call is waiting for the site to finish setting up. */
export function onSettingUp(listener: Listener): () => void {
  listeners.add(listener);
  listener(waiting > 0);
  return () => { listeners.delete(listener); };
}

function setWaiting(delta: number): void {
  const before = waiting > 0;
  waiting += delta;
  if (before !== waiting > 0) for (const l of listeners) l(waiting > 0);
}

const pause = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

export async function invoke<N extends ResolverName>(
  name: N,
  payload: ResolverCalls[N]['payload'],
): Promise<ApiResult<ResolverCalls[N]['data']>> {
  let res = await invokeOnce(name, payload);
  if (res.ok || res.error.code !== 'NOT_READY') return res;
  setWaiting(1);
  try {
    for (let tries = 1; tries < SETUP_MAX_TRIES && !res.ok && res.error.code === 'NOT_READY'; tries++) {
      await pause(SETUP_POLL_MS);
      res = await invokeOnce(name, payload);
    }
  } finally {
    setWaiting(-1);
  }
  return !res.ok && res.error.code === 'NOT_READY' ? { ok: false, error: { code: 'INTERNAL', message: CALL_FAILED } } : res;
}

async function invokeOnce<N extends ResolverName>(
  name: N,
  payload: ResolverCalls[N]['payload'],
): Promise<ApiResult<ResolverCalls[N]['data']>> {
  try {
    const send = transport ?? bridgeTransport;
    const res = await send(name, payload);
    if (!isEnvelope(res)) {
      console.error(`[api] ${name} returned an unexpected shape`, res);
      return { ok: false, error: { code: 'INTERNAL', message: CALL_FAILED } };
    }
    return res as ApiResult<ResolverCalls[N]['data']>;
  } catch (err) {
    console.error(`[api] ${name} failed`, err);
    return { ok: false, error: { code: 'INTERNAL', message: CALL_FAILED } };
  }
}
