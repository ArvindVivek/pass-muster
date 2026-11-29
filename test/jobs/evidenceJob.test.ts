// The co.evidence job (docs/design.md sections 2 and 7) on in-memory fakes: the store and the
// settings are FakeTable fakes, the kit's getLlm hands out a fake provider, and the fetchers are
// spies. The steps run in order the way the kit runner does, passing the state along.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JobStepContext, LlmProvider, LlmRequest, LlmResult } from '../../src/kit/types';
import type { EvidenceCheckRow, EvidenceLinkRow, StatusRow } from '../../src/store/repo';
import { FakeTable } from '../../src/kit/testing/sql';

const db = vi.hoisted(() => ({
  statuses: [] as StatusRow[],
  links: [] as EvidenceLinkRow[],
  checks: null as unknown as FakeTable<EvidenceCheckRow & Record<string, unknown>>,
  aiOn: true,
  provider: null as unknown as LlmProvider,
}));

vi.mock('../../src/store/repo', () => ({
  listStatuses: async () => db.statuses.map((s) => ({ ...s })),
  listEvidence: async () => db.links.map((l) => ({ ...l })),
  listChecks: async () => db.checks.select(),
  upsertCheck: async (input: Omit<EvidenceCheckRow, 'id' | 'checkedAt'>) => {
    const same = (r: EvidenceCheckRow) => r.reqId === input.reqId && r.evidenceId === input.evidenceId;
    const row = { ...input, checkedAt: new Date().toISOString() };
    if (db.checks.update(same, row) === 0) db.checks.insert({ ...row, id: `ck-${db.checks.rows.length + 1}` });
  },
}));
vi.mock('../../src/store/settings', () => ({
  getSettings: async () => ({ projectKey: 'SECFIX', aiOn: db.aiOn, confluenceSpaceKey: null, hasConfluence: true }),
}));
vi.mock('../../src/kit', () => ({ getLlm: () => db.provider }));

import { evidenceInputHash } from '../../src/ai/prompts/evidence';
import { getRequirement, requirements } from '../../src/engine/table';
import {
  evidenceJobSteps,
  MAX_PAIRS_PER_RUN,
  type EvidenceJobState,
  type EvidencePayload,
} from '../../src/jobs/evidenceJob';
import type { EvidenceText, EvidenceTextFetchers } from '../../src/services/evidenceText';

const GOOD = 'Dana Ortiz reviews every account each quarter. Old accounts are removed the same day.';
const QUOTE = 'Dana Ortiz reviews every account each quarter.';

let pages: Record<string, EvidenceText | Error>;
let calls: LlmRequest[];
let answer: (r: LlmRequest) => LlmResult<unknown>;

const fetchers = {
  getPageText: vi.fn(async (id: string) => {
    const p = pages[id];
    if (!p) throw new Error(`no page ${id}`);
    if (p instanceof Error) throw p;
    return p;
  }),
  getIssueText: vi.fn(async (key: string) => {
    const p = pages[key];
    if (!p || p instanceof Error) throw p ?? new Error('no issue');
    return p;
  }),
} satisfies EvidenceTextFetchers;

const page = (title: string, text = GOOD, status = 'current', labels: string[] = []): EvidenceText => ({ title, status, labels, text });

function met(reqId: string): StatusRow {
  return { reqId, status: 'met', partial: 'none', readyToConfirm: false, confirmedBy: 'acc', confirmedAt: null, note: null, seedTag: null, updatedAt: '2026-11-01T00:00:00.000Z' };
}

function linkRow(reqId: string, id: string, kind: EvidenceLinkRow['kind'] = 'confluence_page', state: EvidenceLinkRow['state'] = 'confirmed'): EvidenceLinkRow {
  return { id, reqId, kind, ref: `ref-${id}`, title: id, state, addedBy: 'acc', addedAt: '2026-11-01T00:00:00.000Z', seedTag: null };
}

/** Adds a Met requirement with one confirmed link to a page. */
function pair(reqId: string, id: string, text: EvidenceText | Error = page(`Page ${id}`)): void {
  if (!db.statuses.some((s) => s.reqId === reqId)) db.statuses.push(met(reqId));
  db.links.push(linkRow(reqId, id));
  pages[`ref-${id}`] = text;
}

