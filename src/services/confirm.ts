// Status changes and evidence links (docs/design.md section 4, "Statuses"). Raising a status (to
// a Met status or not applicable) is a person's decision, so it records who and when. Lowering
// applies at once. ready_to_confirm is a hint from Jira and never changes a status by itself.
// AI never reaches this file.
import type { EvidenceKind, EvidenceRef } from '../contracts';
import { getRequirement } from '../engine/table';
import type { Partial, Requirement, Status } from '../engine/types';
import { addEvidence, listEvidence, listStatuses, removeEvidence, upsertStatus } from '../store/repo';
import { getSettings } from '../store/settings';
import { CallError } from './access';
import { getPageText, pageIdFrom } from './confluence';
import { isMetFamily } from './evidence';
import { getIssueText, issueKeyFrom } from './jira';
import { statusInput } from './plan';

export const STATUSES: readonly Status[] = ['met', 'met_enduring_exception', 'met_temporary_deficiency', 'not_met', 'na', 'not_assessed'];
const PARTIALS: readonly Partial[] = ['none', 'mfa_remote_privileged', 'encryption_not_fips'];

// These statuses say why the requirement is not plainly met, so the note is the record of why
// (32 CFR 170.24 asks the assessor for the reason).
const NOTE_REQUIRED: ReadonlySet<Status> = new Set<Status>(['met_enduring_exception', 'met_temporary_deficiency', 'na']);

// Why 1,000: the co_req_status.note column is VARCHAR(1000).
export const NOTE_MAX = 1000;
// Why 500 and 300: the co_evidence_link ref and title columns.
const REF_MAX = 500;
const TITLE_MAX = 300;

/** A raise is a person saying the requirement is in place or does not apply. */
export function isRaise(status: Status): boolean {
  return isMetFamily(status) || status === 'na';
}

function requirementOf(reqId: unknown): Requirement {
  const req = typeof reqId === 'string' ? getRequirement(reqId) : undefined;
  if (!req) throw new CallError('NOT_FOUND', 'That requirement is not in the table.');
  return req;
}

function cleanNote(note: unknown): string | null {
  if (note === undefined || note === null) return null;
  if (typeof note !== 'string') throw new CallError('BAD_INPUT', 'The note must be text.');
  const t = note.trim();
  if (t.length > NOTE_MAX) throw new CallError('BAD_INPUT', `Keep the note under ${NOTE_MAX} characters.`);
  return t === '' ? null : t;
}

export interface StatusChange { reqId: unknown; status: unknown; partial?: unknown; note?: unknown; evidence?: unknown }

/**
 * Sets one requirement's status. A raise records `accountId` and the time and clears the ready
 * hint; a lower clears who confirmed it. Partial credit applies only to its own requirement when
 * not met. Optional evidence is linked first, so a bad link changes nothing.
 */
export async function setStatus(accountId: string, change: StatusChange, now = new Date()): Promise<void> {
  const req = requirementOf(change.reqId);
  if (typeof change.status !== 'string' || !STATUSES.includes(change.status as Status)) {
    throw new CallError('BAD_INPUT', 'Pick one of the listed statuses.');
  }
  const status = change.status as Status;
  const partial = (change.partial ?? 'none') as Partial;
  if (!PARTIALS.includes(partial)) throw new CallError('BAD_INPUT', 'Pick one of the listed partial credit options.');
  if (partial !== 'none' && (status !== 'not_met' || req.partialKind !== partial)) {
    throw new CallError('BAD_INPUT', 'Partial credit applies only to this requirement when it is not met.');
  }
  const note = cleanNote(change.note);
  if (isRaise(status) && NOTE_REQUIRED.has(status) && !note) {
    throw new CallError('BAD_INPUT', 'Add a note that says why.');
  }
  if (change.evidence !== undefined && change.evidence !== null) await linkEvidence(accountId, req.id, change.evidence);

  const existing = (await listStatuses()).find((s) => s.reqId === req.id);
  const base = statusInput(existing, req.id);
  if (isRaise(status)) {
    await upsertStatus({
      ...base, status, partial: 'none', readyToConfirm: false,
      confirmedBy: accountId, confirmedAt: now.toISOString(), note: note ?? base.note,
    });
  } else {
    await upsertStatus({ ...base, status, partial, confirmedBy: null, confirmedAt: null, note: note ?? base.note });
  }
}

