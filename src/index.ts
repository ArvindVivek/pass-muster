// Seam (main session): the handler exports named in manifest.yml.
// The three kit handlers are the kit's own (contract C10). The kit's settings are set once at
// module load, before any handler runs: the daily token cap from the measured budget (design
// section 12) and the name the kit's own messages use. The app's tables are registered at load
// too, so the kit's install trigger and reaper create them after the kit's DDL (C11). The app's
// job types are registered at load as well, so the kit's job consumer can find their steps.
// Each Rovo and MCP action has its own handler, so none has to work out which action ran.
import { DAILY_TOKEN_CAP } from './ai/budget';
import { BRAND } from './brand';
import { init, makePersonalDataHandler, registerMigrations } from './kit';
import { registerJobs } from './jobs/register';
import { privacyAdapter } from './privacy/adapter';
import { APP_MIGRATIONS } from './store/schema';

init({ dailyTokens: DAILY_TOKEN_CAP, appName: BRAND.displayName });
registerMigrations(APP_MIGRATIONS);
registerJobs();

export { jobConsumer as kitJobConsumer, reaperTrigger as kitReaper, installTrigger as kitInstall } from './kit';
// The weekly personal data report (kit C20): the kit adds its kit_job owners to the app's ids.
export const personalData = makePersonalDataHandler(privacyAdapter);
export { handler as resolver } from './handlers/resolver';
export { onIssueUpdated as trigger } from './handlers/trigger';
export { getScoreAction, checkPlanAction, listGapsAction, shortestPathAction, whatIfAction } from './handlers/actions';
