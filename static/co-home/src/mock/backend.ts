// Seam (main session). The in-memory sample backend for `--mode mock`: the same resolver calls
// and shapes as the real one (src/contracts.ts), computed by the real engine over the seeded
// sample company, so every number on a mock screenshot is the number the app will show.
// It is a stand-in for src/services/*, which need a site. Start states for screenshots come
// from the URL: ?state=seeded (default), ?state=empty, ?state=unassessed, ?state=seedfailed, ?ai=off, ?today=YYYY-MM-DD,
// ?fail=<call>[,<call>] (those calls answer INTERNAL, for the error states).
import type {
  AssessmentRow, BoardView, MathView, PlanView, ReqRow, ResolverCalls, ResolverName, RowFlag, SetupView, WeakItem,
} from '@contracts';
import {
  checkPlan, computeScore, requirements, RULES_CHECKED_ON, shortestPath, type EngineState, type ReqId, type Status,
} from '@engine';
import { closeoutDates, daysBetween } from '@engine/dates';
import { rowCost } from '@engine/score';
import { compareReqIds, reqIdByNumber } from '@engine/table';
import { DAILY_TOKEN_CAP, EVAL_LIMIT_TEXT, EVAL_RUNS_PER_DAY, SAMPLE_CHECK_TOKENS } from '../../../../src/ai/budget';
import { EVIDENCE_PAGES } from '../../../../src/seed/evidenceTexts';
import {
  gapFallback, SEED_FAILED, SEED_FIRST_STEP, SAMPLE_GAPS, SAMPLE_PROJECT, SAMPLE_SPECIAL, sampleEngineState, sampleOwnerOf, UNSEED_TEXT,
} from '../../../../src/seed/sampleCompany';
import { csvFilename, planCsv } from '../../../../src/services/csv';
import ruleTests from '../../../../src/generated/rule-tests.json';
import pkg from '../../../../package.json';
import type { JobStatus } from '../../../../src/kit/types';

type Handler<N extends ResolverName> = (payload: ResolverCalls[N]['payload']) => ResolverCalls[N]['data'];
type Fail = { ok: false; error: { code: 'BAD_INPUT' | 'NOT_FOUND' | 'CONFLICT'; message: string } };

interface Evidence { id: string; kind: string; title: string; url: string }
interface Verdict { verdict: 'on_topic' | 'partly' | 'off_topic'; quote: string; reason: string }
interface Job { kind: 'evidence' | 'seed' | 'remove' | 'eval'; step: number; total: number; startedAt: number; finished: boolean }

