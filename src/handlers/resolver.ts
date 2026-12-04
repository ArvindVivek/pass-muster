// The resolver (docs/design.md section 5). Every call in ResolverCalls: identity from
// context.accountId only, the permission from CALL_PERMISSION checked with Jira, then one service
// call. Every answer is an ApiResult; a failure carries a plain sentence and the details go to
// the console only.
import { createHash } from 'node:crypto';
import Resolver from '@forge/resolver';
import { EVAL_LIMIT_TEXT } from '../ai/budget';
import { CALL_PERMISSION, type ApiResult, type ErrorCode, type MathView, type ResolverCalls, type ResolverName, type RuleTestReport } from '../contracts';
import { isIsoDate, todayUtc } from '../engine/dates';
import { getRequirement } from '../engine/table';
import { baselineRows, EVAL_SET_ID } from '../eval/runEvidenceEval';
import ruleTests from '../generated/rule-tests.json';
import { JOB, idemKey } from '../jobs/register';
import { canRerun, enqueue, ensureProject, lastEval, registerKitResolvers, withSeedTag } from '../kit';
import { SAMPLE_PROJECT, SEED_TAG } from '../seed/sampleCompany';
import { saveAssessment } from '../services/assessment';
import { buildBoard } from '../services/board';
import { confirmReady, linkEvidence, setStatus, unlinkEvidence } from '../services/confirm';
import { csvFilename, planCsv } from '../services/csv';
import { CallError, deniedMessage, hasPermission } from '../services/access';
import { buildPlanView, recheck } from '../services/plan';
import { getSetupView, saveSettings } from '../services/setup';
import { listEvidence, type EvidenceLinkRow } from '../store/repo';
import { getSettings, setConditionalDate } from '../store/settings';

/** The design's resolver error (design.md "States"). */
export const RESOLVER_ERROR = 'Pass Muster could not load this. Try again.';
const NO_ACCOUNT = 'Sign in to Jira to use Pass Muster.';

type Payload<N extends ResolverName> = ResolverCalls[N]['payload'];
type Data<N extends ResolverName> = ResolverCalls[N]['data'];
type Handler<N extends ResolverName> = (payload: Partial<Payload<N>>, accountId: string) => Promise<Data<N>>;

/**
 * The evidence job's idempotency key. Why a digest of (reqId, kind, ref) plus the UTC hour: two
 * clicks on "Check evidence" for the same links in the same hour start one job, not two (each
 * run costs model calls), while a changed link set or the next hour starts a fresh check. It is
 * a SHA-256 cut to 32 hex characters, cheap and the same on every run, and well under the kit's
 * 191-character key limit.
 */
export function evidenceDigest(links: readonly Pick<EvidenceLinkRow, 'reqId' | 'kind' | 'ref'>[], now: Date): string {
  const lines = links.map((l) => `${l.reqId}|${l.kind}|${l.ref}`).sort();
  return createHash('sha256').update(`${now.toISOString().slice(0, 13)}\n${lines.join('\n')}`).digest('hex').slice(0, 32);
}

async function startEvidenceCheck(reqId: unknown, owner: string): Promise<{ jobId: string }> {
  if (reqId !== undefined && reqId !== null && (typeof reqId !== 'string' || !getRequirement(reqId))) {
    throw new CallError('NOT_FOUND', 'That requirement is not in the table.');
  }
  const only = typeof reqId === 'string' ? reqId : null;
  const links = (await listEvidence(only ?? undefined)).filter((l) => l.state === 'confirmed' && l.kind !== 'url');
  const digest = evidenceDigest(links, new Date());
  return enqueue(JOB.evidence, only ? { reqIds: [only] } : {}, idemKey.evidence(digest), { owner });
}

/**
 * Loads the sample company. The Jira project is made here, not in the seed job: the kit's
 * ensureProject names the clicker as project lead through asUser(), and the queue consumer has no
 * user, so in the job it failed with PROXY_ERR on every attempt (live, Dec 3). Made here, the
 * job's own ensureProject finds the recorded project and only checks that it still exists.
 * TODO(kit 0.1.2): ensureProject takes leadAccountId from the job payload; move this back into the job.
 */
async function startSeed(accountId: string): Promise<{ jobId: string }> {
  await withSeedTag(SEED_TAG, () => ensureProject(SAMPLE_PROJECT.key, SAMPLE_PROJECT.name, 'software'));
  return enqueue(JOB.seed, { ownerAccountId: accountId }, idemKey.seed(new Date().toISOString()), { owner: accountId });
}

async function mathView(): Promise<MathView> {
  const [last, rerun] = await Promise.all([lastEval(EVAL_SET_ID), canRerun(EVAL_SET_ID)]);
  return { ruleTests: ruleTests as RuleTestReport, lastEval: last, baselines: baselineRows(last), canRerun: rerun };
}

