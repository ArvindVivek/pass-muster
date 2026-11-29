// The sample company's data pins (docs/design.md section 9, build plan A5).
import { describe, expect, it } from 'vitest';
import { DAILY_TOKEN_CAP, EVAL_RUN_TOKENS, SAMPLE_CHECK_TOKENS, SAMPLE_PAIRS } from '../../src/ai/budget';
import { checkPlan, computeScore, requirements } from '../../src/engine';
import {
  EVIDENCE_PAGES, ids, OFFICE_MOVES_SENTENCE, toStorageFormat,
} from '../../src/seed/evidenceTexts';
import { sampleEngineState, SAMPLE_GAPS, SAMPLE_SPECIAL } from '../../src/seed/sampleCompany';

const SEED_DAY = '2026-12-01';
const state = sampleEngineState(SEED_DAY);
const words = (s: string): number => s.trim().split(/\s+/).length;
const isMetFamily = (reqId: string): boolean => {
  const s = state.statuses[reqId]?.status;
  return s === 'met' || s === 'met_enduring_exception';
};
const confirmedPages = EVIDENCE_PAGES.filter((p) => !p.draft);

describe('the sample company data', () => {
  it('[design 9] the engine on the seeded state gives 84 with 3 reasons', () => {
    expect(computeScore(state).score).toBe(84);
    expect(checkPlan(state).reasons.map((f) => f.code)).toEqual(['SCORE_BELOW_88', 'GAP_OVER_1_POINT', 'NEVER_ON_PLAN']);
  });

  it('[design 9] every gap has a plan item with an owner and a due date', () => {
    expect(SAMPLE_GAPS).toHaveLength(12);
    for (const g of SAMPLE_GAPS) {
      const item = state.planItems.find((p) => p.reqId === g.reqId && p.jiraKey === g.jiraKey);
      expect(item, g.reqId).toBeDefined();
      expect(item!.ownerAccountId).toBeTruthy();
      expect(item!.dueDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('[design 9] there are 20 pages, 18 good and 2 weak, each with a unique id and title', () => {
    expect(EVIDENCE_PAGES).toHaveLength(20);
    expect(new Set(EVIDENCE_PAGES.map((p) => p.id)).size).toBe(20);
    expect(new Set(EVIDENCE_PAGES.map((p) => p.title)).size).toBe(20);
    expect(EVIDENCE_PAGES.filter((p) => p.draft).map((p) => p.title)).toEqual(['DRAFT Security training policy']);
  });

  it('[design 9] every evidence text is 120 to 250 words', () => {
    for (const p of EVIDENCE_PAGES) {
      const n = words(p.text);
      expect(n, `${p.title} has ${n} words`).toBeGreaterThanOrEqual(120);
      expect(n, `${p.title} has ${n} words`).toBeLessThanOrEqual(250);
    }
  });

  it('[design 9] every page backs only real requirements that are Met-family, never a gap or the n/a one', () => {
    const real = new Set(requirements().map((r) => r.id));
    for (const p of EVIDENCE_PAGES) {
      for (const id of p.reqIds) {
        expect(real.has(id), `${p.title}: ${id}`).toBe(true);
        expect(isMetFamily(id), `${p.title}: ${id} is not Met-family`).toBe(true);
      }
    }
  });

  it('[design 9] every Met-family requirement except MP.L2-3.8.9 has at least one link; that one has none', () => {
    const linked = new Set(EVIDENCE_PAGES.flatMap((p) => p.reqIds));
    const unlinked = requirements().filter((r) => isMetFamily(r.id) && !linked.has(r.id)).map((r) => r.id);
    expect(unlinked).toEqual(['MP.L2-3.8.9']);
    expect(SAMPLE_SPECIAL.some((s) => s.reqId === 'MA.L2-3.7.6')).toBe(true);
    expect(linked.has('MA.L2-3.7.6')).toBe(true);
  });

  it('[design 9] the two weak pages are linked as specified', () => {
    const draft = EVIDENCE_PAGES.find((p) => p.title === 'DRAFT Security training policy')!;
    expect(draft.reqIds).toEqual(['AT.L2-3.2.1']);
    const moves = EVIDENCE_PAGES.find((p) => p.title === 'Office moves 2026')!;
    expect(moves.reqIds).toEqual(['RA.L2-3.11.1']);
  });

  it('[design 9] "Office moves 2026" has the exact sentence and the word risk exactly twice', () => {
    const moves = EVIDENCE_PAGES.find((p) => p.title === 'Office moves 2026')!;
    expect(moves.text).toContain('We will reassess the risk of desk moves before the parking lot reopens.');
    expect(OFFICE_MOVES_SENTENCE).toBe('We will reassess the risk of desk moves before the parking lot reopens.');
    expect(moves.text.match(/risk/gi)).toHaveLength(2);
    expect(moves.text).toMatch(/parking/i);
    expect(moves.text).toMatch(/desk/i);
  });

  it('[design 9] 96 AI pairs: Met-family requirement x confirmed link, without the draft pair', () => {
    const pairs = confirmedPages.flatMap((p) => p.reqIds.map((reqId) => ({ reqId, title: p.title })));
    expect(pairs).toHaveLength(96);
    expect(new Set(pairs.map((p) => `${p.reqId}|${p.title}`)).size).toBe(96);
  });

  it('[design 9] a full sample check is at most 112,500 tokens and leaves room for two eval runs', () => {
    const pairs = confirmedPages.reduce((n, p) => n + p.reqIds.length, 0);
    expect(pairs).toBe(SAMPLE_PAIRS);
    // test/ai/budget.test.ts recomputes 112,500 from these page texts, pair by pair.
    expect(SAMPLE_CHECK_TOKENS).toBeLessThanOrEqual(112_500);
    expect(SAMPLE_CHECK_TOKENS + 2 * EVAL_RUN_TOKENS).toBeLessThanOrEqual(DAILY_TOKEN_CAP);
  });

  it('[ours] ids expands single numbers and ranges into canonical requirement IDs', () => {
    expect(ids('AC', '3.1.11-15', '3.1.17')).toEqual([
      'AC.L2-3.1.11', 'AC.L2-3.1.12', 'AC.L2-3.1.13', 'AC.L2-3.1.14', 'AC.L2-3.1.15', 'AC.L2-3.1.17',
    ]);
  });

  it('[ours] storage format wraps each paragraph in <p> and escapes markup', () => {
    expect(toStorageFormat('One & two.\n\nUse <b> "now".')).toBe('<p>One &amp; two.</p><p>Use &lt;b&gt; &quot;now&quot;.</p>');
    const body = toStorageFormat(EVIDENCE_PAGES[0]!.text);
    expect(body.startsWith('<p>')).toBe(true);
    expect(body.endsWith('</p>')).toBe(true);
  });
});