// The 20 sample evidence pages (design.md section 9) and the requirements each one backs.
const PAGES: { title: string; nums: string[] }[] = [
  { title: 'Access control policy', nums: ['3.1.1', '3.1.2', '3.1.3', '3.1.4', '3.1.5', '3.1.6', '3.1.7'] },
  { title: 'Remote access standard', nums: ['3.1.11', '3.1.12', '3.1.13', '3.1.14', '3.1.15', '3.1.17', '3.1.18'] },
  { title: 'Portable storage and mobile devices', nums: ['3.1.19', '3.1.21', '3.8.7', '3.8.8'] },
  { title: 'Public website content review', nums: ['3.1.20', '3.1.22'] },
  { title: 'Audit log review procedure', nums: ['3.3.2', '3.3.3', '3.3.5', '3.3.6', '3.3.7', '3.3.8', '3.3.9'] },
  { title: 'Configuration baselines', nums: ['3.4.1', '3.4.2', '3.4.3', '3.4.4', '3.4.5', '3.4.6', '3.4.7', '3.4.8'] },
  { title: 'Account and password standard', nums: ['3.5.1', '3.5.2', '3.5.4', '3.5.5', '3.5.7', '3.5.8', '3.5.9', '3.5.10', '3.5.11'] },
  { title: 'Incident response plan', nums: ['3.6.2', '3.6.3'] },
  { title: 'Maintenance procedure', nums: ['3.7.1', '3.7.2', '3.7.3', '3.7.4', '3.7.5', '3.7.6'] },
  { title: 'Media handling and disposal', nums: ['3.8.1', '3.8.2', '3.8.3', '3.8.5', '3.8.6'] },
  { title: 'Personnel screening and exit', nums: ['3.9.1', '3.9.2'] },
  { title: 'Shop floor physical security', nums: ['3.10.1', '3.10.2', '3.10.4', '3.10.5', '3.10.6'] },
  { title: 'Risk assessment 2026', nums: ['3.11.2', '3.11.3'] },
  { title: 'Security plan and assessments', nums: ['3.12.1', '3.12.2', '3.12.3', '3.12.4'] },
  { title: 'Network boundary standard', nums: ['3.13.1', '3.13.2', '3.13.3', '3.13.4', '3.13.5', '3.13.6', '3.13.7'] },
  { title: 'Encryption and session standard', nums: ['3.13.8', '3.13.9', '3.13.10', '3.13.12', '3.13.13', '3.13.14', '3.13.15', '3.13.16'] },
  { title: 'Malware and patching procedure', nums: ['3.14.1', '3.14.2', '3.14.3', '3.14.4', '3.14.5', '3.14.6', '3.14.7'] },
  { title: 'Security awareness training record', nums: ['3.2.2', '3.2.3'] },
  { title: 'DRAFT Security training policy', nums: ['3.2.1'] },
  { title: 'Office moves 2026', nums: ['3.11.1'] },
];
const OFF_TOPIC: Verdict = {
  verdict: 'off_topic',
  quote: 'We will reassess the risk of desk moves before the parking lot reopens.',
  reason: 'The page is about desk moves and parking, not a risk assessment of the systems that hold CUI.',
};
// The demo: the first Recheck finds two closed work items (84 to 94), the second two more (to 100).
const RECHECK_BATCHES: string[][] = [['SECFIX-2', 'SECFIX-3'], ['SECFIX-1', 'SECFIX-5']];
// Why 1200 ms per step: long enough to see the progress bar move on a screenshot run.
const STEP_MS = 1200;
const MCP_URL = 'https://pass-muster.example.atlassian-dev.net/mcp';

const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const start = params.get('state') ?? 'seeded';
const today = params.get('today') ?? '2026-12-09';
const failing = new Set((params.get('fail') ?? '').split(',').filter(Boolean));
// The real seed records the account that pressed Load as the one who confirmed the Met rows. No screen shows it.
const SAMPLE_LOADER = 'sample-owner';
// What the real Plan shows when Jira cannot name an owner (OWNER_UNKNOWN in src/services/plan.ts).
const OWNER_UNKNOWN = 'Assigned in Jira';

interface Db {
  projectKey: string | null; aiOn: boolean; seed: 'none' | 'loaded'; seedFailed: string | null;
  engine: EngineState; conditionalDate: string | null;
  evidence: Map<ReqId, Evidence[]>; verdicts: Map<ReqId, Verdict>; checked: boolean;
  confirmed: Map<ReqId, { by: string; at: string; note: string | null }>;
  notes: Map<ReqId, string>;
  recheckRound: number; lastAssessment: AssessmentRow | null;
  jobs: Map<string, Job>; nextId: number; evalRanOn: string | null; evalRuns: number;
}

function seededDb(): Partial<Db> {
  const evidence = new Map<ReqId, Evidence[]>();
  PAGES.forEach((p, i) => {
    for (const n of p.nums) {
      const id = reqIdByNumber(n);
      if (!id) continue;
      const list = evidence.get(id) ?? [];
      list.push({ id: `ev-${i}-${n}`, kind: 'confluence_page', title: p.title, url: `https://example.atlassian.net/wiki/spaces/SECEV/pages/${1000 + i}` });
      evidence.set(id, list);
    }
  });
  const notes = new Map<ReqId, string>(SAMPLE_SPECIAL.map((s) => [s.reqId, s.note]));
  return {
    projectKey: SAMPLE_PROJECT.key, seed: 'loaded', seedFailed: null, engine: sampleEngineState(today), evidence,
    verdicts: new Map([['RA.L2-3.11.1', OFF_TOPIC]]), checked: true, notes,
  };
}

