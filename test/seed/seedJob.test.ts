// The seed and unseed job steps against fakes: an in-memory kit (keyed by external key), an
// in-memory repo built on FakeTable, and in-memory settings. No network, no Forge runtime.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = await vi.hoisted(async () => {
  const { FakeTable } = await import('../../src/kit/testing/sql');
  type R = Record<string, unknown>;
  const settings = { projectKey: null as string | null, aiOn: true, confluenceSpaceKey: null as string | null, hasConfluence: null as boolean | null };
  return {
    tables: {
      statuses: new FakeTable<R>('co_req_status', [['reqId']]),
      plan: new FakeTable<R>('co_plan_item', [['id']]),
      evidence: new FakeTable<R>('co_evidence_link', [['id']]),
      checks: new FakeTable<R>('co_evidence_check', [['evidenceId', 'reqId']]),
    },
    settings,
    seedState: { state: 'none', loadedAt: null, jobId: null } as { state: string; loadedAt: string | null; jobId: string | null; loadedBy?: string | null },
    conditionalCalls: [] as unknown[],
    kit: {
      tag: null as string | null,
      issues: new Map<string, { id: string; key: string; fields: Record<string, unknown> }>(),
      pages: new Map<string, { id: string; title: string; body: string }>(),
      spaces: new Map<string, string>(),
      projects: new Map<string, string>(),
      // A kit seed error's status, as the real kit throws it: a KitHttpError with a numeric status (v0.2.8).
      spaceFails: null as number | null,
      projectFails: null as number | null,
      // What the app's Confluence probe answers (undefined: the stored answer stands) and whether SECFIX is already in Jira.
      probe: undefined as boolean | null | undefined,
      projectThere: false,
      spaceThere: false,
      counter: 40,
      untagged: 0,
    },
  };
});

vi.mock('../../src/kit', () => {
  const { kit } = h;
  const wrapped = (): void => { if (kit.tag !== 'pass-muster-sample') kit.untagged++; };
  class KitUserError extends Error { constructor(m: string) { super(m); this.name = 'KitUserError'; } }
  class KitHttpError extends Error {
    constructor(m: string, readonly status: number) { super(m); this.name = 'KitHttpError'; }
  }
  return {
    KitHttpError,
    KitUserError,
    withSeedTag: async <T,>(tag: string, fn: () => Promise<T>): Promise<T> => {
      kit.tag = tag;
      try { return await fn(); } finally { kit.tag = null; }
    },
    // Keeps the lead each project was made with (kit v0.2.0 takes it as the fourth argument).
    ensureProject: async (key: string, _name: string, _type: string, lead: string) => {
      wrapped();
      if (kit.projectFails) throw new KitHttpError(`seed: create project failed (status ${kit.projectFails})`, kit.projectFails);
      kit.projects.set(key, lead); return { id: `p-${key}`, key }; },
    ensureSpace: async (key: string) => {
      wrapped();
      if (kit.spaceFails) throw new KitHttpError(`seed: create space failed (status ${kit.spaceFails})`, kit.spaceFails);
      kit.spaces.set(key, `s-${key}`); return `s-${key}`; },
    // Like the real kit, ensureIssue gives { id, key }. Keys start at 41, so a job that assumed
    // 'SECFIX-1' would be caught; ids start at 10041, so a job that stored the id would be too.
    ensureIssue: async (externalKey: string, fields: Record<string, unknown>) => {
      wrapped();
      const found = kit.issues.get(externalKey);
      if (found) return { id: found.id, key: found.key };
      const n = ++kit.counter;
      const issue = { id: String(10_000 + n), key: `SECFIX-${n}`, fields };
      kit.issues.set(externalKey, issue);
      return { id: issue.id, key: issue.key };
    },
    ensurePage: async (externalKey: string, _space: string, title: string, body: string) => {
      wrapped();
      const found = kit.pages.get(externalKey);
      if (found) return found.id;
      const id = `page-${kit.pages.size + 1}`;
      kit.pages.set(externalKey, { id, title, body });
      return id;
    },
    removeAll: async () => {
      wrapped();
      const removed = kit.issues.size + kit.pages.size + kit.spaces.size + kit.projects.size;
      kit.issues.clear(); kit.pages.clear(); kit.spaces.clear(); kit.projects.clear();
      return { removed };
    },
  };
});

