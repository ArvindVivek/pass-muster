// The co.evidence job (docs/design.md section 2 "Events and jobs" and section 7): list the
// (Met-family requirement, confirmed link) pairs, read each text and apply the code flags, then
// ask AI in steps of 12 pairs, 4 calls at a time, saving each check as it lands. Every step is
// idempotent: checks are upserts keyed by (evidence, requirement), so a rerun never duplicates.
// The main session registers these steps with defineJob('co.evidence', ...) in register.ts.
import { checkEvidence } from '../ai/checkEvidence';
import { evidenceInputHash } from '../ai/prompts/evidence';
import { getRequirement } from '../engine/table';
import type { JobStep, JobStepContext } from '../kit/types';
import { isMetFamily, pointsAtRisk } from '../services/evidence';
import { isDraft, type EvidenceText, type EvidenceTextFetchers } from '../services/evidenceText';
import { listChecks, listEvidence, listStatuses, upsertCheck, type EvidenceCheckRow } from '../store/repo';
import { getSettings } from '../store/settings';

/** Absent reqIds means every pair ("Check evidence"); one id is "Check one". */
export interface EvidencePayload { reqIds?: string[] }

type FetchKind = 'confluence_page' | 'jira_issue';

/** One pair in job state: ids and the text hash only, never the text (it is read again when needed). */
export interface EvidencePair {
  reqId: string;
  evidenceId: string;
  kind: FetchKind;
  ref: string;
}

export interface EvidenceJobState {
  /** Pairs to check this run, highest points first, at most MAX_PAIRS_PER_RUN. */
  pairs: EvidencePair[];
  /** How many checkable pairs there were before the cap. */
  found: number;
  /** Pairs the code flags left for AI, with the input hash of the text read in step 2. */
  forAi: (EvidencePair & { hash: string })[];
  /** Why AI stopped early in this run, if it did. */
  aiStopped: 'cap_reached' | 'ai_off' | null;
  /** Set by the last step only, which empties pairs and forAi (see finish). */
  summary?: { listed: number; sentToAi: number };
}

// Why 120: 110 requirements plus room for a few extra links. One run stays well inside the
// queue consumer's 900 s and the daily AI cap; above it the job checks the first 120 by points.
export const MAX_PAIRS_PER_RUN = 120;
// Why 12 and 4 (design 7): 12 pairs per step keeps each step short enough to rerun cheaply after
// a crash, and 4 parallel calls stay under the provider's rate limits.
export const PAIRS_PER_STEP = 12;
export const PARALLEL_CALLS = 4;
// Why 4 for reads too: the same limit keeps Jira and Confluence reads polite on a large site.
const PARALLEL_READS = 4;
const AI_STEPS = Math.ceil(MAX_PAIRS_PER_RUN / PAIRS_PER_STEP);

type Ctx = JobStepContext<EvidencePayload, EvidenceJobState>;

/** The prompt names the kind in plain words; the link kind is a storage code. */
const PROMPT_KIND: Record<FetchKind, string> = { confluence_page: 'confluence', jira_issue: 'jira' };

function fetchText(fetchers: EvidenceTextFetchers, pair: EvidencePair): Promise<EvidenceText> {
  return pair.kind === 'confluence_page' ? fetchers.getPageText(pair.ref) : fetchers.getIssueText(pair.ref);
}

