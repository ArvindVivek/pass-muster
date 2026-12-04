// Pass Muster's personal data adapter for the kit's weekly report (kit contract C20, v0.3.0).
// collect lists every account id the app stores: the four co_ account columns and the seed's
// loadedBy. erase blanks them and keeps the rows, so scores, plans and saved assessments survive.
// The kit adds and blanks kit_job owners itself. Logs never carry an account id.
import { blankAccounts, listStoredAccounts } from '../store/repo';
import { getSeedState, setSeedState } from '../store/settings';

// Copied from the frozen C20 contract until kit v0.3.0 is vendored; then import both from '../kit'.
export interface AccountRef {
  accountId: string;
  /** RFC 3339: the app's last write for that account. */
  updatedAt: string;
}

export interface PrivacyAdapter {
  collect(): Promise<AccountRef[]>;
  erase(accountIds: string[]): Promise<void>;
}

/** Each account id once, with its latest write time across the tables and the seed record. */
export async function collect(): Promise<AccountRef[]> {
  const refs: AccountRef[] = await listStoredAccounts();
  const seed = await getSeedState();
  if (seed.loadedBy && seed.loadedBy.trim() !== '') refs.push({ accountId: seed.loadedBy, updatedAt: seed.loadedAt ?? '' });
  const latest = new Map<string, AccountRef>();
  for (const ref of refs) {
    const prev = latest.get(ref.accountId);
    if (!prev || later(ref.updatedAt, prev.updatedAt)) latest.set(ref.accountId, ref);
  }
  return [...latest.values()];
}

/** Blank these accounts everywhere the app stores them. Safe to run twice. */
export async function erase(accountIds: string[]): Promise<void> {
  if (accountIds.length === 0) return;
  await blankAccounts(accountIds);
  const seed = await getSeedState();
  if (seed.loadedBy && accountIds.includes(seed.loadedBy)) await setSeedState({ ...seed, loadedBy: null });
}

/** True when a is a readable time after b, or b is unreadable. An unreadable a never wins. */
function later(a: string, b: string): boolean {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (Number.isNaN(ta)) return false;
  return Number.isNaN(tb) || ta > tb;
}

export const privacyAdapter: PrivacyAdapter = { collect, erase };
