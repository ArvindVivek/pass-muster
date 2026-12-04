// The fictional sample company (docs/design.md section 9). Pure data and a pure state builder:
// the seed job (A5, after the kit sync) writes these rows; the engine tests and the UI mock
// read them directly, so all three always agree on 84.
import { addDays } from '../engine/dates';
import { requirements } from '../engine/table';
import type { EngineState, Partial, PlanItemState, ReqId, ReqState, Status } from '../engine/types';

export const SEED_TAG = 'pass-muster-sample';
/** Shown on the Board and in Setup after a sample load fails for a reason with no plain message of its own. */
export const SEED_FAILED = 'The sample company did not finish loading. Try again.';
/**
 * The seed job's first step. The Board shows it while the job has reported nothing yet (queued, or
 * running its first step), so the bar says what is happening instead of a bare "Starting…".
 */
export const SEED_FIRST_STEP = 'Creating the Jira project';
/**
 * The remove job's first step. Setup shows it while that job waits, so the line never changes on
 * start. "Evidence", not "pages": on a Jira-only site the sample evidence is work items.
 */
export const UNSEED_FIRST_STEP = 'Removing the sample project and evidence';
/**
 * What the remove job says as each of its three steps starts (src/seed/seedJob.ts). Removal can
 * take over 100 s (live, Dec 4), so Setup must never show a blank line. The mock reads it too.
 */
export const UNSEED_TEXT = [
  `${UNSEED_FIRST_STEP}…`,
  'Removing the sample rows…',
  'Clearing the settings…',
] as const;
export const SAMPLE_PROJECT = { key: 'SECFIX', name: 'Security fix plan' } as const;
export const SAMPLE_SPACE = { key: 'SECEV', name: 'Security evidence' } as const;

/** The people who own the fix work: the same cast the evidence pages name (src/seed/evidenceTexts.ts). */
export const SAMPLE_PEOPLE = {
  priya: { name: 'Priya Raman', role: 'IT manager' },
  dana: { name: 'Dana Whitfield', role: 'IT administrator' },
  marcus: { name: 'Marcus Webb', role: 'shop lead' },
  elena: { name: 'Elena Ortiz', role: 'office manager' },
} as const;
export type SamplePerson = keyof typeof SAMPLE_PEOPLE;

export interface SampleGap {
  jiraKey: string; reqId: ReqId; partial: Partial; dueInDays: number;
  /** Who at the sample company owns the fix. */
  owner: SamplePerson;
  /** What is missing today, in one or two plain sentences. It agrees with the evidence pages. */
  weakness: string;
  /** The next step that closes the gap. */
  milestone: string;
}

