// The repository for the five co_ tables (design.md section 4). Only services call it; AI code
// never writes co_req_status, co_plan_item or co_assessment. Every statement is parameterized
// through sql.prepare(...).bindParams(...), never built from strings.
import { sql } from '@forge/sql';
import type { AssessmentRow, EvidenceKind, WeakItem } from '../contracts';
import type { Finding, Partial, ReqId, Status } from '../engine/types';
import type { Verdict } from '../ai/schema';

export interface StatusRow {
  reqId: ReqId; status: Status; partial: Partial; readyToConfirm: boolean;
  confirmedBy: string | null; confirmedAt: string | null; note: string | null;
  seedTag: string | null; updatedAt: string;
}
export type StatusInput = Pick<StatusRow, 'reqId' | 'status'> & Partial_<Omit<StatusRow, 'reqId' | 'status' | 'updatedAt'>>;

export type PlanState = 'open' | 'done';
export interface PlanItemRow {
  id: string; reqId: ReqId; jiraKey: string | null; weakness: string; milestone: string | null;
  ownerAccountId: string | null; dueDate: string | null; state: PlanState;
  seedTag: string | null; updatedAt: string;
}
export type PlanItemInput = Pick<PlanItemRow, 'reqId' | 'weakness'> & Partial_<Omit<PlanItemRow, 'reqId' | 'weakness' | 'updatedAt'>>;

export type EvidenceState = 'confirmed' | 'proposed';
export interface EvidenceLinkRow {
  id: string; reqId: ReqId; kind: EvidenceKind; ref: string; title: string; state: EvidenceState;
  addedBy: string; addedAt: string; seedTag: string | null;
}
export type EvidenceInput = Omit<EvidenceLinkRow, 'id' | 'addedAt' | 'state' | 'seedTag'> & Partial_<Pick<EvidenceLinkRow, 'id' | 'state' | 'seedTag'>>;

export type { Verdict };
export interface EvidenceCheckRow {
  id: string; reqId: ReqId; evidenceId: string; verdict: Verdict | null; quote: string | null;
  reason: string | null; flagDraft: boolean; failed: boolean; checkedAt: string; inputHash: string;
}
export type CheckInput = Omit<EvidenceCheckRow, 'id' | 'checkedAt'>;

type Partial_<T> = { [K in keyof T]?: T[K] };
type Row = Record<string, unknown>;

// ---- value helpers ----

/** Now as a MySQL DATETIME literal in UTC ('YYYY-MM-DD HH:MM:SS'). The columns have no fraction. */
export function sqlNow(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/** A DATETIME read back (string or Date) as an ISO string in UTC. */
function isoTime(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  const s = String(v);
  const iso = s.includes('T') ? s : s.replace(' ', 'T');
  return /(Z|[+-]\d\d:\d\d)$/.test(iso) ? new Date(iso).toISOString() : new Date(`${iso}Z`).toISOString();
}

/** A DATE read back (string or Date) as 'YYYY-MM-DD', or null. */
function isoDate(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).slice(0, 10);
}

const str = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const bool = (v: unknown): boolean => v === 1 || v === true || v === '1';

async function run(query: string, ...params: unknown[]): Promise<unknown> {
  const result = await sql.prepare(query).bindParams(...params).execute();
  return result.rows;
}

async function select(query: string, ...params: unknown[]): Promise<Row[]> {
  const rows = await run(query, ...params);
  return Array.isArray(rows) ? (rows as Row[]) : [];
}

function affected(rows: unknown): number {
  const n = (rows as { affectedRows?: unknown } | null)?.affectedRows;
  return typeof n === 'number' ? n : 0;
}

const newId = (): string => crypto.randomUUID();

// ---- co_req_status ----

function toStatus(r: Row): StatusRow {
  return {
    reqId: String(r.req_id), status: String(r.status) as Status, partial: String(r.partial) as Partial,
    readyToConfirm: bool(r.ready_to_confirm), confirmedBy: str(r.confirmed_by),
    confirmedAt: r.confirmed_at === null || r.confirmed_at === undefined ? null : isoTime(r.confirmed_at),
    note: str(r.note), seedTag: str(r.seed_tag), updatedAt: isoTime(r.updated_at),
  };
}

/**
 * Insert or replace one requirement's status. A row keeps its seed tag when a person later edits
 * it, so removing the sample company still removes it.
 */
