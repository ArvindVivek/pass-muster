// The fix plan (docs/design.md sections 2 and 6): the Plan tab's view, and the one place where
// Jira's state of a fix work item reaches the store, shared by Recheck and the issue trigger.
// A done work item only marks its requirement ready to confirm; a person raises the status.
import type { PlanView, PlanViewItem } from '../contracts';
import { checkPlan, computeScore } from '../engine';
import { closeoutDates, daysBetween, todayUtc } from '../engine/dates';
import { compareReqIds, getRequirement } from '../engine/table';
import { gapFallback, SEED_TAG, sampleOwnerOf } from '../seed/sampleCompany';
import { listPlanItems, listStatuses, upsertPlanItem, upsertStatus, type PlanItemRow, type StatusRow } from '../store/repo';
import { getSeedState } from '../store/settings';
import { engineStateOf, loadBoardData } from './board';
import { isMetFamily } from './evidence';
import { displayNames, searchIssueStates, type IssueState } from './jira';

/**
 * Writes Jira's state of fix work items to their plan items: state, owner (the assignee) and due
 * date (design 6). A work item that turned done sets ready_to_confirm on its requirement unless
 * the requirement is already Met or not applicable; one reopened clears it again. Statuses never
 * change here. Returns the requirements newly marked ready.
 */
export async function applyIssueStates(states: readonly IssueState[]): Promise<string[]> {
  if (states.length === 0) return [];
  const byKey = new Map(states.map((s) => [s.key, s]));
  const items = (await listPlanItems()).filter((p) => p.jiraKey !== null && byKey.has(p.jiraKey));
  if (items.length === 0) return [];
  const statuses = new Map((await listStatuses()).map((s) => [s.reqId, s]));
  const ready = new Set<string>();
  const reopened = new Set<string>();

  for (const item of items) {
    const s = byKey.get(item.jiraKey!)!;
    const next = s.done ? 'done' : 'open';
    if (next !== item.state || s.ownerAccountId !== item.ownerAccountId || s.dueDate !== item.dueDate) {
      await upsertPlanItem({ ...planInput(item), state: next, ownerAccountId: s.ownerAccountId, dueDate: s.dueDate });
    }
    if (next === 'done' && item.state !== 'done') ready.add(item.reqId);
    if (next === 'open' && item.state === 'done') reopened.add(item.reqId);
  }

  const marked: string[] = [];
  for (const reqId of ready) {
    const st = statuses.get(reqId);
    const status = st?.status ?? 'not_assessed';
    if (isMetFamily(status) || status === 'na' || st?.readyToConfirm) continue;
    await upsertStatus({ ...statusInput(st, reqId), readyToConfirm: true });
    marked.push(reqId);
  }
  for (const reqId of reopened) {
    if (ready.has(reqId)) continue;
    const st = statuses.get(reqId);
    if (st?.readyToConfirm) await upsertStatus({ ...statusInput(st, reqId), readyToConfirm: false });
  }
  return marked;
}

/** A plan item as upsertPlanItem's input, every column kept (upsert replaces them all). */
function planInput(p: PlanItemRow) {
  return {
    id: p.id, reqId: p.reqId, jiraKey: p.jiraKey, weakness: p.weakness, milestone: p.milestone,
    ownerAccountId: p.ownerAccountId, dueDate: p.dueDate, state: p.state, seedTag: p.seedTag,
  };
}

/** A status row as upsertStatus's input, every column kept (upsert replaces them all). */
export function statusInput(st: StatusRow | undefined, reqId: string) {
  return {
    reqId, status: st?.status ?? 'not_assessed', partial: st?.partial ?? 'none', readyToConfirm: st?.readyToConfirm ?? false,
    confirmedBy: st?.confirmedBy ?? null, confirmedAt: st?.confirmedAt ?? null, note: st?.note ?? null, seedTag: st?.seedTag ?? null,
  } as const;
}

// Why 200 (design 2): one JQL search, two pages, inside one resolver call's time limit. A plan
// longer than that is capped, open items first, so the items that can still turn done are read.
export const RECHECK_MAX_KEYS = 200;