vi.mock('../../src/services/setup', () => ({
  confluenceKnown: async (current: boolean | null) => {
    if (current === true || h.kit.probe === undefined) return current;
    if (h.kit.probe !== null) h.settings.hasConfluence = h.kit.probe;
    return h.kit.probe;
  },
}));
vi.mock('../../src/services/jira', () => ({ projectExists: async () => h.kit.projectThere }));
vi.mock('../../src/services/confluence', () => ({ spaceExists: async () => h.kit.spaceThere }));

vi.mock('../../src/store/settings', () => ({
  getSettings: async () => ({ ...h.settings }),
  updateSettings: async (patch: Record<string, unknown>) => { Object.assign(h.settings, patch); return { ...h.settings }; },
  getSeedState: async () => ({ ...h.seedState }),
  setSeedState: async (s: typeof h.seedState) => { h.seedState = { ...s }; },
  setConditionalDate: async (d: unknown) => { h.conditionalCalls.push(d); },
}));

vi.mock('../../src/store/repo', () => {
  const { statuses, plan, evidence, checks } = h.tables;
  let n = 0;
  const id = (): string => `id-${++n}`;
  type R = Record<string, unknown>;
  const same = (a: unknown, b: unknown): boolean => a === b;
  return {
    listStatuses: async () => statuses.select(),
    upsertStatus: async (i: R) => {
      const row = statuses.select((r) => same(r.reqId, i.reqId))[0];
      if (row) statuses.update((r) => same(r.reqId, i.reqId), { ...i, seedTag: i.seedTag ?? row.seedTag });
      else statuses.insert({ ...i, seedTag: i.seedTag ?? null });
    },
    listPlanItems: async () => plan.select(),
    upsertPlanItem: async (i: R) => {
      const row = plan.select((r) => same(r.jiraKey, i.jiraKey))[0];
      if (row) { plan.update((r) => r === row || same(r.id, row.id), { ...i }); return String(row.id); }
      const newId = id();
      plan.insert({ ...i, id: newId, seedTag: i.seedTag ?? null });
      return newId;
    },
    listEvidence: async () => evidence.select(),
    addEvidence: async (i: R) => {
      const row = { ...i, id: id(), state: 'confirmed', seedTag: i.seedTag ?? null };
      evidence.insert(row);
      return row;
    },
    removeEvidence: async (evId: string) => {
      checks.delete((r) => same(r.evidenceId, evId));
      return evidence.delete((r) => same(r.id, evId)) > 0;
    },
    upsertCheck: async (i: R) => {
      const hit = checks.select((r) => same(r.evidenceId, i.evidenceId) && same(r.reqId, i.reqId))[0];
      if (hit) checks.update((r) => same(r.evidenceId, i.evidenceId) && same(r.reqId, i.reqId), { ...i });
      else checks.insert({ ...i });
    },
    deleteBySeedTag: async (tag: string) => {
      const tagged = new Set(evidence.select((r) => same(r.seedTag, tag)).map((r) => r.id));
      const c = checks.delete((r) => tagged.has(r.evidenceId));
      const e = evidence.delete((r) => same(r.seedTag, tag));
      const p = plan.delete((r) => same(r.seedTag, tag));
      const s = statuses.delete((r) => same(r.seedTag, tag));
      return { statuses: s, planItems: p, evidence: e, checks: c };
    },
  };
});

import { addDays } from '../../src/engine/dates';
import { KitHttpError, type JobStep } from '../../src/kit';
import { EVIDENCE_PAGES } from '../../src/seed/evidenceTexts';
import { SAMPLE_GAPS, SAMPLE_PEOPLE, SEED_FIRST_STEP, SEED_TAG, UNSEED_TEXT } from '../../src/seed/sampleCompany';
import { PROJECT_LEFT_OVER, SPACE_LEFT_OVER, seedErrorStatus, seedJobSteps, unseedJobSteps } from '../../src/seed/seedJob';
import { getRequirement } from '../../src/engine/table';
import type { ReqId, Status } from '../../src/engine/types';
import { weakEvidence } from '../../src/services/evidence';
import type { EvidenceCheckRow, EvidenceLinkRow } from '../../src/store/repo';

const OWNER = 'acct-owner-1';
const LINKS = EVIDENCE_PAGES.reduce((n, p) => n + p.reqIds.length, 0);

