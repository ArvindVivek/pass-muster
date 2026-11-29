// Recheck, the shared Jira-to-plan update, and the Plan view (docs/design.md sections 2 and 6).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
vi.mock('@forge/api', async () => (await import('../../src/kit/testing/api')).apiModule());
vi.mock('../../src/store/repo', async () => (await import('./fakeRepo')).repoModule());

import { fakeApi, type FakeRequest } from '../../src/kit/testing/api';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { db, fakeRepo, seedLikeTheJob } from './fakeRepo';
import { applyIssueStates, buildPlanView, OWNER_UNKNOWN, RECHECK_MAX_KEYS, recheck, recheckKeys, sampleOwnerName } from '../../src/services/plan';
import { buildBoard } from '../../src/services/board';
import { setConditionalDate, setSeedState } from '../../src/store/settings';
import { SAMPLE_GAPS, SAMPLE_PEOPLE, SEED_TAG } from '../../src/seed/sampleCompany';
import type { PlanItemRow } from '../../src/store/repo';

/** Answers the JQL search: every key in `done` is in the done category. */
function jiraSearch(done: Set<string>): void {
  fakeApi.on('POST', '/rest/api/3/search/jql', (call: FakeRequest) => {
    const jql = (call.body as { jql: string }).jql;
    const keys = jql.replace(/^key in \(|\)$/g, '').split(', ');
    return {
      status: 200,
      body: { issues: keys.map((key) => ({ key, fields: { status: { statusCategory: { key: done.has(key) ? 'done' : 'new' } }, assignee: { accountId: 'acc-owner' }, duedate: null } })) },
    };
  });
}

function item(i: number, state: 'open' | 'done' = 'open'): PlanItemRow {
  return {
    id: `p${i}`, reqId: 'AC.L2-3.1.1', jiraKey: `FIX-${i}`, weakness: 'w', milestone: null, ownerAccountId: null,
    dueDate: null, state, seedTag: null, updatedAt: '',
  };
}

beforeEach(() => {
  db.reset();
  fakeKvs.reset();
  fakeApi.reset();
});

describe('Recheck', () => {
  it('[design 2] reads all 200 keys in one JQL search, as the user', async () => {
    const items = Array.from({ length: 200 }, (_, i) => item(i + 1));
    const { keys, skipped } = recheckKeys(items);
    expect(keys).toHaveLength(200);
    expect(skipped).toBe(0);
    for (const p of items) await fakeRepo.upsertPlanItem(p);
    jiraSearch(new Set());
    await recheck();
    const calls = fakeApi.find('POST', '/rest/api/3/search/jql');
    expect(calls.length).toBeGreaterThanOrEqual(1);
    expect((calls[0]!.body as { jql: string }).jql.split(', ')).toHaveLength(200);
    expect(calls.every((c) => c.as === 'user')).toBe(true);
  });

  it('[ours] over 200 keys is capped at 200, open items first; the rest wait for the trigger', () => {
    expect(RECHECK_MAX_KEYS).toBe(200);
    const items = [...Array.from({ length: 50 }, (_, i) => item(1000 + i, 'done')), ...Array.from({ length: 230 }, (_, i) => item(i + 1))];
    const { keys, skipped } = recheckKeys(items);
    expect(keys).toHaveLength(200);
    expect(skipped).toBe(80);
    expect(keys.every((k) => Number(k.slice(4)) < 1000)).toBe(true);
  });

  it('[ours] a key on two plan items is read once', () => {
    expect(recheckKeys([item(1), { ...item(1), id: 'other' }]).keys).toEqual(['FIX-1']);
  });

  it('[design 2] a done work item closes its plan item and marks the requirement ready, never Met', async () => {
    await seedLikeTheJob('acc-owner', '2026-11-28');
    const gap = SAMPLE_GAPS[0]!;
    const key = (await fakeRepo.listPlanItems(gap.reqId))[0]!.jiraKey!;
    jiraSearch(new Set([key]));
    const result = await recheck();
    expect(result.ready).toBe(1);
    expect((await fakeRepo.listPlanItems(gap.reqId))[0]!.state).toBe('done');
    const st = db.statuses.get(gap.reqId)!;
    expect(st.status).toBe('not_met');
    expect(st.readyToConfirm).toBe(true);
    expect(st.partial).toBe(gap.partial);
    expect(st.seedTag).toBe('pass-muster-sample');
    expect((await buildBoard()).score.score).toBe(84);
  });

  it('[ours] Recheck twice marks ready once', async () => {
    await seedLikeTheJob('acc-owner', '2026-11-28');
    const key = (await fakeRepo.listPlanItems(SAMPLE_GAPS[0]!.reqId))[0]!.jiraKey!;
    jiraSearch(new Set([key]));
    expect((await recheck()).ready).toBe(1);
    expect((await recheck()).ready).toBe(0);
  });
});

