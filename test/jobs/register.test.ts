import { describe, expect, it, vi } from 'vitest';

const defineJob = vi.hoisted(() => vi.fn());
vi.mock('../../src/kit', async (importOriginal) => ({ ...(await importOriginal<object>()), defineJob }));

import { evalJobSteps } from '../../src/eval/evalJob';
import { JOB, idemKey, registerJobs } from '../../src/jobs/register';
import { seedJobSteps, unseedJobSteps } from '../../src/seed/seedJob';

describe('job registration', () => {
  it('[design 2] every Pass Muster job type is registered with the kit, with its steps', () => {
    defineJob.mockClear();
    expect(registerJobs()).toEqual(['co.seed', 'co.unseed', 'co.evidence', 'co.eval']);
    const byType = new Map(defineJob.mock.calls.map(([type, steps]) => [type as string, steps as { name: string }[]]));
    expect([...byType.keys()]).toEqual(Object.values(JOB));
    expect(byType.get(JOB.seed)).toBe(seedJobSteps);
    expect(byType.get(JOB.unseed)).toBe(unseedJobSteps);
    expect(byType.get(JOB.eval)).toBe(evalJobSteps);
    // The evidence job is built per set of text readers; 2 code steps, 10 AI steps of 12 pairs,
    // and the finish step that leaves counts only in the state kit.getJob shows.
    expect(byType.get(JOB.evidence)).toHaveLength(13);
    for (const steps of byType.values()) for (const s of steps) expect(s.name).toMatch(/\S/);
  });

  it('[design 2] idempotency keys: one seed and one unseed per minute, one key per eval run', () => {
    expect(idemKey.seed('2026-11-28T14:05:09Z')).toBe('seed:2026-11-28T14:05');
    expect(idemKey.seed('2026-11-28T14:05:59Z')).toBe(idemKey.seed('2026-11-28T14:05:01Z'));
    expect(idemKey.seed('2026-11-28T14:06:00Z')).not.toBe(idemKey.seed('2026-11-28T14:05:59Z'));
    expect(idemKey.unseed('2026-11-28T14:05:09Z')).toBe('unseed:2026-11-28T14:05');
    expect(idemKey.unseed('2026-11-28T14:06:00Z')).not.toBe(idemKey.unseed('2026-11-28T14:05:09Z'));
    expect(idemKey.eval('2026-11-28T23:59:00Z', null)).toBe('eval:co-evidence-40:2026-11-28');
    // A run from an earlier day does not count against today.
    expect(idemKey.eval('2026-11-28T23:59:00Z', '2026-11-27T10:00:00.000Z')).toBe('eval:co-evidence-40:2026-11-28');
    // The second run today gets its own key, so it is a new job, not the first run's.
    expect(idemKey.eval('2026-11-28T23:59:00Z', '2026-11-28T10:00:00.000Z'))
      .toBe('eval:co-evidence-40:2026-11-28:after-2026-11-28T10:00:00.000Z');
  });
});