export async function upsertStatus(input: StatusInput): Promise<void> {
  await run(
    `INSERT INTO co_req_status (req_id, status, partial, ready_to_confirm, confirmed_by, confirmed_at, note, seed_tag, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE status = VALUES(status), partial = VALUES(partial),
       ready_to_confirm = VALUES(ready_to_confirm), confirmed_by = VALUES(confirmed_by),
       confirmed_at = VALUES(confirmed_at), note = VALUES(note),
       seed_tag = COALESCE(VALUES(seed_tag), seed_tag), updated_at = VALUES(updated_at)`,
    input.reqId, input.status, input.partial ?? 'none', input.readyToConfirm ? 1 : 0,
    input.confirmedBy ?? null, input.confirmedAt ? input.confirmedAt.slice(0, 19).replace('T', ' ') : null,
    input.note ?? null, input.seedTag ?? null, sqlNow(),
  );
}

export async function listStatuses(): Promise<StatusRow[]> {
  return (await select(
    `SELECT req_id, status, partial, ready_to_confirm, confirmed_by, confirmed_at, note, seed_tag, updated_at
     FROM co_req_status ORDER BY req_id`,
  )).map(toStatus);
}

// ---- co_plan_item ----

function toPlanItem(r: Row): PlanItemRow {
  return {
    id: String(r.id), reqId: String(r.req_id), jiraKey: str(r.jira_key), weakness: String(r.weakness),
    milestone: str(r.milestone), ownerAccountId: str(r.owner_account_id), dueDate: isoDate(r.due_date),
    state: (String(r.state) === 'done' ? 'done' : 'open'), seedTag: str(r.seed_tag), updatedAt: isoTime(r.updated_at),
  };
}

/**
 * Insert or update a fix-plan item and return its id. With a Jira key it is keyed by that key
 * (a work item is one plan item, whatever id the caller has); without one, by id.
 */
export async function upsertPlanItem(input: PlanItemInput): Promise<string> {
  const fields = [
    input.reqId, input.weakness, input.milestone ?? null, input.ownerAccountId ?? null,
    input.dueDate ?? null, input.state ?? 'open',
  ];
  if (input.jiraKey) {
    const existing = await select('SELECT id FROM co_plan_item WHERE jira_key = ? LIMIT 1', input.jiraKey);
    const found = existing[0];
    if (found) {
      await run(
        `UPDATE co_plan_item SET req_id = ?, weakness = ?, milestone = ?, owner_account_id = ?, due_date = ?, state = ?,
           seed_tag = COALESCE(?, seed_tag), updated_at = ? WHERE id = ?`,
        ...fields, input.seedTag ?? null, sqlNow(), String(found.id),
      );
      return String(found.id);
    }
  }
  const id = input.id ?? newId();
  await run(
    `INSERT INTO co_plan_item (id, req_id, weakness, milestone, owner_account_id, due_date, state, jira_key, seed_tag, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE req_id = VALUES(req_id), weakness = VALUES(weakness), milestone = VALUES(milestone),
       owner_account_id = VALUES(owner_account_id), due_date = VALUES(due_date), state = VALUES(state),
       jira_key = VALUES(jira_key), seed_tag = COALESCE(VALUES(seed_tag), seed_tag), updated_at = VALUES(updated_at)`,
    id, ...fields, input.jiraKey ?? null, input.seedTag ?? null, sqlNow(),
  );
  return id;
}

/** Set the state of the plan item for a Jira work item (the Recheck and issue-event path). */
export async function setPlanStateByJiraKey(jiraKey: string, state: PlanState): Promise<number> {
  return affected(await run('UPDATE co_plan_item SET state = ?, updated_at = ? WHERE jira_key = ?', state, sqlNow(), jiraKey));
}

export async function listPlanItems(reqId?: ReqId): Promise<PlanItemRow[]> {
  const cols = 'id, req_id, jira_key, weakness, milestone, owner_account_id, due_date, state, seed_tag, updated_at';
  const rows = reqId
    ? await select(`SELECT ${cols} FROM co_plan_item WHERE req_id = ? ORDER BY id`, reqId)
    : await select(`SELECT ${cols} FROM co_plan_item ORDER BY req_id, id`);
  return rows.map(toPlanItem);
}

// ---- co_evidence_link ----

