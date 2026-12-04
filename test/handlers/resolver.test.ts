// The resolver (docs/design.md section 5) through its real @forge/resolver handler: identity from
// the platform's principal only, permissions per call, ApiResult envelopes, plain errors.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
// The kit's fake app context has no appAri (kit v0.1.0), and Setup builds the MCP link from it.
vi.mock('@forge/api', async () => {
  const api = await (await import('../../src/kit/testing/api')).apiModule();
  return { ...api, getAppContext: () => ({ ...api.getAppContext(), appAri: { appId: 'fake-app-id' } }) };
});
vi.mock('../../src/store/repo', async () => (await import('../services/fakeRepo')).repoModule());

const kit = vi.hoisted(() => ({
  enqueued: [] as { type: string; payload: unknown; key: string; owner: unknown }[],
  rerun: true,
  lastRanAt: null as string | null,
  // Kit calls in order, to pin that the seed's project is made before its job is queued.
  calls: [] as string[],
  tag: null as string | null,
}));
// The kit's job store, for kit.getJob: one row per id, read through the kit's own readJob seam.
const jobs = vi.hoisted(() => ({
  rows: new Map<string, { type: string; owner: string | null; status: 'running' | 'done'; message: string; state?: unknown }>(),
}));
vi.mock('../../src/kit/jobs', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  readJob: async (jobId: string) => {
    const row = jobs.rows.get(jobId);
    if (!row) return { status: { status: 'failed', step: 0, total: 0, message: 'This job was not found.' }, info: null };
    const status = { status: row.status, step: 3, total: 3, message: row.message, ...(row.state === undefined ? {} : { state: row.state }) };
    return { status, info: { jobId, type: row.type, owner: row.owner } };
  },
}));
vi.mock('../../src/kit', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  enqueue: async (type: string, payload: unknown, key: string, options?: { owner?: unknown }) => {
    kit.enqueued.push({ type, payload, key, owner: options?.owner });
    kit.calls.push(`enqueue ${type}`);
    return { jobId: `job-${kit.enqueued.length}` };
  },
  withSeedTag: async <T>(tag: string, fn: () => Promise<T>): Promise<T> => {
    kit.tag = tag;
    try { return await fn(); } finally { kit.tag = null; }
  },
  ensureProject: async (key: string, name: string, type: string) => {
    kit.calls.push(`ensureProject ${key} ${name} ${type} tag=${kit.tag}`);
    return { id: '10000', key };
  },
  lastEval: async () => (kit.lastRanAt === null ? null : {
    setId: 'co-evidence-40', n: 40, metrics: {}, labelsHash: 'h', promptHash: 'p', ranAt: kit.lastRanAt,
  }),
  canRerun: async () => kit.rerun,
  // acc-1 has an evidence check running; nobody else has anything.
  findActiveJob: async (type: string, owner: string) => {
    kit.calls.push(`findActiveJob ${type} ${owner}`);
    return type === 'co.evidence' && owner === 'acc-1' ? { jobId: 'job-live' } : null;
  },
}));

// Running the migrations needs Forge SQL; the test only counts the runs and says whether they worked.
const ready = vi.hoisted(() => ({ runs: 0, works: true }));
vi.mock('../../src/store/ready', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  migrateNow: async () => { ready.runs++; return ready.works; },
}));

import { fakeApi } from '../../src/kit/testing/api';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { db, fakeRepo, seedLikeTheJob } from '../services/fakeRepo';
import { canViewJob, evidenceDigest, handler, handlers, RESOLVER_ERROR, SETTING_UP } from '../../src/handlers/resolver';
import { CALL_PERMISSION, type ApiResult } from '../../src/contracts';
import { clearPermissionCache, NEEDS_SETUP_MESSAGE } from '../../src/services/access';
import { EVAL_LIMIT_TEXT } from '../../src/ai/budget';
import { JOB } from '../../src/jobs/register';
import { getSettings, updateSettings } from '../../src/store/settings';
import { SAMPLE_GAPS } from '../../src/seed/sampleCompany';
import pkg from '../../package.json';

