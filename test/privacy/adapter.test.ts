import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/sql', async () => (await import('../../src/kit/testing/sql')).sqlModule());
vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());

import { fakeSql } from '../../src/kit/testing/sql';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { ACCOUNT_COLUMNS, blankAccounts } from '../../src/store/repo';
import { getSeedState, setSeedState } from '../../src/store/settings';
import { collect, erase, privacyAdapter } from '../../src/privacy/adapter';

// Ids are built from filler at run time, never written as literals that look like real ids.
const acct = (n: number): string => `acct-${'x'.repeat(4)}-${n}`;
const A = acct(1);
const B = acct(2);
const C = acct(3);

type Row = Record<string, unknown>;
interface Tables { co_req_status: Row[]; co_plan_item: Row[]; co_evidence_link: Row[]; co_assessment: Row[] }
let tables: Tables;
const rowsOf = (table: string | undefined): Row[] => (tables as unknown as Record<string, Row[] | undefined>)[table ?? ''] ?? [];

/** A tiny in-memory stand-in for the four tables, answering the two statements the adapter runs. */
function installTables(): void {
  fakeSql.on(/^SELECT (\w+) AS account_id, MAX\((\w+)\) AS at FROM (\w+)/, (_params, query) => {
    const [, column, at, table] = /^SELECT (\w+) AS account_id, MAX\((\w+)\) AS at FROM (\w+)/.exec(query) as unknown as [string, string, string, string];
    const latest = new Map<string, string>();
    for (const r of rowsOf(table)) {
      const id = r[column];
      if (typeof id !== 'string' || id === '') continue;
      const t = String(r[at]);
      if (!latest.has(id) || t > (latest.get(id) as string)) latest.set(id, t);
    }
    return { rows: [...latest].map(([account_id, t]) => ({ account_id, at: t })) };
  });
  fakeSql.on(/^UPDATE (\w+) SET (\w+) = (NULL|'') WHERE/, (params, query) => {
    const [, table, column, blank] = /^UPDATE (\w+) SET (\w+) = (NULL|'') WHERE/.exec(query) as unknown as [string, string, string, string];
    let affectedRows = 0;
    for (const r of rowsOf(table)) {
      if (params.includes(r[column])) {
        r[column] = blank === 'NULL' ? null : '';
        affectedRows += 1;
      }
    }
    return { rows: { affectedRows } };
  });
}

beforeEach(() => {
  fakeSql.reset();
  fakeKvs.reset();
  tables = {
    co_req_status: [
      { req_id: 'AC.L2-3.1.1', confirmed_by: A, updated_at: '2026-12-01 10:00:00' },
      { req_id: 'AC.L2-3.1.2', confirmed_by: A, updated_at: '2026-12-03 09:00:00' },
      { req_id: 'AC.L2-3.1.3', confirmed_by: null, updated_at: '2026-12-04 09:00:00' },
    ],
    co_plan_item: [{ id: 'p1', owner_account_id: B, updated_at: '2026-12-02 08:00:00' }],
    co_evidence_link: [{ id: 'e1', added_by: A, added_at: '2026-12-04 12:00:00' }],
    co_assessment: [{ id: 's1', score: 84, saved_by: C, saved_at: '2026-11-30 07:00:00' }],
  };
  installTables();
});