async function runSteps<P, S>(steps: JobStep<P, S>[], payload: P): Promise<S> {
  let state: S | undefined;
  for (let step = 0; step < steps.length; step++) {
    state = await steps[step]!.run({ jobId: 'job-1', payload, state, step, attempt: 1, progress: async () => {} });
  }
  return state as S;
}
const seed = (): Promise<unknown> => runSteps(seedJobSteps, { ownerAccountId: OWNER });
const unseed = (): Promise<unknown> => runSteps(unseedJobSteps, {});

beforeEach(() => {
  for (const t of Object.values(h.tables)) t.reset();
  Object.assign(h.settings, { projectKey: null, aiOn: true, confluenceSpaceKey: null, hasConfluence: true });
  h.seedState = { state: 'none', loadedAt: null, jobId: null };
  h.conditionalCalls.length = 0;
  h.kit.issues.clear(); h.kit.pages.clear(); h.kit.spaces.clear(); h.kit.projects.clear();
  h.kit.counter = 40;
  h.kit.untagged = 0;
  h.kit.spaceFails = null; h.kit.projectFails = null; h.kit.probe = undefined; h.kit.projectThere = false; h.kit.spaceThere = false;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
});

describe('the seed and remove jobs say what they do as each first step starts', () => {
  /** Runs every step, recording the first line each one reports. */
  async function firstLines<P, S>(steps: JobStep<P, S>[], payload: P): Promise<(string | undefined)[]> {
    const lines: (string | undefined)[] = [];
    let state: S | undefined;
    for (let step = 0; step < steps.length; step++) {
      let first: string | undefined;
      state = await steps[step]!.run({ jobId: 'job-1', payload, state, step, attempt: 1, progress: async (m: string) => { first ??= m; } });
      lines.push(first);
    }
    return lines;
  }

  it('[ours] the seed job names its first step before making the project, so the Board line is never blank', async () => {
    const lines = await firstLines(seedJobSteps, { ownerAccountId: OWNER });
    expect(lines[0]).toBe(`${SEED_FIRST_STEP}…`);
    expect(seedJobSteps[0]!.name).toBe(SEED_FIRST_STEP);
  });

  it('[ours] the remove job names each of its steps as it starts, so Setup never shows a blank line', async () => {
    await seed();
    expect(await firstLines(unseedJobSteps, {})).toEqual([...UNSEED_TEXT]);
    // Plain words, pinned literally: no "Jira and Confluence objects".
    expect(UNSEED_TEXT[0]).toBe('Removing the sample project and evidence…');
  });
});

