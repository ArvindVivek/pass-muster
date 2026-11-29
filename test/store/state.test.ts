import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/sql', async () => (await import('../../src/kit/testing/sql')).sqlModule());
vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());

import { fakeSql } from '../../src/kit/testing/sql';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { loadEngineState } from '../../src/store/state';
import * as settings from '../../src/store/settings';
import { computeScore } from '../../src/engine/score';

beforeEach(() => {
  fakeSql.reset();
  fakeKvs.reset();
});

describe('store state loader', () => {
  it('[design 4] loadEngineState makes one query per table and maps rows into EngineState', async () => {
    fakeSql.on(/FROM co_req_status/, () => ({
      rows: [
        { req_id: 'AC.L2-3.1.1', status: 'met', partial: 'none', ready_to_confirm: 0, confirmed_by: 'u1',
          confirmed_at: '2026-11-27 10:00:00', note: null, seed_tag: null, updated_at: '2026-11-27 10:00:00' },
        { req_id: 'SC.L2-3.13.11', status: 'not_met', partial: 'encryption_not_fips', ready_to_confirm: 0,
          confirmed_by: null, confirmed_at: null, note: null, seed_tag: null, updated_at: '2026-11-27 10:00:00' },
      ],
    }));
    fakeSql.on(/FROM co_plan_item/, () => ({
      rows: [{ id: 'p1', req_id: 'SC.L2-3.13.11', jira_key: 'CO-1', weakness: 'w', milestone: null,
        owner_account_id: 'u2', due_date: '2027-03-01', state: 'open', seed_tag: null, updated_at: '2026-11-27 10:00:00' }],
    }));
    const state = await loadEngineState();
    expect(fakeSql.calls.map((c) => c.query.match(/FROM (\w+)/)?.[1]).sort()).toEqual(['co_plan_item', 'co_req_status']);
    expect(state).toEqual({
      statuses: {
        'AC.L2-3.1.1': { reqId: 'AC.L2-3.1.1', status: 'met', partial: 'none' },
        'SC.L2-3.13.11': { reqId: 'SC.L2-3.13.11', status: 'not_met', partial: 'encryption_not_fips' },
      },
      planItems: [{ reqId: 'SC.L2-3.13.11', jiraKey: 'CO-1', ownerAccountId: 'u2', dueDate: '2027-03-01', state: 'open' }],
    });
  });

  it('[ours] an empty store loads as all not_assessed, and the engine scores it at the floor', async () => {
    const state = await loadEngineState();
    expect(state).toEqual({ statuses: {}, planItems: [] });
    expect(computeScore(state)).toMatchObject({ score: -203, floor: -203 });
  });
});

describe('store settings (KVS)', () => {
  it('[design 4] settings default to no project, AI on and Confluence unknown', async () => {
    expect(await settings.getSettings()).toEqual({ projectKey: null, aiOn: true, confluenceSpaceKey: null, hasConfluence: null });
  });

  it('[ours] updateSettings merges, so one Setup field never wipes another', async () => {
    await settings.updateSettings({ projectKey: 'CO' });
    await settings.updateSettings({ aiOn: false });
    expect(await settings.getSettings()).toEqual({ projectKey: 'CO', aiOn: false, confluenceSpaceKey: null, hasConfluence: null });
    expect(fakeKvs.peek(settings.SETTINGS_KEY)?.value).toMatchObject({ projectKey: 'CO', aiOn: false });
  });

  it('[ours] the conditional date round-trips, clears, and refuses a malformed value', async () => {
    expect(await settings.getConditionalDate()).toBeNull();
    await settings.setConditionalDate('2027-05-30');
    expect(await settings.getConditionalDate()).toBe('2027-05-30');
    await expect(settings.setConditionalDate('May 30')).rejects.toThrow(/YYYY-MM-DD/);
    await settings.setConditionalDate(null);
    expect(await settings.getConditionalDate()).toBeNull();
  });

  it('[ours] seed state defaults to none and stores what it is given', async () => {
    expect(await settings.getSeedState()).toEqual({ state: 'none', loadedAt: null, jobId: null });
    await settings.setSeedState({ state: 'loaded', loadedAt: '2026-11-28T00:00:00.000Z', jobId: 'j1' });
    expect((await settings.getSeedState()).state).toBe('loaded');
  });
});
