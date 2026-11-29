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

export async function invoke<N extends ResolverName>(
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
