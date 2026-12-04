import { describe, expect, it } from 'vitest';

import evalSet from '../../eval/co-evidence-40.json';
import paperSet from '../../eval/paper-test-10.json';
import {
  CALLS_IN_FLIGHT, DAILY_TOKEN_CAP, EVAL_PAIRS, EVAL_RUN_TOKENS, EVAL_RUNS_PER_DAY, HELD_BACK_PER_CALL,
  MEASURED_TOKENS_PER_PAIR, OUTPUT_TOKENS_PER_PAIR, PLANNED_DAY_TOKENS, SAMPLE_CHECK_TOKENS, SAMPLE_PAIRS,
  SCHEMA_OVERHEAD_TOKENS, SPARE_RECHECK_PAIRS,
} from '../../src/ai/budget';
import { buildEvidenceUser, EVIDENCE_MAX_OUTPUT_TOKENS, EVIDENCE_SYSTEM, type EvidenceInput } from '../../src/ai/prompts/evidence';
import { getRequirement } from '../../src/engine/table';
import type { ReqId } from '../../src/engine/types';
import { PARALLEL_CALLS } from '../../src/jobs/evidenceJob';
import { KIT_CONFIG_DEFAULTS } from '../../src/kit/app-config';
import { CHARS_PER_TOKEN_ESTIMATE } from '../../src/kit/config';
import { EVIDENCE_PAGES } from '../../src/seed/evidenceTexts';

interface SetItem { id: string; reqId: string; evidenceTitle: string; evidenceKind: string; evidenceText: string }

function req(id: string) {
  const r = getRequirement(id as ReqId);
  if (!r) throw new Error(`unknown requirement ${id}`);
  return r;
}
const fromSet = (e: SetItem): EvidenceInput => ({ req: req(e.reqId), title: e.evidenceTitle, kind: e.evidenceKind, text: e.evidenceText });

const samplePairs: EvidenceInput[] = EVIDENCE_PAGES.filter((p) => !p.draft).flatMap((p) =>
  p.reqIds.map((id) => ({ req: req(id), title: p.title, kind: 'confluence_page', text: p.text })),
);
const evalPairs = (evalSet as SetItem[]).map(fromSet);

/** The kit's estimate of the prompt text (src/kit/llm/index.ts, inputEstimate). */
const textEstimate = (p: EvidenceInput) =>
  Math.ceil((EVIDENCE_SYSTEM.length + buildEvidenceUser(p).length) / CHARS_PER_TOKEN_ESTIMATE);
const pairTokens = (p: EvidenceInput) => textEstimate(p) + SCHEMA_OVERHEAD_TOKENS + OUTPUT_TOKENS_PER_PAIR;
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

// The Nov 28 live check through the kit's Claude adapter (docs/STATUS.md, Kit rc1 findings).
const LIVE = [
  { id: 'pt-01', input: 981, output: 87 },
  { id: 'pt-05', input: 944, output: 82 },
  { id: 'pt-10', input: 983, output: 87 },
];

describe('[design 12] the daily AI token budget', () => {
  it('[design 12] the counts match the sample company, the eval set and the job', () => {
    expect(samplePairs).toHaveLength(SAMPLE_PAIRS);
    expect(evalPairs).toHaveLength(EVAL_PAIRS);
    expect(CALLS_IN_FLIGHT).toBe(PARALLEL_CALLS);
  });

  it('[design 12] the per-pair rule reproduces each measured live call within 25 tokens', () => {
    for (const live of LIVE) {
      const item = (paperSet as SetItem[]).find((p) => p.id === live.id);
      if (!item) throw new Error(`paper pair ${live.id} is missing`);
      expect(Math.abs(textEstimate(fromSet(item)) + SCHEMA_OVERHEAD_TOKENS - live.input)).toBeLessThanOrEqual(25);
      expect(Math.abs(live.output - OUTPUT_TOKENS_PER_PAIR)).toBeLessThanOrEqual(5);
    }
    const measured = sum(LIVE.map((l) => l.input + l.output)) / LIVE.length;
    expect(Math.round(measured)).toBe(MEASURED_TOKENS_PER_PAIR);
  });

  it('[design 12] the sample check and eval totals are the sums, rounded up by under 100', () => {
    const sample = sum(samplePairs.map(pairTokens));
    const evalRun = sum(evalPairs.map(pairTokens));
    expect(sample).toBe(116_005);
    expect(evalRun).toBe(42_635);
    for (const [total, rounded] of [[sample, SAMPLE_CHECK_TOKENS], [evalRun, EVAL_RUN_TOKENS]] as const) {
      expect(rounded).toBeGreaterThanOrEqual(total);
      expect(rounded - total).toBeLessThan(100);
    }
  });

  it('[design 12] a sample check, the day\'s one eval run and the held-back room fit under the cap', () => {
    expect(EVAL_RUNS_PER_DAY).toBe(KIT_CONFIG_DEFAULTS.evalRerunsPerDay);
    expect(PLANNED_DAY_TOKENS).toBe(SAMPLE_CHECK_TOKENS + EVAL_RUNS_PER_DAY * EVAL_RUN_TOKENS + 4 * HELD_BACK_PER_CALL);
    expect(PLANNED_DAY_TOKENS).toBe(164_000);
    expect(PLANNED_DAY_TOKENS).toBeLessThanOrEqual(DAILY_TOKEN_CAP);
    expect(SPARE_RECHECK_PAIRS).toBe(46);
  });

  it('[design 12] the kit default of 150,000 would stop the eval run after a sample check', () => {
    expect(KIT_CONFIG_DEFAULTS.dailyTokens).toBe(150_000);
    expect(KIT_CONFIG_DEFAULTS.dailyTokens - SAMPLE_CHECK_TOKENS).toBeLessThan(EVAL_RUN_TOKENS);
  });

  it('[design 12] no sample or eval pair holds back more than the budget allows per call', () => {
    const heldBack = (p: EvidenceInput) => textEstimate(p) + EVIDENCE_MAX_OUTPUT_TOKENS;
    const most = Math.max(...samplePairs.map(heldBack), ...evalPairs.map(heldBack));
    expect(most).toBe(1_293);
    expect(most).toBeLessThanOrEqual(HELD_BACK_PER_CALL);
  });
});
