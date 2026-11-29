import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EvalResult, JobStepContext } from '../../src/kit/types';
import type { EvalJobState } from '../../src/eval/evalJob';

const mocks = vi.hoisted(() => ({
  canRerun: vi.fn(),
  lastEval: vi.fn(),
  runEvidenceEval: vi.fn(),
}));
vi.mock('../../src/kit', async () => ({
  canRerun: mocks.canRerun,
  lastEval: mocks.lastEval,
  KitUserError: (await import('../../src/kit/internal/errors')).KitUserError,
}));
vi.mock('../../src/eval/runEvidenceEval', () => ({
  EVAL_SET_ID: 'co-evidence-40',
  evalItems: () => new Array(40).fill(0),
  runEvidenceEval: mocks.runEvidenceEval,
}));

import { evalJobSteps } from '../../src/eval/evalJob';

const result = (ranAt: string): EvalResult => ({
  setId: 'co-evidence-40',
  n: 40,
  metrics: { 'pass_muster.accuracy': 0.85 },
  labelsHash: 'l',
  promptHash: 'p',
  ranAt,
});

function ctx(step: number, state?: EvalJobState) {
  const progress = vi.fn(async () => undefined);
  return {
    progress,
    ctx: { jobId: 'j', payload: {}, state, step, attempt: 1, progress } as JobStepContext<Record<string, never>, EvalJobState>,
  };
}

beforeEach(() => {
  mocks.canRerun.mockReset();
  mocks.lastEval.mockReset();
  mocks.runEvidenceEval.mockReset();
});

describe('evalJobSteps', () => {
  it('[ours] has the three steps from the design', () => {
    expect(evalJobSteps).toHaveLength(3);
  });

  it('[ours] step 1 fails plainly when today\'s run is used up', async () => {
    mocks.canRerun.mockResolvedValue(false);
    await expect(evalJobSteps[0]!.run(ctx(0).ctx)).rejects.toMatchObject({
      name: 'KitUserError',
      message: 'The check ran today already. Try again tomorrow.',
    });
  });

  it('[ours] step 2 runs the eval once and a retry reuses the stored result', async () => {
    mocks.canRerun.mockResolvedValue(true);
    const s1 = await evalJobSteps[0]!.run(ctx(0).ctx);
    expect(s1.n).toBe(40);

    mocks.lastEval.mockResolvedValue(null);
    mocks.runEvidenceEval.mockResolvedValue(result('2999-01-01T00:00:00.000Z'));
    const s2 = await evalJobSteps[1]!.run(ctx(1, s1).ctx);
    expect(mocks.runEvidenceEval).toHaveBeenCalledTimes(1);

    // Crash before s2 was saved: the run is already stored, so the retry does not run again.
    mocks.lastEval.mockResolvedValue(result('2999-01-01T00:00:00.000Z'));
    const retry = await evalJobSteps[1]!.run(ctx(1, s1).ctx);
    expect(mocks.runEvidenceEval).toHaveBeenCalledTimes(1);
    expect(retry.result).toEqual(s2.result);
  });

  it('[ours] step 2 ignores a stored result from an earlier day', async () => {
    const state: EvalJobState = { startedAt: '2026-11-28T10:00:00.000Z', n: 40 };
    mocks.lastEval.mockResolvedValue(result('2026-11-27T10:00:00.000Z'));
    mocks.runEvidenceEval.mockResolvedValue(result('2026-11-28T10:01:00.000Z'));
    const next = await evalJobSteps[1]!.run(ctx(1, state).ctx);
    expect(mocks.runEvidenceEval).toHaveBeenCalledTimes(1);
    expect(next.result?.ranAt).toBe('2026-11-28T10:01:00.000Z');
  });

  it('[ours] step 3 reports the count in plain words', async () => {
    const state: EvalJobState = { startedAt: 'x', n: 40, result: result('y') };
    const { ctx: c, progress } = ctx(2, state);
    await evalJobSteps[2]!.run(c);
    expect(progress).toHaveBeenCalledWith('Done: 34 of 40 pairs matched the label');
  });
});