describe('applyIssueStates', () => {
  it('[design 6] copies the owner and due date from Jira', async () => {
    await fakeRepo.upsertPlanItem(item(1));
    await applyIssueStates([{ key: 'FIX-1', done: false, ownerAccountId: 'acc-9', dueDate: '2026-12-31' }]);
    expect((await fakeRepo.listPlanItems())[0]).toMatchObject({ ownerAccountId: 'acc-9', dueDate: '2026-12-31', state: 'open', weakness: 'w' });
  });

  it('[design 4] a requirement already Met gets no ready hint', async () => {
    await fakeRepo.upsertPlanItem(item(1));
    await fakeRepo.upsertStatus({ reqId: 'AC.L2-3.1.1', status: 'met', confirmedBy: 'acc-1', confirmedAt: '2026-11-01T00:00:00Z' });
    expect(await applyIssueStates([{ key: 'FIX-1', done: true, ownerAccountId: null, dueDate: null }])).toEqual([]);
    expect(db.statuses.get('AC.L2-3.1.1')).toMatchObject({ status: 'met', readyToConfirm: false, confirmedBy: 'acc-1' });
  });

  it('[ours] a reopened work item clears the ready hint', async () => {
    await fakeRepo.upsertPlanItem(item(1, 'done'));
    await fakeRepo.upsertStatus({ reqId: 'AC.L2-3.1.1', status: 'not_met', readyToConfirm: true });
    await applyIssueStates([{ key: 'FIX-1', done: false, ownerAccountId: null, dueDate: null }]);
    expect(db.statuses.get('AC.L2-3.1.1')!.readyToConfirm).toBe(false);
    expect((await fakeRepo.listPlanItems())[0]!.state).toBe('open');
  });

  it('[ours] unknown keys write nothing', async () => {
    await fakeRepo.upsertPlanItem(item(1));
    db.writes = [];
    await applyIssueStates([{ key: 'OTHER-1', done: true, ownerAccountId: null, dueDate: null }]);
    expect(db.writes).toHaveLength(0);
  });
});

