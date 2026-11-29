import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/sql', async () => (await import('../../src/kit/testing/sql')).sqlModule());

import { fakeMigrationRunner, fakeSql } from '../../src/kit/testing/sql';
import { KIT_MIGRATIONS, runMigrations } from '../../src/kit/sql/migrations';
import { APP_MIGRATIONS } from '../../src/store/schema';
import * as repo from '../../src/store/repo';

beforeEach(() => {
  fakeSql.reset();
  fakeMigrationRunner.reset();
});

/** Every call must bind exactly as many params as the statement has placeholders. */
function expectParameterized(): void {
  expect(fakeSql.calls.length).toBeGreaterThan(0);
  for (const c of fakeSql.calls) {
    expect(c.kind).toBe('prepare');
    expect((c.query.match(/\?/g) ?? []).length).toBe(c.params.length);
  }
}

describe('store schema', () => {
  it('[design 4] five migrations, one per table, named co_v1_<table>', () => {
    expect(APP_MIGRATIONS.map((m) => m.name)).toEqual([
      'co_v1_req_status', 'co_v1_plan_item', 'co_v1_evidence_link', 'co_v1_evidence_check', 'co_v1_assessment',
    ]);
    for (const m of APP_MIGRATIONS) {
      const table = m.name.replace('co_v1_', 'co_');
      expect(m.ddl).toMatch(new RegExp(`^CREATE TABLE IF NOT EXISTS ${table} \\(`));
      expect(m.ddl.split(';').length).toBe(1);
    }
  });

  it('[design 4] the check table is unique per evidence and requirement, and the plan has its indexes', () => {
    const ddl = APP_MIGRATIONS.map((m) => m.ddl).join('\n');
    expect(ddl).toContain('UNIQUE KEY uq_check (evidence_id, req_id)');
    expect(ddl).toContain('INDEX idx_plan_req (req_id)');
    expect(ddl).toContain('INDEX idx_plan_jira (jira_key)');
    expect(ddl).toContain('INDEX idx_ev_req (req_id)');
  });

  it('[ours] the kit runs its own DDL first, then ours, and a second run applies nothing', async () => {
    await runMigrations(APP_MIGRATIONS);
    expect(fakeMigrationRunner.applied).toEqual([...KIT_MIGRATIONS, ...APP_MIGRATIONS].map((m) => m.name));
    fakeMigrationRunner.reset(true);
    await runMigrations(APP_MIGRATIONS);
    expect(fakeMigrationRunner.runs).toEqual([[]]);
  });
});

describe('store repository: statuses', () => {
  it('[ours] upsertStatus binds every column and keeps an existing seed tag', async () => {
    await repo.upsertStatus({ reqId: 'AC.L2-3.1.1', status: 'met', confirmedBy: 'acc-1', confirmedAt: '2026-11-28T10:00:00.000Z' });
    expectParameterized();
    const call = fakeSql.calls[0]!;
    expect(call.query).toMatch(/^INSERT INTO co_req_status/);
    expect(call.query).toContain('seed_tag = COALESCE(VALUES(seed_tag), seed_tag)');
    expect(call.params.slice(0, 8)).toEqual(['AC.L2-3.1.1', 'met', 'none', 0, 'acc-1', '2026-11-28 10:00:00', null, null]);
    expect(String(call.params[8])).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  });

  it('[ours] listStatuses maps rows, including TINYINT and DATETIME read back as strings', async () => {
    fakeSql.on(/FROM co_req_status/, () => ({
      rows: [{
        req_id: 'IA.L2-3.5.3', status: 'not_met', partial: 'mfa_remote_privileged', ready_to_confirm: 1,
        confirmed_by: null, confirmed_at: null, note: 'remote only', seed_tag: 'pass-muster-sample',
        updated_at: '2026-11-28 09:30:00',
      }],
    }));
    expect(await repo.listStatuses()).toEqual([{
      reqId: 'IA.L2-3.5.3', status: 'not_met', partial: 'mfa_remote_privileged', readyToConfirm: true,
      confirmedBy: null, confirmedAt: null, note: 'remote only', seedTag: 'pass-muster-sample',
      updatedAt: '2026-11-28T09:30:00.000Z',
    }]);
  });
});

