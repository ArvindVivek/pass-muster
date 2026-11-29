// The Board view (docs/design.md section 5, getBoard): built from the store only, no Jira calls.
// The sample company reads 84 with 6 weak points with AI off, as the demo script says.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
vi.mock('@forge/api', async () => (await import('../../src/kit/testing/api')).apiModule());
vi.mock('../../src/store/repo', async () => (await import('./fakeRepo')).repoModule());

import { fakeApi } from '../../src/kit/testing/api';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { db, fakeRepo, seedLikeTheJob } from './fakeRepo';
import { boardFrom, buildBoard, evidenceUrl, loadBoardData } from '../../src/services/board';
import { WHY_DRAFT, WHY_NO_EVIDENCE } from '../../src/services/evidence';
import { updateSettings } from '../../src/store/settings';
import { SAMPLE_GAPS } from '../../src/seed/sampleCompany';

const SEED_DAY = '2026-11-28';

beforeEach(async () => {
  db.reset();
  fakeKvs.reset();
  fakeApi.reset();
  await seedLikeTheJob('acc-owner', SEED_DAY);
  await updateSettings({ projectKey: 'SECFIX', aiOn: false });
});

describe('the seeded board', () => {
  it('[design 9] scores 84 with 6 weak points with AI off', async () => {
    const board = await buildBoard();
    expect(board.score.score).toBe(84);
    expect(board.weak.points).toBe(6);
    expect(board.rows).toHaveLength(110);
    expect(board.aiOn).toBe(false);
    expect(fakeApi.requests).toHaveLength(0);
  });

  it('[design 9] the weak points are the draft page and one requirement with no link', async () => {
    const board = await buildBoard();
    const whys = new Set(board.weak.items.map((i) => i.why));
    expect(whys).toEqual(new Set([WHY_DRAFT, WHY_NO_EVIDENCE]));
    const draftRow = board.rows.find((r) => r.flags.includes('draft'))!;
    expect(draftRow.reason).toBe('The title starts with DRAFT.');
    expect(draftRow.readyToConfirm).toBe(false);
  });

  it('[design 5] each gap row carries its open fix work item key', async () => {
    const board = await buildBoard();
    for (const gap of SAMPLE_GAPS) {
      const row = board.rows.find((r) => r.id === gap.reqId)!;
      expect(row.status).toBe('not_met');
      expect(row.jiraKey).toMatch(/^SECFIX-\d+$/);
    }
  });

  it('[ours] links open inside the site: Jira by /browse/, Confluence by page id, URLs as pasted', () => {
    expect(evidenceUrl('jira_issue', 'SECEV-1')).toBe('/browse/SECEV-1');
    expect(evidenceUrl('confluence_page', '42')).toBe('/wiki/pages/viewpage.action?pageId=42');
    expect(evidenceUrl('url', 'https://example.com/a')).toBe('https://example.com/a');
  });

  it('[design 4] a proposed link does not count as evidence until a person confirms it', async () => {
    const met = (await fakeRepo.listStatuses()).find((s) => s.status === 'met')!;
    const before = boardFrom(await loadBoardData(), SEED_DAY).weak.points;
    for (const l of await fakeRepo.listEvidence(met.reqId)) await fakeRepo.removeEvidence(l.id);
    await fakeRepo.addEvidence({ reqId: met.reqId, kind: 'url', ref: 'https://e.com', title: 'e', addedBy: 'ai', state: 'proposed' });
    const after = boardFrom(await loadBoardData(), SEED_DAY);
    expect(after.weak.points).toBeGreaterThan(before);
    expect(after.rows.find((r) => r.id === met.reqId)!.evidence).toHaveLength(0);
  });

  it('[design 4] the ready hint shows only when the status is not already Met', async () => {
    const gap = SAMPLE_GAPS[0]!;
    const st = (await fakeRepo.listStatuses()).find((s) => s.reqId === gap.reqId)!;
    await fakeRepo.upsertStatus({ ...st, readyToConfirm: true });
    const board = await buildBoard();
    expect(board.rows.find((r) => r.id === gap.reqId)!.readyToConfirm).toBe(true);
    expect(board.score.score).toBe(84);
  });
});