const onTopic = (): LlmResult<unknown> => ({
  ok: true,
  data: { verdict: 'on_topic', quote: QUOTE, reason: 'Names who and how often.' },
  usage: { provider: 'claude', model: 'm', tokensIn: 1, tokensOut: 1, costUsd: 0, cached: false, ms: 1 },
});

interface Run { state: EvidenceJobState; progress: string[] }

/**
 * Runs steps [from, to) the way the kit runner does, starting from `state`. By default it stops
 * before the last step (finish), which empties the pairs, so tests can read what was checked.
 */
async function runSteps(payload: EvidencePayload = {}, state?: EvidenceJobState, from = 0, to?: number): Promise<Run> {
  const steps = evidenceJobSteps(fetchers);
  const progress: string[] = [];
  let s = state;
  for (let i = from; i < (to ?? steps.length - 1); i++) {
    const ctx: JobStepContext<EvidencePayload, EvidenceJobState> = {
      jobId: 'job-1', payload, state: s, step: i, attempt: 1,
      progress: async (m) => { progress.push(m); },
    };
    s = await (steps[i] as (typeof steps)[number]).run(ctx);
  }
  return { state: s as EvidenceJobState, progress };
}

const rowFor = (evidenceId: string) => db.checks.rows.find((r) => r.evidenceId === evidenceId);

beforeEach(() => {
  db.statuses = [];
  db.links = [];
  db.checks = new FakeTable('co_evidence_check', [['reqId', 'evidenceId']]);
  db.aiOn = true;
  pages = {};
  calls = [];
  answer = onTopic;
  db.provider = { generateJSON: async <T>(r: LlmRequest) => { calls.push(r); return answer(r) as LlmResult<T>; } };
  fetchers.getPageText.mockClear();
  fetchers.getIssueText.mockClear();
});