describe('the seed job', () => {
  it('[ours] makes the sample project with the person who pressed Load as its lead (the job has no user)', async () => {
    await seed();
    expect(h.kit.projects.get('SECFIX')).toBe(OWNER);
  });

  it('[design 9] writes 110 statuses, 12 plan items with the kit\'s real keys, owner and due dates, and the links', async () => {
    await seed();
    const t = h.tables;
    expect(t.statuses.rows).toHaveLength(110);
    expect(t.statuses.rows.filter((r) => r.status === 'not_met')).toHaveLength(12);
    expect(t.statuses.rows.filter((r) => r.status === 'met_enduring_exception')).toHaveLength(1);
    expect(t.statuses.rows.filter((r) => r.status === 'na')).toHaveLength(1);
    expect(t.statuses.rows.every((r) => r.seedTag === SEED_TAG)).toBe(true);

    expect(t.plan.rows).toHaveLength(12);
    for (const g of SAMPLE_GAPS) {
      const row = t.plan.rows.find((r) => r.reqId === g.reqId)!;
      expect(row.jiraKey).toBe(h.kit.issues.get(`gap:${g.reqId}`)!.key);
      expect(row.jiraKey).not.toBe(g.jiraKey);
      expect(row.ownerAccountId).toBe(OWNER);
      expect(row.dueDate).toBe(addDays('2026-12-01', g.dueInDays));
      expect(row.seedTag).toBe(SEED_TAG);
      expect(h.kit.issues.get(`gap:${g.reqId}`)!.fields.extra).toMatchObject({ assignee: { accountId: OWNER }, duedate: row.dueDate });
    }

    expect(t.evidence.rows).toHaveLength(LINKS);
    expect(t.evidence.rows.every((r) => r.kind === 'confluence_page' && r.seedTag === SEED_TAG && r.addedBy === OWNER)).toBe(true);
    expect(h.kit.pages.size).toBe(20);
    expect(h.kit.untagged).toBe(0);
  });

  it('[ours] every plan item says what is missing and the next step, not just the requirement name', async () => {
    await seed();
    for (const g of SAMPLE_GAPS) {
      const row = h.tables.plan.rows.find((r) => r.reqId === g.reqId)!;
      expect(row.weakness).toBe(g.weakness);
      expect(row.milestone).toBe(g.milestone);
      expect(String(row.weakness)).not.toContain('Not in place yet');
    }
  });

  it('[ours] each work item names its sample owner and says why Jira shows the loader as assignee', async () => {
    await seed();
    for (const g of SAMPLE_GAPS) {
      const text = String(h.kit.issues.get(`gap:${g.reqId}`)!.fields.description);
      expect(text).toContain(`What is missing: ${g.weakness}`);
      expect(text).toContain(`Next step: ${g.milestone}.`);
      expect(text).toContain(`Owner at Brightline Precision: ${SAMPLE_PEOPLE[g.owner].name}, ${SAMPLE_PEOPLE[g.owner].role}.`);
      expect(text).toContain('Jira shows the person who loaded the sample as the assignee');
    }
  });

  it('[ours] the seed state records who loaded the sample, and loading again keeps the first loader', async () => {
    await seed();
    expect(h.seedState.loadedBy).toBe(OWNER);
    await runSteps(seedJobSteps, { ownerAccountId: 'acct-second' });
    expect(h.seedState.loadedBy).toBe(OWNER);
    expect(h.tables.plan.rows.every((r) => r.ownerAccountId === OWNER)).toBe(true);
  });

  it('[ours] the plan items get the real Jira keys from ensureIssue, never the issue ids', async () => {
    await seed();
    for (const g of SAMPLE_GAPS) {
      const row = h.tables.plan.rows.find((r) => r.reqId === g.reqId)!;
      const issue = h.kit.issues.get(`gap:${g.reqId}`)!;
      expect(row.jiraKey).toBe(issue.key);
      expect(row.jiraKey).not.toBe(issue.id);
      expect(row.jiraKey).toMatch(/^SECFIX-\d+$/);
    }
  });

  it('[design 9] writes one draft check row with no verdict, and no Conditional date', async () => {
    await seed();
    expect(h.tables.checks.rows).toHaveLength(1);
    const draftLink = h.tables.evidence.rows.find((r) => r.title === 'DRAFT Security training policy')!;
    expect(h.tables.checks.rows[0]).toMatchObject({
      reqId: 'AT.L2-3.2.1', evidenceId: draftLink.id, verdict: null, flagDraft: true, failed: false,
    });
    expect(String(h.tables.checks.rows[0]!.inputHash)).toMatch(/^[0-9a-f]{64}$/);
    expect(h.conditionalCalls).toEqual([]);
  });

  it('[design 9] the settings step sets the project and the space, and marks the sample loaded', async () => {
    await seed();
    expect(h.settings).toMatchObject({ projectKey: 'SECFIX', confluenceSpaceKey: 'SECEV' });
    expect(h.seedState).toMatchObject({ state: 'loaded', jobId: 'job-1' });
    expect(h.seedState.loadedAt).toBe('2026-12-01T10:00:00.000Z');
  });

  it('[ours] the finished seed state that kit.getJob shows holds counts only, no keys or page ids', async () => {
    const state = await seed();
    expect(state).toEqual({
      seedDay: '2026-12-01', useConfluence: true, issueKeys: {}, evidenceRefs: {},
      created: { workItems: SAMPLE_GAPS.length, evidence: EVIDENCE_PAGES.length },
    });
    expect(JSON.stringify(state)).not.toMatch(/SECFIX-\d|page-\d/);
  });

  it('[design 9] running seed twice makes no duplicates', async () => {
    await seed();
    const before = {
      statuses: h.tables.statuses.rows.length, plan: h.tables.plan.rows.length,
      evidence: h.tables.evidence.rows.length, checks: h.tables.checks.rows.length,
      issues: h.kit.issues.size, pages: h.kit.pages.size,
    };
    const ids = h.tables.evidence.rows.map((r) => r.id);
    await seed();
    expect({
      statuses: h.tables.statuses.rows.length, plan: h.tables.plan.rows.length,
      evidence: h.tables.evidence.rows.length, checks: h.tables.checks.rows.length,
      issues: h.kit.issues.size, pages: h.kit.pages.size,
    }).toEqual(before);
    expect(h.tables.evidence.rows.map((r) => r.id)).toEqual(ids);
    expect(before).toMatchObject({ statuses: 110, plan: 12, evidence: LINKS, checks: 1, issues: 12, pages: 20 });
  });

  it('[ours] loading again keeps a status a person has changed since', async () => {
    await seed();
    h.tables.statuses.update((r) => r.reqId === 'IA.L2-3.5.3', { status: 'met' });
    await seed();
    expect(h.tables.statuses.rows.find((r) => r.reqId === 'IA.L2-3.5.3')!.status).toBe('met');
  });

  it('[design 9] with no Confluence the texts become Jira work items labeled evidence, kind jira_issue', async () => {
    h.settings.hasConfluence = false;
    await seed();
    expect(h.kit.pages.size).toBe(0);
    expect(h.kit.spaces.size).toBe(0);
    const evidenceIssues = [...h.kit.issues.entries()].filter(([k]) => k.startsWith('evidence:'));
    expect(evidenceIssues).toHaveLength(20);
    for (const [, issue] of evidenceIssues) expect(issue.fields.labels).toEqual(['evidence']);
    expect(h.kit.issues.get('evidence:draft-security-training-policy')!.fields.summary).toBe('DRAFT Security training policy');
    expect(h.tables.evidence.rows).toHaveLength(LINKS);
    expect(h.tables.evidence.rows.every((r) => r.kind === 'jira_issue' && /^SECFIX-\d+$/.test(String(r.ref)))).toBe(true);
    expect(h.settings.projectKey).toBe('SECFIX');
    expect(h.settings.confluenceSpaceKey).toBeNull();
    await seed();
    expect(h.tables.evidence.rows).toHaveLength(LINKS);
    expect(h.kit.issues.size).toBe(32);
  });

  it('[ours] a Jira-only site that never opened Setup is asked first, and its evidence becomes Jira work items', async () => {
    h.settings.hasConfluence = null;
    h.kit.probe = false;
    await seed();
    expect(h.kit.spaces.size).toBe(0);
    expect(h.tables.evidence.rows.every((r) => r.kind === 'jira_issue')).toBe(true);
    expect(h.settings.hasConfluence).toBe(false);
    expect(h.seedState.state).toBe('loaded');
  });

  it('[ours] when Confluence refuses the space (403, a Jira-only install seen live), the evidence falls back to Jira and the answer is kept', async () => {
    h.settings.hasConfluence = null;
    h.kit.probe = null;
    h.kit.spaceFails = 403;
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await seed();
    expect(h.kit.pages.size).toBe(0);
    expect(h.tables.evidence.rows).toHaveLength(LINKS);
    expect(h.tables.evidence.rows.every((r) => r.kind === 'jira_issue')).toBe(true);
    expect(h.settings.hasConfluence).toBe(false);
    expect(h.settings.confluenceSpaceKey).toBeNull();
  });

  it('[ours] any other Confluence failure still fails the step, so the kit retries it', async () => {
    h.kit.spaceFails = 500;
    await expect(seed()).rejects.toThrow('status 500');
  });

  it('[ours] a sample project left from an earlier install fails with a plain way out', async () => {
    h.kit.projectFails = 400;
    h.kit.projectThere = true;
    await expect(seed()).rejects.toMatchObject({ name: 'KitUserError', message: PROJECT_LEFT_OVER });
    expect(PROJECT_LEFT_OVER).toMatch(/^A Jira project with the key SECFIX is left from an earlier install of Pass Muster\. Delete it in Jira/);
  });

  it('[ours] a sample space left from an earlier install fails with a plain way out', async () => {
    h.kit.spaceFails = 400;
    h.kit.spaceThere = true;
    await expect(seed()).rejects.toMatchObject({ name: 'KitUserError', message: SPACE_LEFT_OVER });
    expect(SPACE_LEFT_OVER).toMatch(/^A Confluence space with the key SECEV is left from an earlier install of Pass Muster\. Delete it in Confluence/);
  });

  it('[ours] a 400 on the space with no space in the way stays an ordinary error', async () => {
    h.kit.spaceFails = 400;
    await expect(seed()).rejects.toThrow('status 400');
    await expect(seed()).rejects.not.toMatchObject({ name: 'KitUserError' });
  });

  it('[ours] a 400 with no project in the way stays an ordinary error', async () => {
    h.kit.projectFails = 400;
    await expect(seed()).rejects.not.toMatchObject({ name: 'KitUserError' });
  });

  it('[ours] takes the status from a kit seed error, and nothing from anything else', () => {
    expect(seedErrorStatus(new KitHttpError('seed: create space failed (status 403)', 403))).toBe(403);
    // The status is read from the field, never parsed from the words.
    expect(seedErrorStatus(new Error('seed: create space failed (status 403)'))).toBeNull();
    expect(seedErrorStatus('status 403')).toBeNull();
  });
});