function emptyDb(): Db {
  return {
    projectKey: null, aiOn: params.get('ai') !== 'off', seed: 'none', seedFailed: null,
    engine: { statuses: {}, planItems: [] }, conditionalDate: null,
    evidence: new Map(), verdicts: new Map(), checked: false, confirmed: new Map(), notes: new Map(),
    recheckRound: 0, lastAssessment: null, jobs: new Map(), nextId: 1, evalRanOn: null, evalRuns: 0,
  };
}

function freshDb(): Db {
  const base = emptyDb();
  if (start === 'seeded') return { ...base, ...seededDb() };
  if (start === 'unassessed') return { ...base, projectKey: SAMPLE_PROJECT.key };
  if (start === 'seedfailed') return { ...base, seedFailed: SEED_FAILED };
  return base;
}

let db = freshDb();

const isMet = (s: Status) => s === 'met' || s === 'met_enduring_exception' || s === 'met_temporary_deficiency';

function rowFlags(id: ReqId, status: Status, ev: Evidence[]): RowFlag[] {
  if (!isMet(status)) return [];
  const flags: RowFlag[] = [];
  if (ev.length === 0) flags.push('no_evidence');
  if (ev.some((e) => /^draft\b/i.test(e.title))) flags.push('draft');
  const v = db.aiOn && db.checked ? db.verdicts.get(id) : undefined;
  if (v?.verdict === 'off_topic') flags.push('off_topic');
  if (v?.verdict === 'partly') flags.push('partly');
  return flags;
}

const FLAG_WHY: Record<RowFlag, string> = {
  no_evidence: 'No evidence linked', draft: 'Evidence is a draft', off_topic: 'Off topic', partly: 'Partly', check_failed: 'Could not check this one',
};

function board(): BoardView {
  const st = db.engine;
  const score = computeScore(st);
  const plan = checkPlan(st, { today, ...(db.conditionalDate ? { conditionalDate: db.conditionalDate } : {}) });
  const path = shortestPath(st);
  const rows: ReqRow[] = requirements().map((r) => {
    const s = st.statuses[r.id];
    const status = s?.status ?? 'not_assessed';
    const cost = rowCost(r, s);
    const ev = db.evidence.get(r.id) ?? [];
    const item = st.planItems.find((p) => p.reqId === r.id);
    const conf = db.confirmed.get(r.id);
    const v = db.aiOn && db.checked ? db.verdicts.get(r.id) : undefined;
    return {
      id: r.id, family: r.family, shortName: r.shortName, plainName: r.plainName, points: r.points,
      ...(r.partialKind ? { partialKind: r.partialKind } : {}), neverOnPlan: r.neverOnPlan,
      status, partial: s?.partial ?? 'none', cost: cost.cost,
      readyToConfirm: !isMet(status) && item?.state === 'done',
      confirmedBy: conf?.by ?? (db.seed === 'loaded' && isMet(status) ? SAMPLE_LOADER : null),
      confirmedAt: conf?.at ?? (db.seed === 'loaded' && isMet(status) ? `${today}T15:00:00.000Z` : null),
      note: conf?.note ?? db.notes.get(r.id) ?? null,
      jiraKey: item?.jiraKey ?? null, evidence: ev, flags: rowFlags(r.id, status, ev),
      quote: v?.quote ?? null, reason: v?.reason ?? null,
    };
  });
  const items: WeakItem[] = rows.filter((r) => r.flags.length > 0)
    .map((r) => ({ reqId: r.id, points: r.points, why: r.flags.map((f) => FLAG_WHY[f]).join(', ') }));
  return {
    projectKey: db.projectKey, hasConfluence: true, aiOn: db.aiOn, score, plan, path,
    weak: { points: items.reduce((a, w) => a + w.points, 0), items }, rows,
    lastAssessment: db.lastAssessment ? { score: db.lastAssessment.score, allowed: db.lastAssessment.allowed, savedAt: db.lastAssessment.savedAt } : null,
    rulesCheckedOn: RULES_CHECKED_ON, seed: db.seed, seedFailed: db.seedFailed,
    running: { check: unfinishedJob('evidence'), seed: unfinishedJob('seed') },
  };
}