describe('evidence job', () => {
  it('[design 7] checks each pair and saves the verdict with the input hash', async () => {
    pair('AC.L2-3.1.1', 'e1');
    pair('AC.L2-3.1.2', 'e2');
    const { progress } = await runSteps();
    expect(calls).toHaveLength(2);
    expect(rowFor('e1')).toMatchObject({
      reqId: 'AC.L2-3.1.1', verdict: 'on_topic', quote: QUOTE, flagDraft: false, failed: false,
      inputHash: evidenceInputHash('AC.L2-3.1.1', GOOD),
    });
    expect(progress).toContain('Checking evidence: 2 of 2.');
    expect(calls[0]?.job).toBe('co.evidence');
  });

  it('[design 7] drafts skip AI and get a draft row with no verdict', async () => {
    pair('AT.L2-3.2.1', 'draft', page('DRAFT Security training policy'));
    pair('AC.L2-3.1.1', 'good');
    await runSteps();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.user).toContain('AC.L2-3.1.1');
    expect(rowFor('draft')).toMatchObject({ flagDraft: true, verdict: null, failed: false, inputHash: evidenceInputHash('AT.L2-3.2.1', GOOD) });
  });

  it('[design 7] URL links are never fetched and never checked', async () => {
    db.statuses.push(met('AC.L2-3.1.1'));
    db.links.push(linkRow('AC.L2-3.1.1', 'u1', 'url'));
    const { state } = await runSteps();
    expect(fetchers.getPageText).not.toHaveBeenCalled();
    expect(fetchers.getIssueText).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
    expect(state.pairs).toEqual([]);
    expect(db.checks.rows).toEqual([]);
  });

  it('[design 7] only confirmed links of Met-family requirements are pairs; Jira items use the issue reader', async () => {
    db.statuses.push(met('AC.L2-3.1.1'), { ...met('AC.L2-3.1.2'), status: 'na' }, { ...met('AC.L2-3.1.3'), status: 'not_met' });
    db.links.push(
      linkRow('AC.L2-3.1.1', 'jira', 'jira_issue'),
      linkRow('AC.L2-3.1.1', 'prop', 'confluence_page', 'proposed'),
      linkRow('AC.L2-3.1.2', 'na'),
      linkRow('AC.L2-3.1.3', 'notmet'),
    );
    pages['ref-jira'] = page('Account review', GOOD, 'In Progress');
    const { state } = await runSteps();
    expect(state.pairs.map((p) => p.evidenceId)).toEqual(['jira']);
    expect(fetchers.getIssueText).toHaveBeenCalledWith('ref-jira');
    expect(rowFor('jira')).toMatchObject({ verdict: 'on_topic', flagDraft: false });
    expect(calls[0]?.user).toContain('kind="jira"');
  });

  it('[design 7] cap_reached stops AI for the rest of the run and keeps the code flags', async () => {
    pair('AT.L2-3.2.1', 'draft', page('Training', GOOD, 'current', ['draft']));
    for (let i = 1; i <= 20; i++) pair(requirements()[i + 10]?.id as string, `e${i}`);
    answer = () => ({ ok: false, reason: 'cap_reached' });
    const { state, progress } = await runSteps();
    expect(state.aiStopped).toBe('cap_reached');
    // At most the four calls already in flight; none after the cap.
    expect(calls.length).toBeLessThanOrEqual(4);
    expect(db.checks.rows).toHaveLength(1);
    expect(rowFor('draft')).toMatchObject({ flagDraft: true, verdict: null });
    expect(progress.some((m) => m.includes("today's AI limit is reached"))).toBe(true);
  });

  it('[design 7] refused, invalid_output, timeout and provider_error set failed with no verdict', async () => {
    const reasons = ['refused', 'invalid_output', 'timeout', 'provider_error'] as const;
    reasons.forEach((_, i) => pair(requirements()[i]?.id as string, `e${i}`));
    answer = (r) => ({ ok: false, reason: reasons[reasons.findIndex((_, i) => r.user.includes(`id="${requirements()[i]?.id}"`))] ?? 'refused' });
    await runSteps();
    expect(db.checks.rows).toHaveLength(4);
    for (const row of db.checks.rows) expect(row).toMatchObject({ failed: true, verdict: null, flagDraft: false });
  });

  it('[design 7] AI off in Setup: no calls and no AI rows, but drafts are still flagged', async () => {
    db.aiOn = false;
    pair('AT.L2-3.2.1', 'draft', page('DRAFT Security training policy'));
    pair('AC.L2-3.1.1', 'good');
    const { state } = await runSteps();
    expect(calls).toHaveLength(0);
    expect(state.aiStopped).toBe('ai_off');
    expect(db.checks.rows.map((r) => r.evidenceId)).toEqual(['draft']);
  });

  it('[design 7] a page published after a draft run loses its draft flag, even with AI off', async () => {
    pair('AT.L2-3.2.1', 'draft', page('DRAFT Security training policy'));
    await runSteps();
    expect(rowFor('draft')).toMatchObject({ flagDraft: true });
    db.aiOn = false;
    pages['ref-draft'] = page('Security training policy');
    await runSteps();
    expect(calls).toHaveLength(0);
    expect(rowFor('draft')).toMatchObject({ flagDraft: false, failed: false, verdict: null });
    expect(db.checks.rows).toHaveLength(1);
  });

  it('[design 7] an ai_off result writes no row', async () => {
    pair('AC.L2-3.1.1', 'good');
    answer = () => ({ ok: false, reason: 'ai_off' });
    await runSteps();
    expect(db.checks.rows).toEqual([]);
  });

  it('[design 7] one unreadable page fails only its own pair', async () => {
    pair('AC.L2-3.1.1', 'bad', new Error('403'));
    pair('AC.L2-3.1.2', 'good');
    await runSteps();
    expect(rowFor('bad')).toMatchObject({ failed: true, verdict: null });
    expect(rowFor('good')).toMatchObject({ failed: false, verdict: 'on_topic' });
  });

  it('[design 7] a cache hit makes no call: a second run with the same text asks nothing', async () => {
    pair('AC.L2-3.1.1', 'e1');
    pair('AC.L2-3.1.2', 'e2');
    await runSteps();
    expect(calls).toHaveLength(2);
    await runSteps();
    expect(calls).toHaveLength(2);
    // An edited page re-checks only its own pair.
    pages['ref-e1'] = page('Page e1', `${GOOD} Reviews are logged.`);
    await runSteps();
    expect(calls).toHaveLength(3);
    expect(calls[2]?.user).toContain('AC.L2-3.1.1');
  });

  it('[design 2] a rerun of the same step makes no duplicate rows', async () => {
    pair('AT.L2-3.2.1', 'draft', page('DRAFT Security training policy'));
    pair('AC.L2-3.1.1', 'good');
    pair('AC.L2-3.1.2', 'bad', new Error('gone'));
    const listed = await runSteps({}, undefined, 0, 1);
    const flagged = await runSteps({}, listed.state, 1, 2);
    await runSteps({}, listed.state, 1, 2);   // step 2 again, as after a crash
    await runSteps({}, flagged.state, 2, 3);
    await runSteps({}, flagged.state, 2, 3);  // the first AI step again
    expect(db.checks.rows).toHaveLength(3);
    expect(calls).toHaveLength(1);
  });

  it('[design 7] "Check one" checks only that requirement', async () => {
    pair('AC.L2-3.1.1', 'e1');
    pair('AC.L2-3.1.2', 'e2');
    const { state } = await runSteps({ reqIds: ['AC.L2-3.1.2'] });
    expect(state.pairs.map((p) => p.reqId)).toEqual(['AC.L2-3.1.2']);
    expect(db.checks.rows.map((r) => r.evidenceId)).toEqual(['e2']);
  });

  it('[design 7] above MAX_PAIRS_PER_RUN the first 120 by points are checked, and progress says so', async () => {
    expect(MAX_PAIRS_PER_RUN).toBe(120);
    for (const r of requirements()) pair(r.id, `a-${r.id}`);
    for (const r of requirements().slice(0, 30)) pair(r.id, `b-${r.id}`);
    const { state, progress } = await runSteps();
    expect(state.found).toBe(140);
    expect(state.pairs).toHaveLength(120);
    const pts = state.pairs.map((p) => getRequirement(p.reqId)?.points ?? 0);
    expect(pts).toEqual([...pts].sort((a, b) => b - a));
    const cut = Math.min(...pts);
    const leftOut = db.links.filter((l) => !state.pairs.some((p) => p.evidenceId === l.id));
    expect(leftOut.every((l) => (getRequirement(l.reqId)?.points ?? 0) <= cut)).toBe(true);
    expect(calls).toHaveLength(120);
    expect(db.checks.rows).toHaveLength(120);
    expect(progress).toContain('Checking evidence: 24 of 120. Only the 120 highest-point pairs of 140 are checked in one run.');
  });

  it('[design 7] job state holds ids and hashes, never the page text', async () => {
    pair('AC.L2-3.1.1', 'e1');
    const { state } = await runSteps();
    expect(JSON.stringify(state)).not.toContain('Dana Ortiz');
  });

  it('[ours] the finished state that kit.getJob shows holds counts only: no ids, refs or hashes', async () => {
    pair('AT.L2-3.2.1', 'draft', page('DRAFT Security training policy'));
    pair('AC.L2-3.1.1', 'e1');
    pair('AC.L2-3.1.2', 'e2');
    const steps = evidenceJobSteps(fetchers);
    const { state } = await runSteps({}, undefined, 0, steps.length);
    expect(steps.at(-1)?.name).toBe('Finishing');
    expect(state).toEqual({ pairs: [], forAi: [], found: 3, aiStopped: null, summary: { listed: 3, sentToAi: 2 } });
    const text = JSON.stringify(state);
    for (const leak of ['AC.L2-3.1.1', 'AT.L2-3.2.1', 'e1', 'ref-', 'Dana Ortiz', evidenceInputHash('AC.L2-3.1.1', GOOD)]) {
      expect(text).not.toContain(leak);
    }
    expect(calls).toHaveLength(2);
  });
});
