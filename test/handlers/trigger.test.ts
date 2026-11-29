// The issue-updated trigger (docs/design.md, Events and jobs): plan items follow their Jira work
// item. With a changelog the payload is used as is; without one the work item is read as the app.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
vi.mock('@forge/api', async () => (await import('../../src/kit/testing/api')).apiModule());
vi.mock('../../src/store/repo', async () => (await import('../services/fakeRepo')).repoModule());

import { fakeApi } from '../../src/kit/testing/api';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { db, fakeRepo } from '../services/fakeRepo';
import { onIssueUpdated } from '../../src/handlers/trigger';

const REQ = 'AC.L2-3.1.1';
const doneFields = { status: { statusCategory: { key: 'done' } }, assignee: { accountId: 'acc-9' }, duedate: '2026-12-20' };

beforeEach(async () => {
  db.reset();
  fakeKvs.reset();
  fakeApi.reset();
  await fakeRepo.upsertPlanItem({ reqId: REQ, jiraKey: 'SECFIX-41', weakness: 'w', state: 'open' });
  await fakeRepo.upsertStatus({ reqId: REQ, status: 'not_met' });
});

describe('onIssueUpdated', () => {
  it('[design 6] with a status change in the changelog, uses the payload and reads nothing', async () => {
    await onIssueUpdated({ issue: { key: 'SECFIX-41', fields: doneFields }, changelog: { items: [{ field: 'status', fieldId: 'status' }] } });
    expect(fakeApi.requests).toHaveLength(0);
    expect((await fakeRepo.listPlanItems())[0]).toMatchObject({ state: 'done', ownerAccountId: 'acc-9', dueDate: '2026-12-20' });
    expect(db.statuses.get(REQ)).toMatchObject({ status: 'not_met', readyToConfirm: true });
  });

  it('[design 6] without a changelog, reads the work item as the app', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\/SECFIX-41\?/, () => ({ status: 200, body: { key: 'SECFIX-41', fields: doneFields } }));
    await onIssueUpdated({ issue: { key: 'SECFIX-41' } });
    const calls = fakeApi.find('GET', /SECFIX-41/);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.as).toBe('app');
    expect((await fakeRepo.listPlanItems())[0]!.state).toBe('done');
    expect(db.statuses.get(REQ)!.status).toBe('not_met');
  });

  it('[ours] a changelog that touches no watched field writes nothing', async () => {
    db.writes = [];
    await onIssueUpdated({ issue: { key: 'SECFIX-41', fields: doneFields }, changelog: { items: [{ field: 'labels', fieldId: 'labels' }] } });
    expect(db.writes).toHaveLength(0);
    expect(fakeApi.requests).toHaveLength(0);
  });

  it('[design 6] a work item Pass Muster does not know is ignored', async () => {
    db.writes = [];
    await onIssueUpdated({ issue: { key: 'OTHER-1', fields: doneFields }, changelog: { items: [{ field: 'status' }] } });
    expect(db.writes).toHaveLength(0);
    expect(fakeApi.requests).toHaveLength(0);
  });

  it('[ours] a changelog without status fields in the payload falls back to a read', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\/SECFIX-41\?/, () => ({ status: 200, body: { key: 'SECFIX-41', fields: doneFields } }));
    await onIssueUpdated({ issue: { key: 'SECFIX-41', fields: {} }, changelog: { items: [{ field: 'assignee' }] } });
    expect(fakeApi.find('GET', /SECFIX-41/)).toHaveLength(1);
    expect((await fakeRepo.listPlanItems())[0]!.ownerAccountId).toBe('acc-9');
  });

  it('[ours] never throws; a failed read is logged and dropped', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\//, () => ({ status: 500 }));
    await expect(onIssueUpdated({ issue: { key: 'SECFIX-41' } })).resolves.toBeUndefined();
    await expect(onIssueUpdated({} as never)).resolves.toBeUndefined();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
});