describe('store repository: fix plan', () => {
  it('[design 4] with a Jira key already stored, upsertPlanItem updates that row and returns its id', async () => {
    fakeSql.on(/SELECT id FROM co_plan_item WHERE jira_key = \?/, (params) => {
      expect(params).toEqual(['CO-7']);
      return { rows: [{ id: 'plan-1' }] };
    });
    const id = await repo.upsertPlanItem({ id: 'other', reqId: 'SC.L2-3.13.11', weakness: 'Not FIPS', jiraKey: 'CO-7', dueDate: '2027-03-01' });
    expect(id).toBe('plan-1');
    expectParameterized();
    const update = fakeSql.calls[1]!;
    expect(update.query).toMatch(/^UPDATE co_plan_item SET/);
    expect(update.params.at(-1)).toBe('plan-1');
    expect(update.params.slice(0, 6)).toEqual(['SC.L2-3.13.11', 'Not FIPS', null, null, '2027-03-01', 'open']);
  });

  it('[ours] a new Jira key, or no key, inserts under the given or a fresh id', async () => {
    const a = await repo.upsertPlanItem({ reqId: 'AC.L2-3.1.1', weakness: 'w', jiraKey: 'CO-8' });
    const b = await repo.upsertPlanItem({ id: 'fixed', reqId: 'AC.L2-3.1.2', weakness: 'w2' });
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(b).toBe('fixed');
    expectParameterized();
    const inserts = fakeSql.calls.filter((c) => c.query.startsWith('INSERT INTO co_plan_item'));
    expect(inserts.map((c) => c.params[0])).toEqual([a, 'fixed']);
    expect(inserts.map((c) => c.params[7])).toEqual(['CO-8', null]);
    // Only the keyed item looks for an existing row first.
    expect(fakeSql.calls.filter((c) => c.query.startsWith('SELECT')).length).toBe(1);
  });

  it('[ours] listPlanItems maps DATE values, whether string or Date, to YYYY-MM-DD', async () => {
    fakeSql.on(/FROM co_plan_item WHERE req_id = \?/, () => ({
      rows: [
        { id: 'p1', req_id: 'AC.L2-3.1.1', jira_key: 'CO-1', weakness: 'w', milestone: null, owner_account_id: 'u1',
          due_date: '2027-01-15', state: 'done', seed_tag: null, updated_at: new Date('2026-11-28T00:00:00Z') },
        { id: 'p2', req_id: 'AC.L2-3.1.1', jira_key: null, weakness: 'w', milestone: 'm', owner_account_id: null,
          due_date: new Date('2027-02-01T00:00:00Z'), state: 'open', seed_tag: 'pass-muster-sample', updated_at: '2026-11-28 01:02:03' },
      ],
    }));
    const items = await repo.listPlanItems('AC.L2-3.1.1');
    expect(fakeSql.calls[0]!.params).toEqual(['AC.L2-3.1.1']);
    expect(items.map((i) => [i.id, i.dueDate, i.state, i.updatedAt])).toEqual([
      ['p1', '2027-01-15', 'done', '2026-11-28T00:00:00.000Z'],
      ['p2', '2027-02-01', 'open', '2026-11-28T01:02:03.000Z'],
    ]);
  });

  it('[ours] setPlanStateByJiraKey returns the affected row count', async () => {
    fakeSql.on(/^UPDATE co_plan_item SET state/, (params) => {
      expect(params[0]).toBe('done');
      expect(params[2]).toBe('CO-3');
      return { rows: { affectedRows: 1 } };
    });
    expect(await repo.setPlanStateByJiraKey('CO-3', 'done')).toBe(1);
    expectParameterized();
  });
});

