// The three Pass Muster KVS keys (design.md section 4). Reads fill in defaults, so callers never see
// a missing key; writes merge, so one Setup field never wipes another.
import { kvs } from '@forge/kvs';

export interface Settings {
  projectKey: string | null;
  aiOn: boolean;
  confluenceSpaceKey: string | null;
  /** null until Setup has probed the site for Confluence. */
  hasConfluence: boolean | null;
}

export interface SeedState {
  state: 'none' | 'loaded';
  loadedAt: string | null;
  jobId: string | null;
  /**
   * The account that pressed Load. Jira assigns the sample work items to it, because the sample
   * company's people have no accounts. Absent when no sample is loaded.
   */
  loadedBy?: string | null;
}

export const SETTINGS_KEY = 'co:settings';
export const CONDITIONAL_DATE_KEY = 'co:conditionalDate';
export const SEED_KEY = 'co:seed';

// AI is on by default: the evidence check is a core feature, and the kit's daily cap bounds cost.
export const DEFAULT_SETTINGS: Settings = { projectKey: null, aiOn: true, confluenceSpaceKey: null, hasConfluence: null };
export const DEFAULT_SEED: SeedState = { state: 'none', loadedAt: null, jobId: null };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function getSettings(): Promise<Settings> {
  const stored = await kvs.get<Partial<Settings>>(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await kvs.set(SETTINGS_KEY, next);
  return next;
}

/** The Conditional status date ('YYYY-MM-DD'), or null when none is recorded. */
export async function getConditionalDate(): Promise<string | null> {
  const v = await kvs.get<string>(CONDITIONAL_DATE_KEY);
  return typeof v === 'string' && DATE.test(v) ? v : null;
}

/** Record or clear the Conditional status date. A malformed date is refused, not stored. */
export async function setConditionalDate(date: string | null): Promise<void> {
  if (date === null) {
    await kvs.delete(CONDITIONAL_DATE_KEY);
    return;
  }
  if (!DATE.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    throw new Error(`conditional date must be YYYY-MM-DD, got ${date}`);
  }
  await kvs.set(CONDITIONAL_DATE_KEY, date);
}

export async function getSeedState(): Promise<SeedState> {
  const stored = await kvs.get<Partial<SeedState>>(SEED_KEY);
  return { ...DEFAULT_SEED, ...(stored ?? {}) };
}

export async function setSeedState(state: SeedState): Promise<void> {
  await kvs.set(SEED_KEY, state);
}
