// Save assessment (docs/design.md section 4): a frozen snapshot that later edits never change.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
vi.mock('@forge/api', async () => (await import('../../src/kit/testing/api')).apiModule());
vi.mock('../../src/store/repo', async () => (await import('./fakeRepo')).repoModule());

import { fakeKvs } from '../../src/kit/testing/kvs';
import { db, seedLikeTheJob } from './fakeRepo';
import { saveAssessment } from '../../src/services/assessment';
import { setStatus } from '../../src/services/confirm';
import { buildBoard } from '../../src/services/board';
import { RULES_CHECKED_ON } from '../../src/engine';
import { setConditionalDate, updateSettings } from '../../src/store/settings';
import { SAMPLE_GAPS } from '../../src/seed/sampleCompany';

beforeEach(async () => {
  db.reset();
  fakeKvs.reset();
  await seedLikeTheJob('acc-owner', '2026-11-28');
  await updateSettings({ projectKey: 'SECFIX', aiOn: false });
  await setConditionalDate('2026-11-01');
});

describe('saveAssessment', () => {
  it('[design 4] stores the score, plan check, weak list, date, rules date and who saved it', async () => {
    const row = await saveAssessment('acc-7');
    expect(row).toMatchObject({ score: 84, weakPoints: 6, conditionalDate: '2026-11-01', rulesCheckedOn: RULES_CHECKED_ON, savedBy: 'acc-7' });
    expect(row.weakItems.length).toBeGreaterThan(0);
    expect(typeof row.allowed).toBe('boolean');
    expect((await buildBoard()).lastAssessment).toMatchObject({ score: 84, savedAt: row.savedAt });
  });

  it('[design 4] the snapshot stays frozen when statuses change afterward', async () => {
    const row = await saveAssessment('acc-7');
    const before = JSON.parse(JSON.stringify(db.assessments[0]));
    for (const gap of SAMPLE_GAPS.slice(0, 3)) await setStatus('acc-7', { reqId: gap.reqId, status: 'met' });
    const board = await buildBoard();
    expect(board.score.score).toBeGreaterThan(84);
    board.weak.items.push({ reqId: 'X', points: 1, why: 'x' });
    board.plan.reasons.length = 0;
    expect(JSON.parse(JSON.stringify(db.assessments[0]))).toEqual(before);
    expect(row.score).toBe(84);
  });

  it('[ours] the saved lists are copies, not the board objects', async () => {
    await saveAssessment('acc-7');
    const saved = db.writes.find((w) => w.fn === 'insertAssessment')!.input as { weakItems: unknown[] };
    const second = await buildBoard();
    expect(saved.weakItems).not.toBe(second.weak.items);
    expect(saved.weakItems).toEqual(second.weak.items);
  });
});