/** The newest job of this kind that has not finished, as src/services/runningJobs.ts reports it. */
function unfinishedJob(kind: Job['kind']): string | null {
  let found: string | null = null;
  for (const [id, job] of db.jobs) if (job.kind === kind && !job.finished) found = id;
  return found;
}

function planView(): PlanView {
  const b = board();
  const dates = db.conditionalDate ? closeoutDates(db.conditionalDate, today) : null;
  // The same order as the real Plan (src/services/plan.ts): by requirement, then by due date.
  const sorted = [...db.engine.planItems].sort((a, b) => compareReqIds(a.reqId, b.reqId) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
  const items = sorted.map((p) => {
    const req = requirements().find((r) => r.id === p.reqId);
    const gap = SAMPLE_GAPS.find((g) => g.reqId === p.reqId);
    let severity: 'ok' | 'warn' | 'block' = 'ok';
    if (dates && p.dueDate && p.state === 'open') {
      if (daysBetween(dates.deadline, p.dueDate) > 0) severity = 'block';
      else if (daysBetween(dates.warnFrom, p.dueDate) >= 0) severity = 'warn';
    }
    return {
      // The gap text, the milestone and the owner the real sample company shows (src/seed/seedJob.ts
      // writes the first two, and src/services/plan.ts names the sample owner).
      reqId: p.reqId, plainName: req?.plainName ?? p.reqId, weakness: gap?.weakness ?? gapFallback(req?.plainName ?? p.reqId),
      owner: p.ownerAccountId ? (sampleOwnerOf(p.reqId)?.name ?? OWNER_UNKNOWN) : null, milestone: gap?.milestone ?? null,
      dueDate: p.dueDate, jiraKey: p.jiraKey, state: p.state, severity,
    };
  });
  return { conditionalDate: db.conditionalDate, deadline: dates?.deadline ?? null, daysLeft: dates?.daysLeft ?? null, items, plan: b.plan, score: b.score.score };
}

function setupView(): SetupView {
  return {
    projectKey: db.projectKey, projects: [{ key: SAMPLE_PROJECT.key, name: SAMPLE_PROJECT.name }, { key: 'OPS', name: 'Shop operations' }],
    aiOn: db.aiOn, hasConfluence: true, seed: db.seed, seedFailed: db.seedFailed, mcpUrl: MCP_URL, isAdmin: true,
  };
}

function mathView(): MathView {
  return {
    ruleTests: { ...ruleTests, version: pkg.version },
    lastEval: {
      setId: 'co-evidence-40', n: 40, metrics: { accuracy: 0.9, offTopicCalledOnTopic: 0 },
      labelsHash: 'c66f9828c4421887d305ddecb34063ed8548f575a7d29c6e7de1fc31081e5dff', promptHash: '08fa7865cf20fa90570c28f11de224c75f58e16aa501b66ae10e4e427ccf01c4',
      ranAt: db.evalRanOn ?? `${today}T14:00:00.000Z`,
    },
    // Sample numbers until the eval runs on a site (V1 and A6). The table layout is what U3 builds.
    baselines: [
      { name: 'link_exists', accuracy: 0.4, offTopicCalledOnTopic: 12, n: 40 },
      { name: 'keyword', accuracy: 0.68, offTopicCalledOnTopic: 6, n: 40 },
      { name: 'pass_muster', accuracy: 0.9, offTopicCalledOnTopic: 0, n: 40 },
    ],
    canRerun: db.evalRuns < EVAL_RUNS_PER_DAY,
  };
}

function newJob(kind: Job['kind'], total: number): { jobId: string } {
  const jobId = `job-${db.nextId++}`;
  db.jobs.set(jobId, { kind, step: 0, total, startedAt: Date.now(), finished: false });
  return { jobId };
}

// Before the first step is done the mock says what the real job says then, never "0 of 96": the
// evidence and eval jobs report their first line as they start (src/jobs/evidenceJob.ts,
// src/eval/evalJob.ts), and so do the seed and remove jobs (src/seed/seedJob.ts). After that the
// seed lines are the last ones it reports in each finished step; its fifth step reports nothing,
// so the fourth step's line stays. The remove job names each step as it starts.
const SEED_TEXT = [
  `${SEED_FIRST_STEP}…`,
  'Created the Jira project.',
  `Created ${SAMPLE_GAPS.length} of ${SAMPLE_GAPS.length} work items.`,
  `Created ${EVIDENCE_PAGES.length} of ${EVIDENCE_PAGES.length} evidence pages.`,
  'Linked the evidence.',
] as const;
const JOB_TEXT: Record<Job['kind'], (s: number, t: number) => string> = {
  evidence: (s, t) => (s === 0 ? 'Finding the evidence to check' : `Checking evidence: ${s} of ${t}`),
  seed: (s) => SEED_TEXT[Math.min(s, SEED_TEXT.length - 1)] ?? '',
  remove: (s) => UNSEED_TEXT[Math.min(s, UNSEED_TEXT.length - 1)] ?? '',
  eval: (s, t) => (s === 0 ? 'Checking the 40 pairs against their requirements' : `Running the 40 test pairs: ${s} of ${t}`),
};

function finishJob(job: Job): void {
  if (job.kind === 'evidence') db.checked = true;
  if (job.kind === 'seed') db = { ...db, ...seededDb(), aiOn: db.aiOn, checked: false };
  if (job.kind === 'remove') db = { ...emptyDb(), aiOn: db.aiOn, jobs: db.jobs, nextId: db.nextId };
  if (job.kind === 'eval') { db.evalRanOn = `${today}T${new Date().toISOString().slice(11)}`; db.evalRuns += 1; }
}

function setStatus(reqId: ReqId, status: Status, partial: ResolverCalls['setStatus']['payload']['partial'], note?: string): void {
  const req = requirements().find((r) => r.id === reqId);
  if (!req) throw fail('NOT_FOUND', 'That requirement is not in the table.');
  db.engine = { ...db.engine, statuses: { ...db.engine.statuses, [reqId]: { reqId, status, partial: partial ?? 'none' } } };
  if (isMet(status) || status === 'na') db.confirmed.set(reqId, { by: 'You', at: new Date().toISOString(), note: note ?? null });
  else db.confirmed.delete(reqId);
}

function fail(code: Fail['error']['code'], message: string): Fail {
  return { ok: false, error: { code, message } };
}

const handlers: { [N in ResolverName]: Handler<N> } = {
  getBoard: () => board(),
  setStatus: ({ reqId, status, partial, note }) => { setStatus(reqId, status, partial, note); return board(); },
  confirmReady: ({ reqId, note }) => { setStatus(reqId, 'met', 'none', note); return board(); },
  recheck: () => {
    const batch = RECHECK_BATCHES[db.recheckRound] ?? [];
    db.recheckRound = Math.min(db.recheckRound + 1, RECHECK_BATCHES.length);
    db.engine = { ...db.engine, planItems: db.engine.planItems.map((p) => (p.jiraKey && batch.includes(p.jiraKey) ? { ...p, state: 'done' as const } : p)) };
    return { ready: batch.length, board: board() };
  },
  addEvidence: ({ reqId, kind, ref }) => {
    const list = db.evidence.get(reqId) ?? [];
    list.push({ id: `ev-new-${db.nextId++}`, kind, title: ref, url: ref.startsWith('http') ? ref : `https://example.atlassian.net/browse/${ref}` });
    db.evidence.set(reqId, list);
    return board();
  },
  removeEvidence: ({ evidenceId }) => {
    for (const [k, list] of db.evidence) db.evidence.set(k, list.filter((e) => e.id !== evidenceId));
    return board();
  },
  getPlan: () => planView(),
  setConditionalDate: ({ date }) => { db.conditionalDate = date; return planView(); },
  // The real CSV writer: the gap text has commas, which it quotes.
  exportCsv: () => ({ filename: csvFilename(today), csv: planCsv(planView()) }),
  saveAssessment: () => {
    const b = board();
    const row: AssessmentRow = {
      id: `as-${db.nextId++}`, score: b.score.score, allowed: b.plan.allowed, reasons: b.plan.reasons,
      weakPoints: b.weak.points, weakItems: b.weak.items, conditionalDate: db.conditionalDate, rulesCheckedOn: RULES_CHECKED_ON,
      savedBy: 'You', savedAt: `${today}T16:00:00.000Z`,
    };
    db.lastAssessment = row;
    return row;
  },
  startEvidenceCheck: () => newJob('evidence', 96),
  getMath: () => mathView(),
  startEval: () => {
    if (db.evalRuns >= EVAL_RUNS_PER_DAY) throw fail('CONFLICT', EVAL_LIMIT_TEXT);
    return newJob('eval', 40);
  },
  getSetup: () => setupView(),
  saveSettings: ({ projectKey, aiOn }) => { db.projectKey = projectKey; db.aiOn = aiOn; return setupView(); },
  seedSample: () => newJob('seed', 5),
  removeSample: () => newJob('remove', 3),
};

// Why 250 ms: a real resolver round trip, so loading states show on every screenshot run.
const LATENCY_MS = 250;

/** The mock transport: same envelope as the real resolver, after a short delay. */
export async function mockTransport(name: string, payload: unknown): Promise<unknown> {
  await new Promise((r) => setTimeout(r, LATENCY_MS));
  const h = (handlers as Record<string, ((p: unknown) => unknown) | undefined>)[name];
  if (!h) return fail('NOT_FOUND', 'That call does not exist.');
  // ?fail=getBoard,getPlan makes those calls fail, so the error states can be captured.
  if (failing.has(name)) return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong. Try again in a moment.' } };
  try {
    return { ok: true, data: h(payload) };
  } catch (err) {
    if (typeof err === 'object' && err !== null && 'ok' in err) return err;
    console.error(`[mock] ${name} failed`, err);
    return { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong. Try again in a moment.' } };
  }
}

/**
 * The two resolvers the kit adds with registerKitResolvers (kit contract C14). The kit UI calls
 * them through @forge/bridge and reads bare values, with no ApiResult envelope:
 * kit.getJob gives a JobStatus, and kit.limits gives LimitsInfo.
 */
export async function mockKitCall(name: string, payload: unknown): Promise<unknown> {
  await new Promise((r) => setTimeout(r, LATENCY_MS));
  if (name === 'kit.getJob') {
    const jobId = (payload as { jobId?: unknown } | undefined)?.jobId;
    const job = typeof jobId === 'string' ? db.jobs.get(jobId) : undefined;
    if (!job) return { status: 'failed', step: 0, total: 0, message: 'This job was not found.' };
    const steps = Math.floor((Date.now() - job.startedAt) / STEP_MS);
    const stride = Math.max(1, Math.ceil(job.total / 5));
    job.step = Math.min(job.total, steps * stride);
    const done = job.step >= job.total;
    if (done && !job.finished) { job.finished = true; finishJob(job); }
    const status: JobStatus = { status: done ? 'done' : 'running', step: job.step, total: job.total, message: done ? 'Done' : JOB_TEXT[job.kind](job.step, job.total) };
    return status;
  }
  if (name === 'kit.limits') {
    const midnight = new Date(`${today}T00:00:00.000Z`);
    midnight.setUTCDate(midnight.getUTCDate() + 1);
    // The same numbers the real kit shows after one full sample check (src/ai/budget.ts).
    return { aiOn: db.aiOn, usedTokens: db.checked ? SAMPLE_CHECK_TOKENS : 0, dailyLimit: DAILY_TOKEN_CAP, resetsAt: midnight.toISOString() };
  }
  throw new Error(`mock bridge has no kit resolver named ${name}`);
}

/** For tests: start over from the URL's start state. */
export function resetMock(): void {
  db = freshDb();
}

export const MOCK_TODAY = today;