describe('privacy adapter: collect', () => {
  it('[C20] lists each stored id once with its latest write time, as RFC 3339 in UTC', async () => {
    const refs = await collect();
    expect(refs.sort((x, y) => x.accountId.localeCompare(y.accountId))).toEqual([
      { accountId: A, updatedAt: '2026-12-04T12:00:00.000Z' },
      { accountId: B, updatedAt: '2026-12-02T08:00:00.000Z' },
      { accountId: C, updatedAt: '2026-11-30T07:00:00.000Z' },
    ]);
  });

  it('[C20] reads every account column, parameter-free, from the fixed column list', async () => {
    await collect();
    const selects = fakeSql.calls.filter((c) => /^SELECT/.test(c.query));
    expect(selects).toHaveLength(ACCOUNT_COLUMNS.length);
    for (const { table, column } of ACCOUNT_COLUMNS) {
      expect(selects.some((c) => c.query.includes(`FROM ${table}`) && c.query.includes(`${column} AS account_id`))).toBe(true);
    }
    for (const c of selects) expect(c.params).toEqual([]);
  });

  it('[C20] adds the seed loader, and a later seed time wins over the tables', async () => {
    await setSeedState({ state: 'loaded', loadedAt: '2026-12-05T01:00:00.000Z', jobId: 'j1', loadedBy: B });
    const refs = await collect();
    expect(refs.find((r) => r.accountId === B)).toEqual({ accountId: B, updatedAt: '2026-12-05T01:00:00.000Z' });
    expect(refs.filter((r) => r.accountId === B)).toHaveLength(1);
  });

  it('[C20] a seed loader with no stored time is still reported', async () => {
    tables.co_plan_item = [];
    await setSeedState({ state: 'loaded', loadedAt: null, jobId: 'j1', loadedBy: B });
    expect((await collect()).find((r) => r.accountId === B)).toEqual({ accountId: B, updatedAt: '' });
  });

  it('[C20] an empty store reports nothing', async () => {
    tables = { co_req_status: [], co_plan_item: [], co_evidence_link: [], co_assessment: [] };
    expect(await collect()).toEqual([]);
  });
});

describe('privacy adapter: erase', () => {
  it('[C20] blanks the ids in every column and keeps the rows', async () => {
    await erase([A, C]);
    expect(tables.co_req_status.map((r) => r.confirmed_by)).toEqual([null, null, null]);
    expect(tables.co_evidence_link[0]).toMatchObject({ id: 'e1', added_by: '' });
    expect(tables.co_assessment[0]).toMatchObject({ id: 's1', score: 84, saved_by: '' });
    expect(tables.co_plan_item[0]?.owner_account_id).toBe(B);
    expect(tables.co_req_status).toHaveLength(3);
    expect((await collect()).map((r) => r.accountId)).toEqual([B]);
  });

  it('[C20] NULLs the nullable columns and empties the NOT NULL ones', () => {
    expect(ACCOUNT_COLUMNS.filter((c) => !c.nullable).map((c) => c.column)).toEqual(['added_by', 'saved_by']);
  });

  it('[C20] clears loadedBy and keeps the rest of the seed record', async () => {
    await setSeedState({ state: 'loaded', loadedAt: '2026-12-01T00:00:00.000Z', jobId: 'j1', loadedBy: A });
    await erase([A]);
    expect(await getSeedState()).toEqual({ state: 'loaded', loadedAt: '2026-12-01T00:00:00.000Z', jobId: 'j1', loadedBy: null });
  });

  it('[C20] leaves another account\'s seed record alone', async () => {
    await setSeedState({ state: 'loaded', loadedAt: '2026-12-01T00:00:00.000Z', jobId: 'j1', loadedBy: B });
    await erase([A]);
    expect((await getSeedState()).loadedBy).toBe(B);
  });

  it('[C20] is idempotent: a second run changes nothing', async () => {
    await erase([A]);
    const snapshot = JSON.stringify(tables);
    await erase([A]);
    expect(JSON.stringify(tables)).toBe(snapshot);
    expect(await blankAccounts([A])).toBe(0);
  });

  it('[C20] binds every id as a parameter and skips blanks and duplicates', async () => {
    await blankAccounts([A, A, '', ' ', B]);
    const updates = fakeSql.calls.filter((c) => /^UPDATE/.test(c.query));
    expect(updates).toHaveLength(ACCOUNT_COLUMNS.length);
    for (const u of updates) {
      expect(u.params).toEqual([A, B]);
      expect((u.query.match(/\?/g) ?? []).length).toBe(2);
    }
  });

  it('[C20] an empty list runs no statement', async () => {
    await erase([]);
    expect(fakeSql.calls).toEqual([]);
  });

  it('[C20] the adapter object exposes collect and erase', () => {
    expect(privacyAdapter.collect).toBe(collect);
    expect(privacyAdapter.erase).toBe(erase);
  });
});
