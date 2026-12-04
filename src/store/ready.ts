// A fresh install has no tables until the kit's migrate job runs, about 1.5 minutes after install
// (the install trigger queues it). Until then every read fails with MySQL error 1146. Rather than
// show an error, the resolver runs the migrations itself on the first such failure and retries.
// runMigrations skips names already applied, so the job and this path never apply a statement twice.
import { runMigrations } from '../kit';
import { APP_MIGRATIONS } from './schema';

/** MySQL's "table doesn't exist". Forge SQL puts it on the error's context.debug (seen live, Dec 4). */
const NO_SUCH_TABLE = { code: 'ER_NO_SUCH_TABLE', errno: 1146 };

function hasCode(v: unknown): boolean {
  if (!v || typeof v !== 'object') return false;
  const o = v as { code?: unknown; errno?: unknown };
  return o.code === NO_SUCH_TABLE.code || o.errno === NO_SUCH_TABLE.errno;
}

/** True when an error (or its debug context or cause) says a table is missing. */
export function isMissingTable(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const err = e as { context?: { debug?: unknown }; cause?: unknown; message?: unknown };
  if (hasCode(err) || hasCode(err.context?.debug) || hasCode(err.cause)) return true;
  return typeof err.message === 'string' && err.message.includes(NO_SUCH_TABLE.code);
}

// Calls that arrive together share one run. Module memory holds only this promise, never tenant data.
let running: Promise<boolean> | null = null;

/** Runs every migration now. False when it failed (the caller then says "setting up" and the page polls). */
export function migrateNow(): Promise<boolean> {
  running ??= runMigrations(APP_MIGRATIONS)
    .then(() => true, (e: unknown) => {
      console.error('[ready] migrations on first use failed', e);
      return false;
    })
    .finally(() => { running = null; });
  return running;
}
