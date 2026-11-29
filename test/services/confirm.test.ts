// Status changes and evidence links (docs/design.md section 4): a raise records who and when, a
// lower applies at once, the ready hint never changes a status, URLs are never fetched.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
vi.mock('@forge/api', async () => (await import('../../src/kit/testing/api')).apiModule());
vi.mock('../../src/store/repo', async () => (await import('./fakeRepo')).repoModule());

import { fakeApi } from '../../src/kit/testing/api';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { db, fakeRepo } from './fakeRepo';
import { confirmReady, linkEvidence, setStatus, unlinkEvidence } from '../../src/services/confirm';
import { CallError } from '../../src/services/access';
import { buildBoard } from '../../src/services/board';
import { updateSettings } from '../../src/store/settings';

const REQ = 'AC.L2-3.1.1';
const NOW = new Date('2026-11-28T15:30:00.000Z');

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'none';
  } catch (e) {
    return e instanceof CallError ? e.code : 'other';
  }
}

beforeEach(async () => {
  db.reset();
  fakeKvs.reset();
  fakeApi.reset();
  await updateSettings({ projectKey: 'SECFIX' });
});

describe('the confirm flow', () => {
  it('[design 4] a raise to Met records who and when, and clears the ready hint', async () => {
    await fakeRepo.upsertStatus({ reqId: REQ, status: 'not_met', readyToConfirm: true, seedTag: 'pass-muster-sample' });
    await setStatus('acc-7', { reqId: REQ, status: 'met' }, NOW);
    expect(db.statuses.get(REQ)).toMatchObject({
      status: 'met', confirmedBy: 'acc-7', confirmedAt: '2026-11-28T15:30:00.000Z', readyToConfirm: false, seedTag: 'pass-muster-sample',
    });
  });

  it('[design 4] not applicable is a raise too, and needs a note', async () => {
    expect(await codeOf(setStatus('acc-7', { reqId: REQ, status: 'na' }, NOW))).toBe('BAD_INPUT');
    await setStatus('acc-7', { reqId: REQ, status: 'na', note: 'No wireless on site.' }, NOW);
    expect(db.statuses.get(REQ)).toMatchObject({ status: 'na', confirmedBy: 'acc-7', note: 'No wireless on site.' });
  });

  it('[design 4] a lower applies at once and clears who confirmed', async () => {
    await setStatus('acc-7', { reqId: REQ, status: 'met' }, NOW);
    await setStatus('acc-8', { reqId: REQ, status: 'not_met' }, NOW);
    expect(db.statuses.get(REQ)).toMatchObject({ status: 'not_met', confirmedBy: null, confirmedAt: null });
    expect((await buildBoard()).rows.find((r) => r.id === REQ)!.status).toBe('not_met');
  });

  it('[design 4] the ready hint never changes a status by itself', async () => {
    await fakeRepo.upsertStatus({ reqId: REQ, status: 'not_met', readyToConfirm: true });
    const board = await buildBoard();
    const row = board.rows.find((r) => r.id === REQ)!;
    expect(row.status).toBe('not_met');
    expect(row.readyToConfirm).toBe(true);
    expect(db.statuses.get(REQ)!.status).toBe('not_met');
  });

  it('[design 4] confirmReady is a recorded raise to Met', async () => {
    await fakeRepo.upsertStatus({ reqId: REQ, status: 'not_met', readyToConfirm: true });
    await confirmReady('acc-7', { reqId: REQ }, NOW);
    expect(db.statuses.get(REQ)).toMatchObject({ status: 'met', confirmedBy: 'acc-7', readyToConfirm: false });
  });

  it('[design 4] partial credit only for its own requirement, and only when not met', async () => {
    expect(await codeOf(setStatus('a', { reqId: REQ, status: 'not_met', partial: 'mfa_remote_privileged' }))).toBe('BAD_INPUT');
    expect(await codeOf(setStatus('a', { reqId: 'IA.L2-3.5.3', status: 'met', partial: 'mfa_remote_privileged' }))).toBe('BAD_INPUT');
    await setStatus('a', { reqId: 'IA.L2-3.5.3', status: 'not_met', partial: 'mfa_remote_privileged' });
    expect(db.statuses.get('IA.L2-3.5.3')!.partial).toBe('mfa_remote_privileged');
  });

  it('[ours] unknown requirements, statuses and long notes are refused', async () => {
    expect(await codeOf(setStatus('a', { reqId: 'XX.L2-9.9.9', status: 'met' }))).toBe('NOT_FOUND');
    expect(await codeOf(setStatus('a', { reqId: REQ, status: 'done' }))).toBe('BAD_INPUT');
    expect(await codeOf(setStatus('a', { reqId: REQ, status: 'not_met', note: 'x'.repeat(1001) }))).toBe('BAD_INPUT');
    expect(db.statuses.size).toBe(0);
  });

  it('[ours] a bad evidence link with a status change changes nothing', async () => {
    expect(await codeOf(setStatus('a', { reqId: REQ, status: 'met', evidence: { kind: 'url', ref: 'not a link' } }))).toBe('BAD_INPUT');
    expect(db.statuses.size).toBe(0);
  });
});

