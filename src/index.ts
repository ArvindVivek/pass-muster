// Seam (main session): the handler exports named in manifest.yml.
// The three kit handlers are the kit's own (contract C10). The app's tables are registered once at
// module load, so the kit's install trigger and reaper create them after the kit's DDL (C11). The
// app's job types are registered at load too, so the kit's job consumer can find their steps.
// Each Rovo and MCP action has its own handler, so none has to work out which action ran.
import { registerMigrations } from './kit';
import { registerJobs } from './jobs/register';
import { APP_MIGRATIONS } from './store/schema';

registerMigrations(APP_MIGRATIONS);
registerJobs();

export { jobConsumer as kitJobConsumer, reaperTrigger as kitReaper, installTrigger as kitInstall } from './kit';
export { handler as resolver } from './handlers/resolver';
export { onIssueUpdated as trigger } from './handlers/trigger';
export { getScoreAction, checkPlanAction, listGapsAction, shortestPathAction, whatIfAction } from './handlers/actions';