describe('the unseed job', () => {
  it('[design 9] deletes only seed-tagged rows; a row without the tag survives', async () => {
    await seed();
    h.tables.plan.insert({ id: 'mine-plan', reqId: 'AC.L2-3.1.1', jiraKey: 'OPS-7', weakness: 'mine', seedTag: null });
    h.tables.evidence.insert({ id: 'mine-ev', reqId: 'AC.L2-3.1.1', kind: 'url', ref: 'https://example.com', title: 'Mine', seedTag: null });
    h.tables.checks.insert({ id: 'mine-check', reqId: 'AC.L2-3.1.1', evidenceId: 'mine-ev', verdict: null, flagDraft: false });
    h.tables.statuses.delete((r) => r.reqId === 'AC.L2-3.1.2');
    h.tables.statuses.insert({ reqId: 'AC.L2-3.1.2', status: 'met', seedTag: null });

    await unseed();

    expect(h.tables.plan.rows.map((r) => r.id)).toEqual(['mine-plan']);
    expect(h.tables.evidence.rows.map((r) => r.id)).toEqual(['mine-ev']);
    expect(h.tables.checks.rows.map((r) => r.id)).toEqual(['mine-check']);
    expect(h.tables.statuses.rows.map((r) => r.reqId)).toEqual(['AC.L2-3.1.2']);
    expect(h.kit.issues.size + h.kit.pages.size).toBe(0);
    expect(h.kit.untagged).toBe(0);
  });

  it('[design 9] clears the settings that point at SECFIX and SECEV, and sets the seed state to none', async () => {
    await seed();
    await unseed();
    expect(h.settings).toMatchObject({ projectKey: null, confluenceSpaceKey: null });
    expect(h.seedState).toEqual({ state: 'none', loadedAt: null, jobId: null });
  });

  it('[design 9] leaves settings that point at the person\'s own project and space', async () => {
    await seed();
    Object.assign(h.settings, { projectKey: 'OPS', confluenceSpaceKey: 'TEAM' });
    await unseed();
    expect(h.settings).toMatchObject({ projectKey: 'OPS', confluenceSpaceKey: 'TEAM' });
    expect(h.seedState.state).toBe('none');
  });

  it('[ours] removing twice is harmless', async () => {
    await seed();
    await unseed();
    await expect(unseed()).resolves.toBeDefined();
    expect(h.tables.statuses.rows).toHaveLength(0);
  });
});