/** The 12 open gaps: 26 points, so the working score is 84. */
export const SAMPLE_GAPS: readonly SampleGap[] = [
  {
    jiraKey: 'SECFIX-1', reqId: 'IA.L2-3.5.3', partial: 'none', dueInDays: 45, owner: 'priya',
    weakness: 'People sign in with a password only. No second step is asked for on the VPN, on email or on administrator accounts.',
    milestone: 'Turn on a second sign-in step for administrators, then for all staff',
  },
  {
    jiraKey: 'SECFIX-2', reqId: 'AU.L2-3.3.1', partial: 'none', dueInDays: 30, owner: 'dana',
    weakness: 'The shop floor terminals and the CAD vault send no logs to the log server, and logs are kept for only 30 days.',
    milestone: 'Send every system\'s logs to the log server and keep them for 12 months',
  },
  {
    jiraKey: 'SECFIX-3', reqId: 'IR.L2-3.6.1', partial: 'none', dueInDays: 30, owner: 'priya',
    weakness: 'The incident plan covers reporting and practice runs, but has no written steps to contain an incident and bring systems back.',
    milestone: 'Write the containment and recovery steps and practice them once',
  },
  {
    jiraKey: 'SECFIX-4', reqId: 'SC.L2-3.13.11', partial: 'encryption_not_fips', dueInDays: 120, owner: 'priya',
    weakness: 'Drives are encrypted with BitLocker, but not in FIPS mode, and the VPN has no FIPS validation certificate on file.',
    milestone: 'Switch BitLocker to FIPS mode and move the VPN to a validated module',
  },
  {
    jiraKey: 'SECFIX-5', reqId: 'PE.L2-3.10.3', partial: 'none', dueInDays: 14, owner: 'marcus',
    weakness: 'Visitors and delivery drivers walk the shop floor without an escort, and nobody keeps a visitor log.',
    milestone: 'Start a visitor log and visitor badges, and name an escort for every visit',
  },
  {
    jiraKey: 'SECFIX-6', reqId: 'AC.L2-3.1.8', partial: 'none', dueInDays: 60, owner: 'dana',
    weakness: 'No lockout is set. Anyone can keep guessing a password on the VPN and the job tracker without limit.',
    milestone: 'Lock an account for 30 minutes after 5 failed sign-ins on every system',
  },
  {
    jiraKey: 'SECFIX-7', reqId: 'AC.L2-3.1.9', partial: 'none', dueInDays: 60, owner: 'elena',
    weakness: 'No notice appears at sign-in to say that the system holds controlled information and that its use is monitored.',
    milestone: 'Approve the notice text and show it at every sign-in',
  },
  {
    jiraKey: 'SECFIX-8', reqId: 'AC.L2-3.1.10', partial: 'none', dueInDays: 90, owner: 'dana',
    weakness: 'The shared shop floor terminals never lock, so the last job and its drawings stay on screen.',
    milestone: 'Lock every screen after 15 minutes without activity',
  },
  {
    jiraKey: 'SECFIX-9', reqId: 'AU.L2-3.3.4', partial: 'none', dueInDays: 90, owner: 'dana',
    weakness: 'Nobody is alerted when a system stops sending logs. A silent server is noticed only at the Monday review.',
    milestone: 'Alert the IT team when any system sends no logs for an hour',
  },
  {
    jiraKey: 'SECFIX-10', reqId: 'CM.L2-3.4.9', partial: 'none', dueInDays: 150, owner: 'priya',
    weakness: 'There is no written rule for software that people install themselves, and nobody reviews what engineers add to the CAD workstations.',
    milestone: 'Write the software request rule and review installed programs every month',
  },
  {
    // 170 days: inside the last 14 days of the 180-day window once a Conditional date is set on seed day.
    jiraKey: 'SECFIX-11', reqId: 'IA.L2-3.5.6', partial: 'none', dueInDays: 170, owner: 'dana',
    weakness: 'Accounts are removed when someone leaves, but an account that is simply unused stays active with no time limit.',
    milestone: 'Disable accounts automatically after 90 days without a sign-in',
  },
  {
    jiraKey: 'SECFIX-12', reqId: 'MP.L2-3.8.4', partial: 'none', dueInDays: 100, owner: 'elena',
    weakness: 'Paper drawings and backup disks that hold controlled information are not marked as controlled.',
    milestone: 'Label every drawing, printout and disk that holds controlled information',
  },
];

/**
 * The gap text for a plan item that has no description of its own: only the requirement's name is
 * known. The Plan view (services/plan.ts) and the mock backend both use it, so they say the same.
 */
export function gapFallback(plainName: string): string {
  return `Not in place yet: ${plainName}`;
}

/** The sample company's owner of a gap, by requirement. Null for a requirement that is not a sample gap. */
export function sampleOwnerOf(reqId: ReqId): { name: string; role: string } | null {
  const gap = SAMPLE_GAPS.find((g) => g.reqId === reqId);
  return gap ? SAMPLE_PEOPLE[gap.owner] : null;
}

export const SAMPLE_SPECIAL: readonly { reqId: ReqId; status: Status; note: string }[] = [
  { reqId: 'MA.L2-3.7.6', status: 'met_enduring_exception', note: "Supervised by the shop lead; vendor laptop never left alone." },
  { reqId: 'AC.L2-3.1.16', status: 'na', note: "No wireless network inside the shop's controlled area." },
];

/** Builds the seeded engine state. `seedDay` is the UTC date the sample was loaded. */
export function sampleEngineState(seedDay: string, ownerAccountId = 'sample-owner'): EngineState {
  const statuses: Record<ReqId, ReqState> = {};
  for (const r of requirements()) statuses[r.id] = { reqId: r.id, status: 'met', partial: 'none' };
  for (const s of SAMPLE_SPECIAL) statuses[s.reqId] = { reqId: s.reqId, status: s.status, partial: 'none' };
  for (const g of SAMPLE_GAPS) statuses[g.reqId] = { reqId: g.reqId, status: 'not_met', partial: g.partial };
  const planItems: PlanItemState[] = SAMPLE_GAPS.map((g) => ({
    reqId: g.reqId, jiraKey: g.jiraKey, ownerAccountId, dueDate: addDays(seedDay, g.dueInDays), state: 'open',
  }));
  return { statuses, planItems };
}

/** The demo's steps: close work items, then a person confirms the requirement as met. */
export function closeAndConfirm(state: EngineState, jiraKeys: string[]): EngineState {
  const statuses = { ...state.statuses };
  const planItems = state.planItems.map((p) => {
    if (!p.jiraKey || !jiraKeys.includes(p.jiraKey)) return { ...p };
    statuses[p.reqId] = { reqId: p.reqId, status: 'met', partial: 'none' };
    return { ...p, state: 'done' as const };
  });
  return { statuses, planItems };
}