type Grant = { BROWSE_PROJECTS: boolean; EDIT_ISSUES: boolean; ADMINISTER: boolean };
const VIEWER: Grant = { BROWSE_PROJECTS: true, EDIT_ISSUES: false, ADMINISTER: false };
const EDITOR: Grant = { BROWSE_PROJECTS: true, EDIT_ISSUES: true, ADMINISTER: false };
const ADMIN: Grant = { BROWSE_PROJECTS: true, EDIT_ISSUES: true, ADMINISTER: true };

function jiraSays(g: Grant): void {
  fakeApi.on('GET', /^\/rest\/api\/3\/mypermissions\?/, () => ({
    status: 200,
    body: { permissions: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { havePermission: v }])) },
  }));
}

/** One call the way Forge makes it: the principal is the only identity the resolver sees. */
async function call<T = unknown>(functionKey: string, payload: unknown = {}, accountId: string | null = 'acc-1', context: object = {}): Promise<ApiResult<T>> {
  const run = handler as unknown as (req: unknown, runtime: unknown) => Promise<ApiResult<T>>;
  return run({ call: { functionKey, payload }, context }, accountId ? { principal: { accountId } } : {});
}

beforeEach(async () => {
  db.reset();
  fakeKvs.reset();
  fakeApi.reset();
  clearPermissionCache();
  kit.enqueued = [];
  kit.calls = [];
  kit.rerun = true;
  ready.runs = 0;
  ready.works = true;
  await seedLikeTheJob('acc-owner', '2026-11-28');
  await updateSettings({ projectKey: 'SECFIX', aiOn: false });
  fakeApi.on('GET', /^\/rest\/api\/3\/project\/search\?/, () => ({ status: 200, body: { values: [{ key: 'SECFIX', name: 'Security fix plan' }] } }));
  fakeApi.on('GET', /^\/wiki\/api\/v2\/spaces\?limit=1$/, () => ({ status: 404 }));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('wiring', () => {
  it('[design 5] every call in the contract has a handler and a permission', () => {
    expect(Object.keys(handlers).sort()).toEqual(Object.keys(CALL_PERMISSION).sort());
  });

  it('[design 5] the kit resolvers are registered beside ours', async () => {
    jiraSays(VIEWER);
    // The kit's own getJob answers bare (no envelope), with a job status. Its store is not faked
    // here, so only the shape is checked.
    const r = (await call('kit.getJob', { jobId: 'nope' })) as unknown;
    expect(r).toHaveProperty('status');
    expect(r).not.toHaveProperty('ok');
    await expect(call('noSuchCall')).rejects.toThrow();
  });
});

describe('identity and permissions', () => {
  it('[design 5] a viewer reads the board: 84 and 6 weak points with AI off', async () => {
    jiraSays(VIEWER);
    const r = await call<{ score: { score: number }; weak: { points: number } }>('getBoard');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.score.score).toBe(84);
      expect(r.data.weak.points).toBe(6);
    }
  });

  it('[design 5] a viewer cannot change a status; an editor can', async () => {
    jiraSays(VIEWER);
    const gap = SAMPLE_GAPS[0]!.reqId;
    const denied = await call('setStatus', { reqId: gap, status: 'met' });
    expect(denied).toEqual({ ok: false, error: { code: 'FORBIDDEN', message: 'You need permission to edit work items in project SECFIX to change this.' } });
    clearPermissionCache();
    jiraSays(EDITOR);
    const ok = await call('setStatus', { reqId: gap, status: 'met' }, 'acc-editor');
    expect(ok.ok).toBe(true);
    expect(db.statuses.get(gap)).toMatchObject({ status: 'met', confirmedBy: 'acc-editor' });
  });

  it('[design 5] identity comes from the principal, never from the payload or the context we pass', async () => {
    jiraSays(EDITOR);
    const gap = SAMPLE_GAPS[1]!.reqId;
    await call('setStatus', { reqId: gap, status: 'met', accountId: 'acc-forged' }, 'acc-real', { accountId: 'acc-forged' });
    expect(db.statuses.get(gap)!.confirmedBy).toBe('acc-real');
  });

  it('[C21] getBoard finds the running jobs of the principal only, never of a payload or context owner', async () => {
    jiraSays(VIEWER);
    const forged = { owner: 'acc-forged', accountId: 'acc-forged' };
    const r = await call<{ running: { check: string | null; seed: string | null } }>('getBoard', forged, 'acc-1', { accountId: 'acc-forged' });
    expect(r.ok && r.data.running).toEqual({ check: 'job-live', seed: null });
    const asked = kit.calls.filter((c) => c.startsWith('findActiveJob'));
    expect(asked).toEqual([`findActiveJob ${JOB.evidence} acc-1`, `findActiveJob ${JOB.seed} acc-1`]);
    const other = await call<{ running: unknown }>('getBoard', {}, 'acc-2');
    expect(other.ok && other.data.running).toEqual({ check: null, seed: null });
  });

  it('[ours] refreshes after a change do not look for running jobs', async () => {
    jiraSays(EDITOR);
    const r = await call<{ running: unknown }>('setStatus', { reqId: SAMPLE_GAPS[1]!.reqId, status: 'met' });
    expect(r.ok && r.data.running).toEqual({ check: null, seed: null });
    expect(kit.calls.filter((c) => c.startsWith('findActiveJob'))).toEqual([]);
  });

  it('[ours] no principal is refused before any Jira call', async () => {
    const r = await call('getBoard', {}, null);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe('FORBIDDEN');
    expect(fakeApi.find('GET', /mypermissions/)).toHaveLength(0);
  });

  it('[design 5] Setup is for Jira admins only', async () => {
    jiraSays(EDITOR);
    const r = await call('saveSettings', { projectKey: 'SECFIX', aiOn: true });
    expect(r).toEqual({ ok: false, error: { code: 'FORBIDDEN', message: 'Only a Jira admin can change Setup.' } });
  });

  it('[design 5] before a project is set, non-admins are told to ask an admin', async () => {
    await updateSettings({ projectKey: null });
    jiraSays(EDITOR);
    const r = await call('getBoard');
    expect(r).toEqual({ ok: false, error: { code: 'FORBIDDEN', message: NEEDS_SETUP_MESSAGE } });
  });

  it('[design 5] getSetup is open to anyone and says whether they are an admin', async () => {
    jiraSays(VIEWER);
    const r = await call<{ isAdmin: boolean; mcpUrl: string; hasConfluence: boolean | null; projects: unknown[] }>('getSetup');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.isAdmin).toBe(false);
      expect(r.data.mcpUrl).toBe('https://mcp.atlassian.com/forge/fake-app-id');
      expect(r.data.hasConfluence).toBe(false);
      expect(r.data.projects).toEqual([{ key: 'SECFIX', name: 'Security fix plan' }]);
    }
    expect((await getSettings()).hasConfluence).toBe(false);
  });
});