export const handlers: { [N in ResolverName]: Handler<N> } = {
  getBoard: () => buildBoard(),
  setStatus: async (p, accountId) => {
    await setStatus(accountId, { reqId: p.reqId, status: p.status, partial: p.partial, note: p.note, evidence: p.evidence });
    return buildBoard();
  },
  confirmReady: async (p, accountId) => {
    await confirmReady(accountId, { reqId: p.reqId, note: p.note, evidence: p.evidence });
    return buildBoard();
  },
  recheck: async () => {
    const { ready } = await recheck();
    return { ready, board: await buildBoard() };
  },
  addEvidence: async (p, accountId) => {
    await linkEvidence(accountId, p.reqId, { kind: p.kind, ref: p.ref });
    return buildBoard();
  },
  removeEvidence: async (p) => {
    await unlinkEvidence(p.evidenceId);
    return buildBoard();
  },
  getPlan: () => buildPlanView(),
  setConditionalDate: async (p) => {
    const date = p.date ?? null;
    if (date !== null && (typeof date !== 'string' || !isIsoDate(date))) throw new CallError('BAD_INPUT', 'Use a date like 2026-12-01.');
    await setConditionalDate(date);
    return buildPlanView();
  },
  exportCsv: async () => {
    const today = todayUtc();
    return { filename: csvFilename(today), csv: planCsv(await buildPlanView(today)) };
  },
  saveAssessment: (_p, accountId) => saveAssessment(accountId),
  startEvidenceCheck: (p, accountId) => startEvidenceCheck(p.reqId, accountId),
  getMath: () => mathView(),
  startEval: async (_p, accountId) => {
    if (!(await canRerun(EVAL_SET_ID))) throw new CallError('CONFLICT', EVAL_LIMIT_TEXT);
    const last = await lastEval(EVAL_SET_ID);
    return enqueue(JOB.eval, {}, idemKey.eval(todayUtc(), last?.ranAt ?? null), { owner: accountId });
  },
  getSetup: (_p, accountId) => getSetupView(accountId),
  saveSettings: (p, accountId) => saveSettings(accountId, { projectKey: p.projectKey, aiOn: p.aiOn }),
  seedSample: (_p, accountId) => startSeed(accountId),
  removeSample: (_p, accountId) => enqueue(JOB.unseed, {}, idemKey.unseed(new Date().toISOString()), { owner: accountId }),
};

/**
 * Who may see a job someone else started (kit.getJob shows others progress only). The idempotency
 * keys hand a second presser the first presser's job, so each job type is shown to anyone with
 * the permission of the call that starts it: admins for the sample and the eval, readers for the
 * evidence check. An unknown type or any error means no.
 */
const JOB_VIEW_PERMISSION: Record<string, (typeof CALL_PERMISSION)[ResolverName]> = {
  [JOB.seed]: CALL_PERMISSION.seedSample,
  [JOB.unseed]: CALL_PERMISSION.removeSample,
  [JOB.eval]: CALL_PERMISSION.startEval,
  [JOB.evidence]: CALL_PERMISSION.startEvidenceCheck,
};

export async function canViewJob(req: { context?: unknown }, job: { type: string }): Promise<boolean> {
  const accountId = (req.context as { accountId?: unknown } | undefined)?.accountId;
  const need = JOB_VIEW_PERMISSION[job.type];
  if (typeof accountId !== 'string' || accountId === '' || !need) return false;
  return hasPermission(accountId, need);
}

function fail(code: ErrorCode, message: string): { ok: false; error: { code: ErrorCode; message: string } } {
  return { ok: false, error: { code, message } };
}

interface Req { payload?: unknown; context?: { accountId?: unknown } }

/** One call: who, may they, then the handler. Never throws. */
export async function runCall<N extends ResolverName>(name: N, req: Req): Promise<ApiResult<Data<N>>> {
  const accountId = req.context?.accountId;
  if (typeof accountId !== 'string' || accountId === '') return fail('FORBIDDEN', NO_ACCOUNT);
  const need = CALL_PERMISSION[name];
  try {
    if (!(await hasPermission(accountId, need))) {
      const { projectKey } = await getSettings();
      return fail('FORBIDDEN', deniedMessage(name, need, projectKey));
    }
    const payload = (req.payload && typeof req.payload === 'object' ? req.payload : {}) as Partial<Payload<N>>;
    return { ok: true, data: await handlers[name](payload, accountId) };
  } catch (e) {
    if (e instanceof CallError) return fail(e.code, e.message);
    console.error(`[resolver] ${name} failed`, e);
    return fail('INTERNAL', RESOLVER_ERROR);
  }
}

const resolver = new Resolver();
for (const name of Object.keys(handlers) as ResolverName[]) {
  resolver.define(name, (req: Req) => runCall(name, req));
}
// Job status has no app resolver: the UI polls kit.getJob, which shows a job's messages and
// finished state only to its owner (enqueue's { owner }) and to whom canViewJob allows, and
// progress only to everyone else.
registerKitResolvers(resolver, { canViewJob });

export const handler = resolver.getDefinitions();