describe('store repository: evidence and checks', () => {
  it('[ours] addEvidence stores a confirmed link by default and returns it with an ISO time', async () => {
    const row = await repo.addEvidence({ reqId: 'AC.L2-3.1.1', kind: 'confluence_page', ref: '12345', title: 'Access policy', addedBy: 'u1' });
    expectParameterized();
    expect(row.state).toBe('confirmed');
    expect(row.seedTag).toBeNull();
    expect(row.addedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.000Z$/);
    expect(fakeSql.calls[0]!.params.slice(1, 7)).toEqual(['AC.L2-3.1.1', 'confluence_page', '12345', 'Access policy', 'confirmed', 'u1']);
  });

  it('[ours] removeEvidence deletes the checks first, then the link', async () => {
    fakeSql.on(/^DELETE FROM co_evidence_link/, (params) => ({ rows: { affectedRows: params[0] === 'ev-1' ? 1 : 0 } }));
    expect(await repo.removeEvidence('ev-1')).toBe(true);
    expect(fakeSql.calls.map((c) => c.query.split(' WHERE')[0])).toEqual([
      'DELETE FROM co_evidence_check', 'DELETE FROM co_evidence_link',
    ]);
    expect(await repo.removeEvidence('missing')).toBe(false);
  });

  it('[design 4] upsertCheck replaces the old check for the same pair (uq_check)', async () => {
    await repo.upsertCheck({
      reqId: 'AC.L2-3.1.1', evidenceId: 'ev-1', verdict: 'partly', quote: 'q', reason: 'r',
      flagDraft: true, failed: false, inputHash: 'a'.repeat(64),
    });
    expectParameterized();
    const c = fakeSql.calls[0]!;
    expect(c.query).toContain('ON DUPLICATE KEY UPDATE verdict = VALUES(verdict)');
    expect(c.params.slice(1, 8)).toEqual(['AC.L2-3.1.1', 'ev-1', 'partly', 'q', 'r', 1, 0]);
  });

  it('[ours] listChecks turns an unknown verdict into null and flags into booleans', async () => {
    fakeSql.on(/FROM co_evidence_check/, () => ({
      rows: [{ id: 'c1', req_id: 'AC.L2-3.1.1', evidence_id: 'ev-1', verdict: 'maybe', quote: null, reason: null,
        flag_draft: 0, failed: 1, checked_at: '2026-11-28 12:00:00', input_hash: 'h' }],
    }));
    const [c] = await repo.listChecks();
    expect(c).toMatchObject({ verdict: null, flagDraft: false, failed: true, checkedAt: '2026-11-28T12:00:00.000Z' });
  });
});

describe('store repository: assessments and sample removal', () => {
  it('[ours] insertAssessment stores JSON columns and lastAssessment reads them back', async () => {
    const saved = await repo.insertAssessment({
      score: 88, allowed: true, reasons: [], weakPoints: 5, weakItems: [{ reqId: 'AC.L2-3.1.1', points: 5, why: 'off topic' }],
      conditionalDate: null, rulesCheckedOn: '2026-11-28', savedBy: 'u1',
    });
    expectParameterized();
    const insert = fakeSql.calls[0]!;
    expect(insert.params[5]).toBe(JSON.stringify(saved.weakItems));
    fakeSql.on(/FROM co_assessment/, () => ({
      rows: [{ id: saved.id, score: 88, allowed: 1, reasons_json: '[]', weak_points: 5,
        weak_items_json: insert.params[5], conditional_date: null, rules_checked_on: new Date('2026-11-28T00:00:00Z'),
        saved_by: 'u1', saved_at: insert.params[9] }],
    }));
    expect(await repo.lastAssessment()).toEqual(saved);
  });

  it('[ours] lastAssessment is null on an empty table', async () => {
    expect(await repo.lastAssessment()).toBeNull();
  });

  it('[ours] deleteBySeedTag removes tagged rows in child-first order and never touches assessments', async () => {
    fakeSql.on(/^DELETE/, () => ({ rows: { affectedRows: 2 } }));
    expect(await repo.deleteBySeedTag('pass-muster-sample')).toEqual({ statuses: 2, planItems: 2, evidence: 2, checks: 2 });
    expectParameterized();
    expect(fakeSql.calls.map((c) => c.query.match(/^DELETE FROM (\w+)/)?.[1])).toEqual([
      'co_evidence_check', 'co_evidence_link', 'co_plan_item', 'co_req_status',
    ]);
    expect(fakeSql.calls.every((c) => c.params[0] === 'pass-muster-sample')).toBe(true);
  });
});