function toEvidence(r: Row): EvidenceLinkRow {
  return {
    id: String(r.id), reqId: String(r.req_id), kind: String(r.kind) as EvidenceKind, ref: String(r.ref),
    title: String(r.title), state: (String(r.state) === 'proposed' ? 'proposed' : 'confirmed'),
    addedBy: String(r.added_by), addedAt: isoTime(r.added_at), seedTag: str(r.seed_tag),
  };
}

/** Link evidence to a requirement and return the stored row. */
export async function addEvidence(input: EvidenceInput): Promise<EvidenceLinkRow> {
  const row: EvidenceLinkRow = {
    id: input.id ?? newId(), reqId: input.reqId, kind: input.kind, ref: input.ref, title: input.title,
    state: input.state ?? 'confirmed', addedBy: input.addedBy, addedAt: sqlNow(), seedTag: input.seedTag ?? null,
  };
  await run(
    `INSERT INTO co_evidence_link (id, req_id, kind, ref, title, state, added_by, added_at, seed_tag)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    row.id, row.reqId, row.kind, row.ref, row.title, row.state, row.addedBy, row.addedAt, row.seedTag,
  );
  return { ...row, addedAt: isoTime(row.addedAt) };
}

/** Remove a link and its checks. Returns whether a link was removed. */
export async function removeEvidence(id: string): Promise<boolean> {
  await run('DELETE FROM co_evidence_check WHERE evidence_id = ?', id);
  return affected(await run('DELETE FROM co_evidence_link WHERE id = ?', id)) > 0;
}

export async function listEvidence(reqId?: ReqId): Promise<EvidenceLinkRow[]> {
  const cols = 'id, req_id, kind, ref, title, state, added_by, added_at, seed_tag';
  const rows = reqId
    ? await select(`SELECT ${cols} FROM co_evidence_link WHERE req_id = ? ORDER BY added_at, id`, reqId)
    : await select(`SELECT ${cols} FROM co_evidence_link ORDER BY req_id, added_at, id`);
  return rows.map(toEvidence);
}

// ---- co_evidence_check ----

function toCheck(r: Row): EvidenceCheckRow {
  const verdict = str(r.verdict);
  return {
    id: String(r.id), reqId: String(r.req_id), evidenceId: String(r.evidence_id),
    verdict: verdict === 'on_topic' || verdict === 'partly' || verdict === 'off_topic' ? verdict : null,
    quote: str(r.quote), reason: str(r.reason), flagDraft: bool(r.flag_draft), failed: bool(r.failed),
    checkedAt: isoTime(r.checked_at), inputHash: String(r.input_hash),
  };
}

/** One check per (evidence, requirement) pair: a new check replaces the old one (uq_check). */
export async function upsertCheck(input: CheckInput): Promise<void> {
  await run(
    `INSERT INTO co_evidence_check (id, req_id, evidence_id, verdict, quote, reason, flag_draft, failed, checked_at, input_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE verdict = VALUES(verdict), quote = VALUES(quote), reason = VALUES(reason),
       flag_draft = VALUES(flag_draft), failed = VALUES(failed), checked_at = VALUES(checked_at),
       input_hash = VALUES(input_hash)`,
    newId(), input.reqId, input.evidenceId, input.verdict, input.quote, input.reason,
    input.flagDraft ? 1 : 0, input.failed ? 1 : 0, sqlNow(), input.inputHash,
  );
}

export async function listChecks(reqId?: ReqId): Promise<EvidenceCheckRow[]> {
  const cols = 'id, req_id, evidence_id, verdict, quote, reason, flag_draft, failed, checked_at, input_hash';
  const rows = reqId
    ? await select(`SELECT ${cols} FROM co_evidence_check WHERE req_id = ? ORDER BY checked_at, id`, reqId)
    : await select(`SELECT ${cols} FROM co_evidence_check ORDER BY req_id, checked_at, id`);
  return rows.map(toCheck);
}

// ---- co_assessment ----

function toAssessment(r: Row): AssessmentRow {
  return {
    id: String(r.id), score: Number(r.score), allowed: bool(r.allowed),
    reasons: JSON.parse(String(r.reasons_json)) as Finding[], weakPoints: Number(r.weak_points),
    weakItems: JSON.parse(String(r.weak_items_json)) as WeakItem[], conditionalDate: isoDate(r.conditional_date),
    rulesCheckedOn: isoDate(r.rules_checked_on) ?? '', savedBy: String(r.saved_by), savedAt: isoTime(r.saved_at),
  };
}

/** Save an assessment snapshot (the only write to co_assessment) and return it as stored. */
export async function insertAssessment(input: Omit<AssessmentRow, 'id' | 'savedAt'>): Promise<AssessmentRow> {
  const id = newId();
  const savedAt = sqlNow();
  await run(
    `INSERT INTO co_assessment (id, score, allowed, reasons_json, weak_points, weak_items_json, conditional_date,
       rules_checked_on, saved_by, saved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, input.score, input.allowed ? 1 : 0, JSON.stringify(input.reasons), input.weakPoints,
    JSON.stringify(input.weakItems), input.conditionalDate, input.rulesCheckedOn, input.savedBy, savedAt,
  );
  return { ...input, id, savedAt: isoTime(savedAt) };
}

export async function lastAssessment(): Promise<AssessmentRow | null> {
  const rows = await select(
    `SELECT id, score, allowed, reasons_json, weak_points, weak_items_json, conditional_date, rules_checked_on, saved_by, saved_at
     FROM co_assessment ORDER BY saved_at DESC, id DESC LIMIT 1`,
  );
  return rows[0] ? toAssessment(rows[0]) : null;
}

// ---- sample removal ----

export interface SeedDeleteCounts { statuses: number; planItems: number; evidence: number; checks: number }

/**
 * Delete every row carrying this seed tag, and the checks of the tagged evidence. Rows a person
 * added (no tag) stay. Assessments have no tag: a saved assessment is the person's record.
 */
export async function deleteBySeedTag(tag: string): Promise<SeedDeleteCounts> {
  const checks = affected(await run(
    'DELETE FROM co_evidence_check WHERE evidence_id IN (SELECT id FROM co_evidence_link WHERE seed_tag = ?)', tag,
  ));
  const evidence = affected(await run('DELETE FROM co_evidence_link WHERE seed_tag = ?', tag));
  const planItems = affected(await run('DELETE FROM co_plan_item WHERE seed_tag = ?', tag));
  const statuses = affected(await run('DELETE FROM co_req_status WHERE seed_tag = ?', tag));
  return { statuses, planItems, evidence, checks };
}

// ---- personal data (src/privacy/adapter.ts) ----

/**
 * Every co_ column that holds an Atlassian account id, with the column that dates its last write.
 * Blanking keeps the row, so scores, plans and saved assessments survive. Nullable columns become
 * NULL; NOT NULL ones become ''. Table and column names come only from this constant.
 */
export const ACCOUNT_COLUMNS = [
  { table: 'co_req_status', column: 'confirmed_by', at: 'updated_at', nullable: true },
  { table: 'co_plan_item', column: 'owner_account_id', at: 'updated_at', nullable: true },
  { table: 'co_evidence_link', column: 'added_by', at: 'added_at', nullable: false },
  { table: 'co_assessment', column: 'saved_by', at: 'saved_at', nullable: false },
] as const;

export interface StoredAccount { accountId: string; updatedAt: string }

/** Each stored account id per column, with that column's latest write time (ISO, UTC). */
export async function listStoredAccounts(): Promise<StoredAccount[]> {
  const out: StoredAccount[] = [];
  for (const { table, column, at } of ACCOUNT_COLUMNS) {
    const rows = await select(
      `SELECT ${column} AS account_id, MAX(${at}) AS at FROM ${table}
       WHERE ${column} IS NOT NULL AND ${column} <> '' GROUP BY ${column}`,
    );
    for (const r of rows) {
      const id = str(r.account_id);
      if (id && id.trim() !== '') out.push({ accountId: id, updatedAt: r.at === null || r.at === undefined ? '' : isoTime(r.at) });
    }
  }
  return out;
}

/** Blank these account ids in every account column. Idempotent. Returns the rows changed. */
export async function blankAccounts(accountIds: string[]): Promise<number> {
  const ids = [...new Set(accountIds.filter((id) => typeof id === 'string' && id.trim() !== ''))];
  if (ids.length === 0) return 0;
  const marks = ids.map(() => '?').join(', ');
  let changed = 0;
  for (const { table, column, nullable } of ACCOUNT_COLUMNS) {
    const blank = nullable ? 'NULL' : "''";
    changed += affected(await run(`UPDATE ${table} SET ${column} = ${blank} WHERE ${column} IN (${marks})`, ...ids));
  }
  return changed;
}
