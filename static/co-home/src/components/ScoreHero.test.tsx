import { describe, expect, it } from 'vitest';
import { computeScore } from '@engine';
import { sampleEngineState } from '../../../../src/seed/sampleCompany';
import { FIX_PLAN_TEXT } from './PlanVerdict';
import { gapBreakdown, minusSigns, PLAN_MARK } from './ScoreHero';
import { PATH_TITLE } from './ShortestPath';

describe('[ours] number format: a real minus sign', () => {
  it('[ours] a hyphen before a number becomes a minus sign', () => {
    expect(minusSigns('-203')).toBe('−203');
    expect(minusSigns('The lowest score is -203.')).toBe('The lowest score is −203.');
    expect(minusSigns('(-5 points)')).toBe('(−5 points)');
  });

  it('[ours] hyphens inside IDs, ranges and words stay as they are', () => {
    expect(minusSigns('IA.L2-3.5.3')).toBe('IA.L2-3.5.3');
    expect(minusSigns('the 180-day deadline')).toBe('the 180-day deadline');
    expect(minusSigns('a 5-point gap')).toBe('a 5-point gap');
    expect(minusSigns('SECFIX-12')).toBe('SECFIX-12');
  });
});

describe('[ours] where the points went, on the score card', () => {
  const gap = (reqId: string, cost: number) => ({ reqId, cost, partial: 'none' as const });

  it('[ours] groups the open gaps by what each costs, dearest first', () => {
    const gaps = [gap('a', 5), gap('b', 1), gap('c', 5), gap('d', 3), gap('e', 1), gap('f', 1)];
    expect(gapBreakdown(gaps)).toEqual([
      { cost: 5, count: 2, lost: 10, text: '2 gaps worth 5 points each' },
      { cost: 3, count: 1, lost: 3, text: '1 gap worth 3 points' },
      { cost: 1, count: 3, lost: 3, text: '3 gaps worth 1 point each' },
    ]);
  });

  it('[ours] one gap reads as one gap, and no gaps gives no lines', () => {
    expect(gapBreakdown([gap('a', 1)]).map((g) => g.text)).toEqual(['1 gap worth 1 point']);
    expect(gapBreakdown([])).toEqual([]);
  });

  it('[ours] the lines add up to the points the engine says are lost, for the sample company', () => {
    const score = computeScore(sampleEngineState('2026-12-09'));
    const lines = gapBreakdown(score.gaps);
    expect(lines.map((g) => [g.count, g.cost])).toEqual([[3, 5], [1, 3], [8, 1]]);
    expect(lines.reduce((sum, g) => sum + g.lost, 0)).toBe(score.lost);
    expect(lines.reduce((sum, g) => sum + g.count, 0)).toBe(score.gaps.length);
  });
});

describe('[170.21(a)(2)(i)] the mark on the score meter', () => {
  it('[170.21(a)(2)(i)] sits at 88, the score a fix plan needs', () => {
    expect(PLAN_MARK).toBe(88);
  });
});

describe('[ours] plain words on the Board cards', () => {
  it('[ours] the next-steps card is titled with the question it answers', () => {
    expect(PATH_TITLE).toBe('What to do next');
  });

  it('[ours] "fix plan" is explained in one sentence, with no rule jargon', () => {
    expect(FIX_PLAN_TEXT).toMatch(/^A fix plan is /);
    expect(FIX_PLAN_TEXT).not.toMatch(/POA&M|CMMC/);
    expect(FIX_PLAN_TEXT.trim().split(/\.\s/).length).toBe(1);
  });
});