describe('seeded data through the weak-evidence rule', () => {
  function weak(aiOn: boolean) {
    const rows = h.tables.statuses.select().map((s) => ({ req: getRequirement(s.reqId as ReqId)!, status: s.status as Status }));
    return weakEvidence(rows, h.tables.evidence.select() as unknown as EvidenceLinkRow[], h.tables.checks.select() as unknown as EvidenceCheckRow[], { aiOn });
  }

  it('[design 9] the seed alone reads 6 weak points (draft 5 + no link 1), the same as with AI off', async () => {
    await seed();
    expect(weak(false).points).toBe(6);
    expect(weak(true).points).toBe(6);
    expect(weak(false).items.map((i) => i.reqId)).toEqual(['AT.L2-3.2.1', 'MP.L2-3.8.9']);
  });

  it('[design 9] once AI calls "Office moves 2026" off topic, the sample reads 9 (5 + 3 + 1)', async () => {
    await seed();
    const office = (h.tables.evidence.select() as unknown as EvidenceLinkRow[]).find((l) => l.title === 'Office moves 2026')!;
    expect(office.reqId).toBe('RA.L2-3.11.1');
    h.tables.checks.insert({ reqId: office.reqId, evidenceId: office.id, verdict: 'off_topic', quote: null, reason: 'About desks', flagDraft: false, failed: false, checkedAt: '2026-11-28T00:00:00Z', inputHash: 'x' });
    expect(weak(true).points).toBe(9);
    expect(weak(true).items.map((i) => [i.reqId, i.points])).toEqual([['AT.L2-3.2.1', 5], ['RA.L2-3.11.1', 3], ['MP.L2-3.8.9', 1]]);
    expect(weak(false).points).toBe(6);
  });
});