/** Runs fn over items with at most `limit` in flight; stops picking new items once stop() is true. */
async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>, stop: () => boolean = () => false): Promise<void> {
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length && !stop()) {
      const item = items[next++] as T;
      await fn(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

function capNote(state: EvidenceJobState): string {
  return state.found > state.pairs.length
    ? ` Only the ${state.pairs.length} highest-point pairs of ${state.found} are checked in one run.`
    : '';
}

async function writeFlag(pair: EvidencePair, flag: 'draft' | 'failed' | 'none', inputHash: string): Promise<void> {
  await upsertCheck({
    reqId: pair.reqId, evidenceId: pair.evidenceId, verdict: null, quote: null, reason: null,
    flagDraft: flag === 'draft', failed: flag === 'failed', inputHash,
  });
}

// ---- step 1: list pairs ----

async function listPairs(ctx: Ctx): Promise<EvidenceJobState> {
  await ctx.progress('Finding the evidence to check');
  const only = ctx.payload?.reqIds && ctx.payload.reqIds.length > 0 ? new Set(ctx.payload.reqIds) : null;
  const met = new Set((await listStatuses()).filter((s) => isMetFamily(s.status)).map((s) => s.reqId));
  const pairs: (EvidencePair & { points: number })[] = [];
  for (const link of await listEvidence()) {
    // Only confirmed links back a requirement. URL links are never read, so they are not pairs.
    if (link.state !== 'confirmed' || link.kind === 'url') continue;
    if (!met.has(link.reqId) || (only && !only.has(link.reqId))) continue;
    const req = getRequirement(link.reqId);
    if (!req) continue;
    pairs.push({ reqId: link.reqId, evidenceId: link.id, kind: link.kind, ref: link.ref, points: pointsAtRisk(req) });
  }
  // Highest points first, so a capped run checks what matters most; then a stable order.
  pairs.sort((a, b) => b.points - a.points || cmp(a.reqId, b.reqId) || cmp(a.evidenceId, b.evidenceId));
  const kept = pairs.slice(0, MAX_PAIRS_PER_RUN).map(({ points: _points, ...p }) => p);
  const state: EvidenceJobState = { pairs: kept, found: pairs.length, forAi: [], aiStopped: null };
  await ctx.progress(`Found ${kept.length} pieces of evidence to check.${capNote(state)}`);
  return state;
}

const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

// ---- step 2: read text and apply the code flags ----

async function readAndFlag(ctx: Ctx, fetchers: EvidenceTextFetchers): Promise<EvidenceJobState> {
  const state = ctx.state as EvidenceJobState;
  const results = new Map<string, string>();   // pair key -> hash, for pairs left to AI
  const wasDraft = new Set((await listChecks()).filter((c) => c.flagDraft).map(pairKey));
  let read = 0;
  await pool(state.pairs, PARALLEL_READS, async (pair) => {
    try {
      const text = await fetchText(fetchers, pair);
      const hash = evidenceInputHash(pair.reqId, text.text);
      // A draft is decided by code: no AI call, and the row says so.
      if (isDraft(text, pair.kind)) await writeFlag(pair, 'draft', hash);
      else {
        // A page published since the last run loses its draft flag now, even when AI is off and
        // no verdict will replace the row.
        if (wasDraft.has(pairKey(pair))) await writeFlag(pair, 'none', hash);
        results.set(pairKey(pair), hash);
      }
    } catch (e) {
      // One unreadable page marks only its own pair; the rest of the run goes on.
      console.warn('evidence job: could not read evidence', { evidenceId: pair.evidenceId, error: errorName(e) });
      await writeFlag(pair, 'failed', '');
    }
    read++;
    if (read % PAIRS_PER_STEP === 0 || read === state.pairs.length) {
      await ctx.progress(`Reading evidence: ${read} of ${state.pairs.length}.${capNote(state)}`);
    }
  });
  // Keep the listed order, so each AI step takes the same 12 pairs on a rerun.
  const forAi = state.pairs.flatMap((p) => {
    const hash = results.get(pairKey(p));
    return hash === undefined ? [] : [{ ...p, hash }];
  });
  return { ...state, forAi };
}

const pairKey = (p: { reqId: string; evidenceId: string }): string => `${p.evidenceId}\n${p.reqId}`;

function errorName(e: unknown): string {
  return e instanceof Error ? e.name : 'Error';
}

// ---- steps 3+: AI, 12 pairs per step, 4 calls at a time ----

async function checkBatch(ctx: Ctx, fetchers: EvidenceTextFetchers, batch: number): Promise<EvidenceJobState> {
  const state = ctx.state as EvidenceJobState;
  const slice = state.forAi.slice(batch * PAIRS_PER_STEP, (batch + 1) * PAIRS_PER_STEP);
  if (slice.length === 0 || state.aiStopped) return state;
  // AI off in Setup: the code flags stand and AI pairs get no row.
  if (!(await getSettings()).aiOn) return { ...state, aiStopped: 'ai_off' };

  // A pair whose stored check has the same input hash already has its answer: no call at all.
  const stored = new Map((await listChecks()).map((c) => [pairKey(c), c] as const));
  const done = (c: EvidenceCheckRow | undefined, hash: string): boolean =>
    !!c && c.inputHash === hash && c.verdict !== null && !c.failed && !c.flagDraft;

  let stopped: EvidenceJobState['aiStopped'] = null;
  await pool(slice, PARALLEL_CALLS, async (pair) => {
    if (done(stored.get(pairKey(pair)), pair.hash)) return;
    const req = getRequirement(pair.reqId);
    if (!req) return;
    let text: EvidenceText;
    try {
      text = await fetchText(fetchers, pair);
    } catch (e) {
      console.warn('evidence job: could not read evidence again', { evidenceId: pair.evidenceId, error: errorName(e) });
      await writeFlag(pair, 'failed', '');
      return;
    }
    const hash = evidenceInputHash(pair.reqId, text.text);
    if (isDraft(text, pair.kind)) {
      await writeFlag(pair, 'draft', hash);
      return;
    }
    const result = await checkEvidence({ req, title: text.title, kind: PROMPT_KIND[pair.kind], text: text.text });
    if (result.ok) {
      const { verdict, quote, reason } = result.data;
      await upsertCheck({
        reqId: pair.reqId, evidenceId: pair.evidenceId, verdict, quote, reason,
        flagDraft: false, failed: false, inputHash: hash,
      });
    } else if (result.reason === 'cap_reached' || result.reason === 'ai_off') {
      // The daily cap or AI switched off: stop asking for the rest of the run. Code flags stay.
      stopped = result.reason;
    } else {
      // refused, invalid_output, timeout, provider_error: "Could not check this one. Try again."
      console.warn('evidence job: check failed', { evidenceId: pair.evidenceId, reason: result.reason });
      await writeFlag(pair, 'failed', hash);
    }
  }, () => stopped !== null);

  const checked = Math.min((batch + 1) * PAIRS_PER_STEP, state.forAi.length);
  await ctx.progress(
    stopped === 'cap_reached'
      ? `Checking evidence stopped at ${checked} of ${state.forAi.length}: today's AI limit is reached.`
      : `Checking evidence: ${checked} of ${state.forAi.length}.${capNote(state)}`,
  );
  return { ...state, aiStopped: stopped };
}

// ---- last step: counts only ----

/**
 * The finished job's state is what kit.getJob hands the starter and anyone canViewJob allows. A
 * viewer may not be allowed to open every linked page or work item, so the finished state keeps
 * counts only: no requirement ids, evidence ids, page refs or hashes.
 */
export function finish(state: EvidenceJobState): EvidenceJobState {
  return {
    pairs: [], forAi: [], found: state.found, aiStopped: state.aiStopped,
    summary: { listed: state.pairs.length, sentToAi: state.forAi.length },
  };
}

/**
 * The steps of co.evidence: list, read and flag, one AI step per 12 pairs, then finish. The step
 * count is fixed (the kit's job total), so AI steps past the last pair return the state unchanged.
 */
export function evidenceJobSteps(fetchers: EvidenceTextFetchers): JobStep<EvidencePayload, EvidenceJobState>[] {
  return [
    { name: 'Finding evidence', run: (ctx) => listPairs(ctx) },
    { name: 'Reading evidence', run: (ctx) => readAndFlag(ctx, fetchers) },
    ...Array.from({ length: AI_STEPS }, (_, i): JobStep<EvidencePayload, EvidenceJobState> => ({
      name: 'Checking evidence',
      run: (ctx) => checkBatch(ctx, fetchers, i),
    })),
    { name: 'Finishing', run: async (ctx) => finish(ctx.state as EvidenceJobState) },
  ];
}