describe('evidence links', () => {
  it('[design 6] a URL is stored as pasted and never fetched', async () => {
    await linkEvidence('acc-7', REQ, { kind: 'url', ref: 'https://intranet.example.com/policies/access' });
    expect(fakeApi.requests).toHaveLength(0);
    expect([...db.links.values()][0]).toMatchObject({ kind: 'url', ref: 'https://intranet.example.com/policies/access', title: 'intranet.example.com/policies/access', addedBy: 'acc-7', state: 'confirmed' });
  });

  it('[ours] only http and https links are taken', async () => {
    expect(await codeOf(linkEvidence('a', REQ, { kind: 'url', ref: 'javascript:alert(1)' }))).toBe('BAD_INPUT');
  });

  it('[design 6] a Jira work item is read as the user for its title', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\/SECEV-4\?/, () => ({ status: 200, body: { fields: { summary: 'Badge log', labels: [], status: { name: 'Done' } } } }));
    await linkEvidence('acc-7', REQ, { kind: 'jira_issue', ref: 'https://x.atlassian.net/browse/secev-4' });
    expect(fakeApi.requests[0]!.as).toBe('user');
    expect([...db.links.values()][0]).toMatchObject({ kind: 'jira_issue', ref: 'SECEV-4', title: 'SECEV-4 Badge log' });
  });

  it('[design 6] a Confluence page the user cannot open is refused plainly', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fakeApi.on('GET', /^\/wiki\/api\/v2\/pages\//, () => ({ status: 403 }));
    expect(await codeOf(linkEvidence('a', REQ, { kind: 'confluence_page', ref: '123' }))).toBe('NOT_FOUND');
    expect(db.links.size).toBe(0);
    vi.restoreAllMocks();
  });

  it('[ours] a site without Confluence refuses page links before any call', async () => {
    await updateSettings({ hasConfluence: false });
    expect(await codeOf(linkEvidence('a', REQ, { kind: 'confluence_page', ref: '123' }))).toBe('BAD_INPUT');
    expect(fakeApi.requests).toHaveLength(0);
  });

  it('[ours] linking the same thing twice keeps one link', async () => {
    await linkEvidence('a', REQ, { kind: 'url', ref: 'https://e.com/a' });
    await linkEvidence('a', REQ, { kind: 'url', ref: 'https://e.com/a' });
    expect(db.links.size).toBe(1);
  });

  it('[ours] removing a link that is gone is NOT_FOUND', async () => {
    const link = await fakeRepo.addEvidence({ reqId: REQ, kind: 'url', ref: 'https://e.com', title: 'e', addedBy: 'a' });
    await unlinkEvidence(link.id);
    expect(await codeOf(unlinkEvidence(link.id))).toBe('NOT_FOUND');
  });
});
