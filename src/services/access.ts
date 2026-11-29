// FROZEN SIGNATURES (main session, Nov 28). A2 owns this file and replaces the bodies; A4 imports
// these names. Do not change a signature without telling the main session.
//
// Permissions (docs/design.md section 5): Jira's own answer for the caller, from mypermissions
// asUser(), on the configured project. Identity is always context.accountId.
import { getAppContext } from '@forge/api';
import type { CALL_PERMISSION, ErrorCode } from '../contracts';
import { getSettings } from '../store/settings';
import { myPermissions } from './jira';

export type Permission = (typeof CALL_PERMISSION)[keyof typeof CALL_PERMISSION];

/** Shown when no project is set yet and the caller is not a Jira admin (design.md section 5). */
export const NEEDS_SETUP_MESSAGE = 'Ask a Jira admin to set up Pass Muster.';

/** A failure whose message is plain English and safe to show (the resolver passes it through). */
export class CallError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message);
    this.name = 'CallError';
  }
}

type Granted = Record<Exclude<Permission, 'ANY'>, boolean>;

// Why 60 s (design 5): one Board visit makes several calls, so they share one mypermissions
// answer, while a permission change in Jira still reaches Pass Muster within a minute.
export const PERMISSION_CACHE_MS = 60_000;
// Why 500: an upper bound on remembered answers, far above the people who use one site in a
// minute, so the cache can never grow without limit in a long-lived runtime.
const CACHE_MAX = 500;

const cache = new Map<string, { at: number; granted: Granted }>();

/** For tests: forget every cached answer. */
export function clearPermissionCache(): void {
  cache.clear();
}

// Module state can be shared between tenants in the Forge runtime, so the key names the install.
// Read per call, the same way as the kit's own getInstallId (src/kit/internal/install.ts), which
// the kit does not export. Null when the install cannot be named: there is no shared fallback
// key, because one would let a cached yes from one site answer for another.
function installId(): string | null {
  try {
    const id = getAppContext().installationAri.installationId;
    return typeof id === 'string' && id !== '' ? id : null;
  } catch {
    return null;
  }
}

/**
 * Jira's answer for the caller. The cache key holds everything the answer depends on: the
 * install, the account and the project (the permission list asked for is fixed). Without an
 * install id the cache is neither read nor written, and Jira is asked directly.
 */
async function granted(accountId: string, projectKey: string | null): Promise<Granted> {
  const install = installId();
  if (install === null) {
    console.error('[access] no install id; asking Jira without the cache');
    return myPermissions(projectKey);
  }
  const key = `${install}|${accountId}|${projectKey ?? ''}`;
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < PERMISSION_CACHE_MS) return hit.granted;
  const answer = await myPermissions(projectKey);   // a failure is never cached
  if (cache.size >= CACHE_MAX) {
    for (const [k, v] of cache) if (now - v.at >= PERMISSION_CACHE_MS) cache.delete(k);
    if (cache.size >= CACHE_MAX) cache.clear();
  }
  cache.set(key, { at: now, granted: answer });
  return answer;
}

/**
 * True when `accountId` holds `need` on the configured project (or, before a project is set,
 * only when the caller is a Jira admin). 'ANY' is always true. Cached 60 s per account.
 * Jira's answers are taken as they are: ADMINISTER does not imply the project permissions.
 * When Jira cannot answer, the answer is no (logged), so a failure never opens a door.
 */
export async function hasPermission(accountId: string, need: Permission): Promise<boolean> {
  if (need === 'ANY') return true;
  if (!accountId) return false;
  try {
    const { projectKey } = await getSettings();
    const g = await granted(accountId, projectKey);
    return projectKey ? g[need] : g.ADMINISTER;
  } catch (e) {
    console.error('[access] permission check failed', e);
    return false;
  }
}

// The resolver calls that change Setup, which get the Setup wording (design.md "States").
const SETUP_CALLS = new Set(['saveSettings', 'seedSample', 'removeSample']);

/** The plain sentence for a refused call (design.md "States"). */
export function deniedMessage(call: string, need: Permission, projectKey: string | null): string {
  if (!projectKey) return NEEDS_SETUP_MESSAGE;
  if (need === 'ADMINISTER') return SETUP_CALLS.has(call) ? 'Only a Jira admin can change Setup.' : 'Only a Jira admin can do this.';
  if (need === 'EDIT_ISSUES') return `You need permission to edit work items in project ${projectKey} to change this.`;
  return `You need access to project ${projectKey} to see this.`;
}