/** The keys Recheck reads: every linked key, open items first, at most RECHECK_MAX_KEYS. */
export function recheckKeys(items: readonly PlanItemRow[]): { keys: string[]; skipped: number } {
  const open: string[] = [];
  const done: string[] = [];
  const seen = new Set<string>();
  for (const p of items) {
    if (!p.jiraKey || seen.has(p.jiraKey)) continue;
    seen.add(p.jiraKey);
    (p.state === 'open' ? open : done).push(p.jiraKey);
  }
  const all = [...open, ...done];
  return { keys: all.slice(0, RECHECK_MAX_KEYS), skipped: Math.max(0, all.length - RECHECK_MAX_KEYS) };
}

/** Recheck (design 2): one JQL search asUser over the linked keys, then the trigger's updates. */
export async function recheck(): Promise<{ ready: number; skipped: number }> {
  const { keys, skipped } = recheckKeys(await listPlanItems());
  if (skipped > 0) console.warn(`[plan] recheck capped at ${RECHECK_MAX_KEYS} keys; ${skipped} not read`);
  if (keys.length === 0) return { ready: 0, skipped };
  const states = await searchIssueStates(keys, 'user');
  return { ready: (await applyIssueStates(states)).length, skipped };
}

// Shown when Jira cannot give a person's name: the item has an owner, we just cannot say who.
export const OWNER_UNKNOWN = 'Assigned in Jira';

/**
 * The sample company's owner of a sample plan item (Priya Raman and her colleagues), or null.
 * Those people have no Jira accounts, so the seed assigns every sample work item to the person
 * who loaded the sample. While that placeholder is still the assignee, the Plan shows the sample
 * owner. Once someone assigns the work item to a real person in Jira, the real name shows.
 */
export function sampleOwnerName(p: Pick<PlanItemRow, 'reqId' | 'ownerAccountId' | 'seedTag'>, loadedBy: string | null): string | null {
  if (p.seedTag !== SEED_TAG || !loadedBy || p.ownerAccountId !== loadedBy) return null;
  return sampleOwnerOf(p.reqId)?.name ?? null;
}

/**
 * The Plan tab's view. Owners are shown by display name (asUser), sample items by their sample
 * owner (sampleOwnerName); if Jira cannot answer, the item still shows it has an owner. Severity follows the engine's dates: block when due after
 * the closeout deadline, warn when due in the last 14 days, only for open items with a due date.
 */
export async function buildPlanView(today = todayUtc()): Promise<PlanView> {
  const [d, seed] = await Promise.all([loadBoardData(), getSeedState()]);
  const state = engineStateOf(d.statuses, d.planItems);
  const plan = checkPlan(state, { today, ...(d.conditionalDate ? { conditionalDate: d.conditionalDate } : {}) });
  const dates = d.conditionalDate ? closeoutDates(d.conditionalDate, today) : null;

  const sampleOwner = new Map<string, string>();
  for (const p of d.planItems) {
    const name = sampleOwnerName(p, seed.loadedBy ?? null);
    if (name) sampleOwner.set(p.id, name);
  }
  let names = new Map<string, string>();
  // Only the owners Jira has to name: a sample owner is already known.
  const owners = d.planItems.filter((p) => !sampleOwner.has(p.id)).map((p) => p.ownerAccountId).filter((a): a is string => a !== null);
  if (owners.length > 0) {
    try {
      names = await displayNames(owners, 'user');
    } catch (e) {
      console.error('[plan] could not read owner names', e);
    }
  }

  const items: PlanViewItem[] = [...d.planItems]
    .sort((a, b) => compareReqIds(a.reqId, b.reqId) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
    .map((p) => {
      let severity: PlanViewItem['severity'] = 'ok';
      if (dates && p.dueDate && p.state === 'open') {
        if (daysBetween(dates.deadline, p.dueDate) > 0) severity = 'block';
        else if (daysBetween(dates.warnFrom, p.dueDate) >= 0) severity = 'warn';
      }
      const plainName = getRequirement(p.reqId)?.plainName ?? p.reqId;
      return {
        // An item saved with no description of its own still says something: the requirement's name.
        reqId: p.reqId, plainName, weakness: p.weakness.trim() || gapFallback(plainName),
        owner: p.ownerAccountId ? (sampleOwner.get(p.id) ?? names.get(p.ownerAccountId) ?? OWNER_UNKNOWN) : null,
        milestone: p.milestone, dueDate: p.dueDate, jiraKey: p.jiraKey, state: p.state, severity,
      };
    });

  return {
    conditionalDate: d.conditionalDate, deadline: dates?.deadline ?? null, daysLeft: dates?.daysLeft ?? null,
    items, plan, score: computeScore(state).score,
  };
}
