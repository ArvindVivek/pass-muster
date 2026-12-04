// A fresh install before its tables exist (src/store/ready.ts): spotting MySQL 1146 and running the
// migrations once for calls that arrive together.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const runMigrations = vi.hoisted(() => vi.fn());
vi.mock('../../src/kit', () => ({ runMigrations }));

import { isMissingTable, migrateNow } from '../../src/store/ready';
import { APP_MIGRATIONS } from '../../src/store/schema';

beforeEach(() => {
  runMigrations.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('spotting a missing table', () => {
  it('[ours] finds the code on context.debug, where Forge SQL put it live', () => {
    const e = Object.assign(new Error('Unknown SQL execution error'), { context: { debug: { code: 'ER_NO_SUCH_TABLE', errno: 1146 } } });
    expect(isMissingTable(e)).toBe(true);
  });

  it('[ours] finds it on the error itself, on its cause, or by errno alone', () => {
    expect(isMissingTable({ code: 'ER_NO_SUCH_TABLE' })).toBe(true);
    expect(isMissingTable({ cause: { errno: 1146 } })).toBe(true);
  });

  it('[ours] other errors are not a missing table', () => {
    expect(isMissingTable(new Error('timeout'))).toBe(false);
    expect(isMissingTable({ context: { debug: { errno: 1062 } } })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });
});

describe('running the migrations on first use', () => {
  it('[ours] runs the app migrations once for calls that arrive together', async () => {
    let finish = (): void => undefined;
    runMigrations.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    const both = Promise.all([migrateNow(), migrateNow()]);
    finish();
    expect(await both).toEqual([true, true]);
    expect(runMigrations).toHaveBeenCalledTimes(1);
    expect(runMigrations).toHaveBeenCalledWith(APP_MIGRATIONS);
  });

  it('[ours] a failed run says false and the next call tries again', async () => {
    runMigrations.mockRejectedValueOnce(new Error('lock wait timeout'));
    expect(await migrateNow()).toBe(false);
    runMigrations.mockResolvedValueOnce(undefined);
    expect(await migrateNow()).toBe(true);
    expect(runMigrations).toHaveBeenCalledTimes(2);
  });
});