/** Confirm a requirement whose fix work is done: a raise to met, recorded like any other. */
export async function confirmReady(accountId: string, input: { reqId: unknown; note?: unknown; evidence?: unknown }, now = new Date()): Promise<void> {
  await setStatus(accountId, { reqId: input.reqId, status: 'met', note: input.note, evidence: input.evidence }, now);
}

const KINDS: readonly EvidenceKind[] = ['confluence_page', 'jira_issue', 'url'];

function parseRef(raw: unknown): EvidenceRef {
  const r = raw as { kind?: unknown; ref?: unknown } | null;
  if (!r || typeof r.kind !== 'string' || !KINDS.includes(r.kind as EvidenceKind)) {
    throw new CallError('BAD_INPUT', 'Pick a Confluence page, a Jira work item or a link.');
  }
  if (typeof r.ref !== 'string' || r.ref.trim() === '' || r.ref.length > REF_MAX) {
    throw new CallError('BAD_INPUT', 'Paste the page, work item or link.');
  }
  return { kind: r.kind as EvidenceKind, ref: r.ref.trim() };
}

/** What a link stores: its normal ref and a title read with the person's own access. */
async function resolveRef(ref: EvidenceRef): Promise<{ ref: string; title: string }> {
  if (ref.kind === 'confluence_page') {
    if ((await getSettings()).hasConfluence === false) throw new CallError('BAD_INPUT', 'This site has no Confluence. Link a Jira work item instead.');
    const id = pageIdFrom(ref.ref);
    if (!id) throw new CallError('BAD_INPUT', 'Paste a Confluence page link or page number.');
    const page = await getPageText(id, 'user').catch((e: unknown) => {
      console.error('[confirm] could not read the page', e);
      throw new CallError('NOT_FOUND', 'Pass Muster could not open that page. Check the link and that you can see the page.');
    });
    return { ref: id, title: page.title || `Page ${id}` };
  }
  if (ref.kind === 'jira_issue') {
    const key = issueKeyFrom(ref.ref);
    if (!key) throw new CallError('BAD_INPUT', 'Paste a work item key like SECFIX-12, or its link.');
    const issue = await getIssueText(key, 'user').catch((e: unknown) => {
      console.error('[confirm] could not read the work item', e);
      throw new CallError('NOT_FOUND', 'Pass Muster could not open that work item. Check the key and that you can see it.');
    });
    return { ref: key, title: issue.title ? `${key} ${issue.title}` : key };
  }
  // A URL is stored as pasted and never fetched (design 6): there is no egress for it.
  let url: URL;
  try {
    url = new URL(ref.ref);
  } catch {
    throw new CallError('BAD_INPUT', 'Paste a full link that starts with https://.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new CallError('BAD_INPUT', 'Paste a full link that starts with https://.');
  return { ref: url.toString(), title: `${url.hostname}${url.pathname === '/' ? '' : url.pathname}` };
}

/** Links evidence to a requirement. Linking the same thing twice keeps one link. */
export async function linkEvidence(accountId: string, reqId: unknown, raw: unknown): Promise<void> {
  const req = requirementOf(reqId);
  const parsed = parseRef(raw);
  const { kind } = parsed;
  const { ref, title } = await resolveRef(parsed);
  const existing = await listEvidence(req.id);
  if (existing.some((l) => l.kind === kind && l.ref === ref && l.state === 'confirmed')) return;
  await addEvidence({ reqId: req.id, kind, ref, title: title.slice(0, TITLE_MAX), addedBy: accountId });
}

export async function unlinkEvidence(evidenceId: unknown): Promise<void> {
  if (typeof evidenceId !== 'string' || evidenceId === '') throw new CallError('BAD_INPUT', 'Pick the evidence to remove.');
  if (!(await removeEvidence(evidenceId))) throw new CallError('NOT_FOUND', 'That evidence is no longer linked. Reload the board.');
}
