import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Verdict } from '../../src/ai/schema';
import type { EvalResult } from '../../src/kit/types';

vi.mock('../../src/ai/checkEvidence', () => ({ checkEvidence: vi.fn() }));

// The kit barrel needs the Forge runtime, so runEval is replaced with the same flow minus storage:
// call run for every item (null when it throws), then score. The kit's own tests cover storage.
const kit = vi.hoisted(() => ({
  runEval: vi.fn(
    async (
      setId: string,
      items: { input: unknown; label: unknown }[],
      run: (i: unknown) => Promise<unknown>,
      score: (pairs: { predicted: unknown; label: unknown }[]) => Record<string, number>,
    ) => {
      const pairs = await Promise.all(
        items.map(async (it) => {
          try {
            return { predicted: await run(it.input), label: it.label };
          } catch {
            return { predicted: null, label: it.label };
          }
        }),
      );
      return {
        setId,
        n: items.length,
        metrics: { ...score(pairs), n: items.length },
        labelsHash: 'l',
        promptHash: 'p',
        ranAt: '2026-11-28T00:00:00.000Z',
      };
    },
  ),
  lastEval: vi.fn(),
  canRerun: vi.fn(),
}));
vi.mock('../../src/kit', () => kit);

import { checkEvidence } from '../../src/ai/checkEvidence';
import { baselineRows, EVAL_SET_ID, evalItems, runEvidenceEval } from '../../src/eval/runEvidenceEval';

const mockCheck = vi.mocked(checkEvidence);
const ok = (verdict: Verdict) => ({
  ok: true as const,
  data: { verdict, quote: '', reason: '' },
  usage: { inputTokens: 0, outputTokens: 0, costUsd: 0, cached: false },
});

beforeEach(() => mockCheck.mockReset());

describe('runEvidenceEval', () => {
  it('[ours] runs the frozen 40-pair set under its set id', async () => {
    mockCheck.mockResolvedValue(ok('on_topic') as never);
    const result = await runEvidenceEval();
    expect(EVAL_SET_ID).toBe('co-evidence-40');
    expect(result.setId).toBe('co-evidence-40');
    expect(result.n).toBe(40);
    expect(mockCheck).toHaveBeenCalledTimes(40);
    const first = mockCheck.mock.calls[0]![0];
    expect(Object.keys(first).sort()).toEqual(['kind', 'req', 'text', 'title']);
  });

  it('[design 10] writes flat metric keys for all three rows plus recall', async () => {
    // A perfect checker returns each item's own label.
    const labels = evalItems().map((i) => i.input.label);
    let n = 0;
    mockCheck.mockImplementation((async () => ok(labels[n++]!)) as never);
    const { metrics } = await runEvidenceEval();
    expect(metrics['pass_muster.accuracy']).toBe(1);
    expect(metrics['pass_muster.offTopicCalledOnTopic']).toBe(0);
    expect(metrics['pass_muster.n']).toBe(40);
    expect(metrics['pass_muster.recall.on_topic']).toBe(1);
    expect(metrics['pass_muster.recall.partly']).toBe(1);
    expect(metrics['pass_muster.recall.off_topic']).toBe(1);
    expect(metrics['link_exists.accuracy']).toBe(16 / 40);
    expect(metrics['link_exists.offTopicCalledOnTopic']).toBe(12);
    expect(metrics['link_exists.n']).toBe(40);
    expect(metrics['keyword.accuracy']).toBe(11 / 40);
    expect(metrics['keyword.offTopicCalledOnTopic']).toBe(3);
    expect(metrics['keyword.n']).toBe(40);
  });

  it('[ours] a failed check is recorded as wrong, not as a verdict', async () => {
    mockCheck.mockResolvedValue({ ok: false, reason: 'timeout' } as never);
    const { metrics } = await runEvidenceEval();
    expect(metrics['pass_muster.accuracy']).toBe(0);
    expect(metrics['pass_muster.offTopicCalledOnTopic']).toBe(0);
  });
});

describe('baselineRows', () => {
  it('[ours] reads the three rows back from a stored result', async () => {
    mockCheck.mockResolvedValue(ok('on_topic') as never);
    const result = await runEvidenceEval();
    expect(baselineRows(result)).toEqual([
      { name: 'link_exists', accuracy: 16 / 40, offTopicCalledOnTopic: 12, n: 40 },
      { name: 'keyword', accuracy: 11 / 40, offTopicCalledOnTopic: 3, n: 40 },
      { name: 'pass_muster', accuracy: 16 / 40, offTopicCalledOnTopic: 12, n: 40 },
    ]);
  });

  it('[ours] with no stored result it computes the two baselines and omits the Pass Muster row', () => {
    expect(baselineRows(null)).toEqual([
      { name: 'link_exists', accuracy: 16 / 40, offTopicCalledOnTopic: 12, n: 40 },
      { name: 'keyword', accuracy: 11 / 40, offTopicCalledOnTopic: 3, n: 40 },
    ]);
  });

  it('[ours] a result without our keys still gets the offline baselines', () => {
    const odd: EvalResult = { setId: 'x', n: 40, metrics: { n: 40 }, labelsHash: '', promptHash: '', ranAt: '' };
    expect(baselineRows(odd).map((r) => r.name)).toEqual(['link_exists', 'keyword']);
  });
});