describe('errors', () => {
  it('[design 5] an internal failure is a plain sentence; details go to the console', async () => {
    jiraSays(VIEWER);
    vi.spyOn(fakeRepo, 'listStatuses').mockRejectedValueOnce(new Error('SQL exploded: secret detail'));
    const r = await call('getBoard');
    expect(r).toEqual({ ok: false, error: { code: 'INTERNAL', message: RESOLVER_ERROR } });
    expect(console.error).toHaveBeenCalled();
  });

  // The shape Forge SQL gave live on a fresh install (Dec 4): the MySQL code sits on context.debug.
  const noTable = () => Object.assign(new Error('Unknown SQL execution error'), {
    code: 'SQL_EXECUTION_ERROR', context: { debug: { code: 'ER_NO_SUCH_TABLE', errno: 1146 } },
  });

  it('[ours] a fresh install creates its tables on first use and answers the same call', async () => {
    jiraSays(VIEWER);
    vi.spyOn(fakeRepo, 'listStatuses').mockRejectedValueOnce(noTable());
    const r = await call<{ score: { score: number } }>('getBoard');
    expect(ready.runs).toBe(1);
    expect(r.ok).toBe(true);
  });

  it('[ours] while the tables still are not there, the answer is NOT_READY, never an error', async () => {
    jiraSays(VIEWER);
    ready.works = false;
    vi.spyOn(fakeRepo, 'listStatuses').mockRejectedValue(noTable());
    const r = await call('getBoard');
    expect(r).toEqual({ ok: false, error: { code: 'NOT_READY', message: SETTING_UP } });
    expect(console.error).not.toHaveBeenCalled();
  });

  it('[ours] tables created but still missing after the retry is NOT_READY too', async () => {
    jiraSays(VIEWER);
    vi.spyOn(fakeRepo, 'listStatuses').mockRejectedValue(noTable());
    const r = await call('getBoard');
    expect(ready.runs).toBe(1);
    expect(r).toEqual({ ok: false, error: { code: 'NOT_READY', message: SETTING_UP } });
  });

  it('[ours] any other failure never runs the migrations', async () => {
    jiraSays(VIEWER);
    vi.spyOn(fakeRepo, 'listStatuses').mockRejectedValueOnce(new Error('SQL exploded'));
    await call('getBoard');
    expect(ready.runs).toBe(0);
  });

  it('[ours] bad input is BAD_INPUT with a plain message', async () => {
    jiraSays(ADMIN);
    const r = await call('setConditionalDate', { date: 'soon' });
    expect(r).toEqual({ ok: false, error: { code: 'BAD_INPUT', message: 'Use a date like 2026-12-01.' } });
  });
});