describe('the Plan view', () => {
  beforeEach(async () => {
    await seedLikeTheJob('acc-owner', '2026-11-28');
  });

  it('[design 5] shows owners by display name, read as the user', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/user\/bulk\?/, () => ({ status: 200, body: { values: [{ accountId: 'acc-owner', displayName: 'Robin Lee' }] } }));
    const view = await buildPlanView('2026-11-28');
    expect(view.items).toHaveLength(SAMPLE_GAPS.length);
    expect(view.items.every((i) => i.owner === 'Robin Lee')).toBe(true);
    expect(fakeApi.find('GET', /user\/bulk/)[0]!.as).toBe('user');
  });

  it('[ours] a sample item still assigned to the person who loaded the sample shows its sample owner, with no Jira call', async () => {
    await setSeedState({ state: 'loaded', loadedAt: '2026-11-28T09:00:00.000Z', jobId: 'j1', loadedBy: 'acc-owner' });
    fakeApi.on('GET', /^\/rest\/api\/3\/user\/bulk\?/, () => ({ status: 200, body: { values: [{ accountId: 'acc-owner', displayName: 'Robin Lee' }] } }));
    const view = await buildPlanView('2026-11-28');
    for (const g of SAMPLE_GAPS) {
      expect(view.items.find((i) => i.reqId === g.reqId)!.owner, g.reqId).toBe(SAMPLE_PEOPLE[g.owner].name);
    }
    expect(new Set(view.items.map((i) => i.owner)).size).toBe(4);
    expect(fakeApi.find('GET', /user\/bulk/)).toHaveLength(0);
  });

  it('[ours] a sample item assigned to someone else in Jira shows that person, not the sample owner', async () => {
    await setSeedState({ state: 'loaded', loadedAt: '2026-11-28T09:00:00.000Z', jobId: 'j1', loadedBy: 'acc-owner' });
    const moved = (await fakeRepo.listPlanItems()).find((p) => p.reqId === 'IA.L2-3.5.3')!;
    await applyIssueStates([{ key: moved.jiraKey!, done: false, ownerAccountId: 'acc-real', dueDate: moved.dueDate }]);
    fakeApi.on('GET', /^\/rest\/api\/3\/user\/bulk\?/, () => ({ status: 200, body: { values: [{ accountId: 'acc-real', displayName: 'Sam Rivera' }] } }));
    const view = await buildPlanView('2026-11-28');
    expect(view.items.find((i) => i.reqId === 'IA.L2-3.5.3')!.owner).toBe('Sam Rivera');
    expect(view.items.find((i) => i.reqId === 'AU.L2-3.3.1')!.owner).toBe('Dana Whitfield');
  });

  it('[ours] the sample owner is only for sample items whose assignee is still the loader', () => {
    const item = { reqId: 'IA.L2-3.5.3', ownerAccountId: 'acc-owner', seedTag: SEED_TAG };
    expect(sampleOwnerName(item, 'acc-owner')).toBe('Priya Raman');
    expect(sampleOwnerName(item, null)).toBeNull();
    expect(sampleOwnerName({ ...item, ownerAccountId: 'acc-real' }, 'acc-owner')).toBeNull();
    expect(sampleOwnerName({ ...item, ownerAccountId: null }, 'acc-owner')).toBeNull();
    expect(sampleOwnerName({ ...item, seedTag: null }, 'acc-owner')).toBeNull();
    expect(sampleOwnerName({ ...item, reqId: 'AC.L2-3.1.1' }, 'acc-owner')).toBeNull();
  });

  it('[ours] the sample plan shows what is missing and the next step for every item', async () => {
    const view = await buildPlanView('2026-11-28');
    for (const g of SAMPLE_GAPS) {
      expect(view.items.find((i) => i.reqId === g.reqId)).toMatchObject({ weakness: g.weakness, milestone: g.milestone });
    }
  });

  it('[ours] an item saved with no description shows the plain fallback, built from the requirement name', async () => {
    const first = [...db.plan.values()][0]!;
    await fakeRepo.upsertPlanItem({ ...first, weakness: '  ' });
    const view = await buildPlanView('2026-11-28');
    const shown = view.items.find((i) => i.reqId === first.reqId)!;
    expect(shown.weakness).toBe(`Not in place yet: ${shown.plainName}`);
    expect(view.items.filter((i) => i.weakness.startsWith('Not in place yet'))).toHaveLength(1);
  });

  it('[ours] when Jira cannot give names, owners still show as assigned', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fakeApi.on('GET', /^\/rest\/api\/3\/user\/bulk\?/, () => ({ status: 500 }));
    const view = await buildPlanView('2026-11-28');
    expect(view.items.every((i) => i.owner === OWNER_UNKNOWN)).toBe(true);
    vi.restoreAllMocks();
  });

  it('[design 2] no conditional date means no deadline and no severity', async () => {
    const view = await buildPlanView('2026-11-28');
    expect(view.deadline).toBeNull();
    expect(view.items.every((i) => i.severity === 'ok')).toBe(true);
  });

  it('[design 2] with a conditional date: due after the deadline blocks, due in the last 14 days warns', async () => {
    // Deadline = conditional date + 180 days. Pick a date so the seed's due dates straddle it.
    const items = await fakeRepo.listPlanItems();
    const latest = items.map((i) => i.dueDate!).sort().at(-1)!;
    const cond = new Date(Date.parse(`${latest}T00:00:00Z`) - 185 * 86_400_000).toISOString().slice(0, 10);
    await setConditionalDate(cond);
    const view = await buildPlanView('2026-11-28');
    expect(view.deadline).not.toBeNull();
    for (const i of view.items) {
      const d = i.dueDate!;
      if (d > view.deadline!) expect(i.severity, d).toBe('block');
      else if (i.severity === 'warn') expect(d <= view.deadline!).toBe(true);
    }
    expect(view.items.some((i) => i.severity === 'block')).toBe(true);
  });
});
