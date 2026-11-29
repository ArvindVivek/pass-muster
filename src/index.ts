// Seam (main session): the handler exports named in manifest.yml.
// Each is a stub until its package lands (resolver A2, trigger A2, actions A4). The three kit
// handlers become re-exports at the Dec 5 kit sync:
//   export { jobConsumer as kitJobConsumer, reaperTrigger as kitReaper, installTrigger as kitInstall } from './kit';
// plus one registerMigrations(appMigrations) call (contract C10, C11).
import { BRAND } from './brand';

export const NOT_BUILT = `${BRAND.displayName}: this part is not built yet.`;

function stub(name: string) {
  return async (): Promise<{ ok: false; message: string }> => {
    console.error(`[${BRAND.slug}] handler ${name} called before it was built`);
    return { ok: false, message: NOT_BUILT };
  };
}

export const resolver = stub('resolver');
export const trigger = stub('trigger');
export const actions = stub('actions');
export const kitJobConsumer = stub('kitJobConsumer');
export const kitReaper = stub('kitReaper');
export const kitInstall = stub('kitInstall');