describe('the calls', () => {
  beforeEach(() => jiraSays(ADMIN));

  it('[design 2] recheck returns the count newly ready and the board', async () => {
    const key = (await fakeRepo.listPlanItems(SAMPLE_GAPS[0]!.reqId))[0]!.jiraKey!;
    fakeApi.on('POST', '/rest/api/3/search/jql', () => ({ status: 200, body: { issues: [{ key, fields: { status: { statusCategory: { key: 'done' } } } }] } }));
    const r = await call<{ ready: number; board: { score: { score: number } } }>('recheck');
    expect(r.ok && r.data.ready).toBe(1);
    expect(r.ok && r.data.board.score.score).toBe(84);
  });

  it('[design 5] exportCsv names the file by today and guards the cells', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/user\/bulk\?/, () => ({ status: 200, body: { values: [] } }));
    const r = await call<{ filename: string; csv: string }>('exportCsv');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.filename).toMatch(/^pass-muster-plan-\d{4}-\d{2}-\d{2}\.csv$/);
      expect(r.data.csv.startsWith('Requirement,Gap,Owner,Milestone,Due date,Jira key,Status\r\n')).toBe(true);
      expect(r.data.csv.split('\r\n')).toHaveLength(SAMPLE_GAPS.length + 2);
    }
  });

  it('[design 4] saveAssessment records the caller', async () => {
    const r = await call<{ savedBy: string; score: number }>('saveAssessment', {}, 'acc-saver');
    expect(r.ok && r.data).toMatchObject({ savedBy: 'acc-saver', score: 84 });
  });

  it('[design 6] startEvidenceCheck enqueues one job per link set per hour', async () => {
    const a = await call<{ jobId: string }>('startEvidenceCheck');
    const b = await call<{ jobId: string }>('startEvidenceCheck');
    expect(a.ok && b.ok).toBe(true);
    expect(kit.enqueued.map((e) => e.type)).toEqual([JOB.evidence, JOB.evidence]);
    expect(kit.enqueued[0]!.key).toBe(kit.enqueued[1]!.key);
    expect(kit.enqueued[0]!.key).toMatch(/^evidence:[0-9a-f]{32}$/);
    const one = SAMPLE_GAPS[0]!.reqId;
    await call('startEvidenceCheck', { reqId: one });
    expect(kit.enqueued[2]!.payload).toEqual({ reqIds: [one] });
    expect((await call('startEvidenceCheck', { reqId: 'XX-1' })).ok).toBe(false);
  });

  it('[ours] the evidence digest changes with the links and the hour, not their order', () => {
    const l1 = { reqId: 'A', kind: 'jira_issue' as const, ref: 'K-1' };
    const l2 = { reqId: 'B', kind: 'jira_issue' as const, ref: 'K-2' };
    const t = new Date('2026-11-28T10:05:00Z');
    expect(evidenceDigest([l1, l2], t)).toBe(evidenceDigest([l2, l1], new Date('2026-11-28T10:55:00Z')));
    expect(evidenceDigest([l1, l2], t)).not.toBe(evidenceDigest([l1], t));
    expect(evidenceDigest([l1, l2], t)).not.toBe(evidenceDigest([l1, l2], new Date('2026-11-28T11:00:00Z')));
  });

  it('[design 7] startEval over the daily limit is a CONFLICT with the limit text', async () => {
    kit.rerun = false;
    expect(await call('startEval')).toEqual({ ok: false, error: { code: 'CONFLICT', message: EVAL_LIMIT_TEXT } });
    kit.rerun = true;
    expect((await call('startEval')).ok).toBe(true);
    expect(kit.enqueued.at(-1)!.type).toBe(JOB.eval);
  });

  it('[design 7] the second eval run today is a new job, not the first run again', async () => {
    kit.rerun = true;
    kit.lastRanAt = null;
    await call('startEval');
    const first = kit.enqueued.at(-1)!.key;
    kit.lastRanAt = `${new Date().toISOString().slice(0, 10)}T00:00:01.000Z`;
    try {
      await call('startEval');
      expect(kit.enqueued.at(-1)!.key).not.toBe(first);
    } finally {
      kit.lastRanAt = null;
    }
  });

  it('[design 9] seedSample passes the caller as the owner', async () => {
    await call('seedSample', {}, 'acc-admin');
    expect(kit.enqueued.at(-1)).toMatchObject({ type: JOB.seed, payload: { ownerAccountId: 'acc-admin' } });
    await call('removeSample');
    expect(kit.enqueued.at(-1)!.type).toBe(JOB.unseed);
  });

  it('[ours] seedSample only queues the job; the job makes the project with the clicker as lead', async () => {
    await call('seedSample', {}, 'acc-admin');
    expect(kit.calls).toEqual([`enqueue ${JOB.seed}`]);
  });

  it('[ours] Load and Remove use fixed keys (kit v0.2 starts a new job once the old one finished)', async () => {
    await call('seedSample', {}, 'acc-admin');
    await call('removeSample', {}, 'acc-admin');
    expect(kit.enqueued.map((e) => e.key)).toEqual(['seed', 'unseed']);
  });

  it('[ours] every job records the caller as its owner, so kit.getJob shows them its messages', async () => {
    await call('startEvidenceCheck', {}, 'acc-e');
    await call('startEval', {}, 'acc-v');
    await call('seedSample', {}, 'acc-s');
    await call('removeSample', {}, 'acc-r');
    expect(kit.enqueued.map((e) => [e.type, e.owner])).toEqual([
      [JOB.evidence, 'acc-e'], [JOB.eval, 'acc-v'], [JOB.seed, 'acc-s'], [JOB.unseed, 'acc-r'],
    ]);
  });

  it('[ours] another person sees a job they could have started: admins the admin jobs, readers the evidence check', async () => {
    const as = (accountId: string | undefined) => ({ context: { accountId } });
    jiraSays(VIEWER);
    expect(await canViewJob(as('acc-viewer'), { type: JOB.evidence })).toBe(true);
    for (const type of [JOB.seed, JOB.unseed, JOB.eval]) expect(await canViewJob(as('acc-viewer'), { type })).toBe(false);
    clearPermissionCache();
    jiraSays(ADMIN);
    for (const type of [JOB.seed, JOB.unseed, JOB.eval, JOB.evidence]) expect(await canViewJob(as('acc-admin'), { type })).toBe(true);
    expect(await canViewJob(as('acc-admin'), { type: 'other.job' })).toBe(false);
    expect(await canViewJob(as(undefined), { type: JOB.evidence })).toBe(false);
  });

  it('[ours] there is no app getJob: job status comes only from the kit resolver', async () => {
    expect(Object.keys(handlers)).not.toContain('getJob');
    expect(Object.keys(CALL_PERMISSION)).not.toContain('getJob');
    await expect(call('getJob', { jobId: 'job-9' })).rejects.toThrow();
  });

  it('[ours] kit.getJob shows messages and state to the owner and canViewJob, progress only to everyone else', async () => {
    const summary = { pairs: [], forAi: [], found: 3, aiStopped: null, summary: { listed: 3, sentToAi: 2 } };
    jobs.rows.set('ev', { type: JOB.evidence, owner: 'acc-owner', status: 'done', message: 'Checking evidence: 2 of 2.', state: summary });
    jobs.rows.set('eval', { type: JOB.eval, owner: 'acc-admin', status: 'running', message: 'Checking the 40 pairs against their requirements' });
    const full = { status: 'done', step: 3, total: 3, message: 'Checking evidence: 2 of 2.', state: summary };
    try {
      // The owner, with no Jira permission needed.
      jiraSays({ BROWSE_PROJECTS: false, EDIT_ISSUES: false, ADMINISTER: false });
      expect(await call('kit.getJob', { jobId: 'ev' }, 'acc-owner')).toEqual(full);
      // A stranger with no permission: progress only, no message and no state.
      expect(await call('kit.getJob', { jobId: 'ev' }, 'acc-stranger')).toEqual({ status: 'done', step: 3, total: 3, message: 'All done.' });
      expect(await call('kit.getJob', { jobId: 'ev' }, null)).toEqual({ status: 'done', step: 3, total: 3, message: 'All done.' });
      // A reader could have started the evidence check, so sees it; the admin-only eval stays progress only.
      clearPermissionCache();
      jiraSays(VIEWER);
      expect(await call('kit.getJob', { jobId: 'ev' }, 'acc-viewer')).toEqual(full);
      expect(await call('kit.getJob', { jobId: 'eval' }, 'acc-viewer')).toEqual({ status: 'running', step: 3, total: 3, message: 'Working on it.' });
      clearPermissionCache();
      jiraSays(ADMIN);
      expect(await call('kit.getJob', { jobId: 'eval' }, 'acc-other-admin')).toEqual({
        status: 'running', step: 3, total: 3, message: 'Checking the 40 pairs against their requirements',
      });
    } finally {
      jobs.rows.clear();
    }
  });

  it('[design 5] getMath reports the rule tests', async () => {
    const m = await call<{ canRerun: boolean; baselines: unknown[] }>('getMath');
    expect(m.ok && m.data.canRerun).toBe(true);
    expect(m.ok && m.data.baselines.length).toBeGreaterThan(0);
  });

  it('[ours] Check the math shows the version from package.json, the one source', async () => {
    const m = await call<{ ruleTests: { version: string } }>('getMath');
    expect(m.ok && m.data.ruleTests.version).toBe(pkg.version);
    expect(pkg.version).toMatch(/^[1-9]\d*\.\d+\.\d+$/);
  });

  it('[design 5] setConditionalDate returns the plan view with a deadline', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/user\/bulk\?/, () => ({ status: 200, body: { values: [] } }));
    const r = await call<{ deadline: string }>('setConditionalDate', { date: '2026-11-01' });
    expect(r.ok && r.data.deadline).toBe('2027-04-30');
  });

  it('[design 5] saveSettings refuses a project the admin cannot see', async () => {
    const r = await call('saveSettings', { projectKey: 'NOPE', aiOn: true });
    expect(r).toEqual({ ok: false, error: { code: 'BAD_INPUT', message: 'Pick a project from the list.' } });
    const ok = await call<{ aiOn: boolean }>('saveSettings', { projectKey: 'SECFIX', aiOn: true });
    expect(ok.ok && ok.data.aiOn).toBe(true);
  });
});
