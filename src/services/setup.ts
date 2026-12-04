// Setup (docs/design.md sections 5 and 6): the project picker, the AI switch, whether the site has
// Confluence, the sample company state and the MCP address. Saving is for Jira admins only; the
// resolver checks that before it gets here.
import { getAppContext } from '@forge/api';
import type { SetupView } from '../contracts';
import { getSeedState, getSettings, updateSettings } from '../store/settings';
import { CallError, hasPermission } from './access';
import { probeConfluence } from './confluence';
import { listProjects } from './jira';
import { seedFailure } from './seedStatus';

/** The address outside MCP clients connect to (design 8). */
export function mcpUrl(): string {
  try {
    return `https://mcp.atlassian.com/forge/${getAppContext().appAri.appId}`;
  } catch {
    return 'https://mcp.atlassian.com/forge/';
  }
}

/**
 * Whether the site has Confluence, kept in KVS once the probe says yes (design 6). A stored no is
 * asked again on each Setup view, because Confluence can be added later: an install whose app
 * side came after Jira first stored no and then never offered Confluence evidence (Dec 4). The
 * probe runs as the app, because it asks about the site, not about the person. An unclear answer
 * is not stored.
 */
export async function confluenceKnown(current: boolean | null): Promise<boolean | null> {
  if (current === true) return true;
  try {
    const found = await probeConfluence('app');
    if (found !== null) await updateSettings({ hasConfluence: found });
    return found;
  } catch (e) {
    console.error('[setup] Confluence probe failed', e);
    return null;
  }
}

async function projectsFor(): Promise<{ key: string; name: string }[]> {
  try {
    return await listProjects('user');
  } catch (e) {
    console.error('[setup] could not list projects', e);
    return [];
  }
}

export async function getSetupView(accountId: string): Promise<SetupView> {
  const [settings, seed, isAdmin, projects] = await Promise.all([
    getSettings(), getSeedState(), hasPermission(accountId, 'ADMINISTER'), projectsFor(),
  ]);
  const hasConfluence = await confluenceKnown(settings.hasConfluence);
  return {
    projectKey: settings.projectKey, projects, aiOn: settings.aiOn, hasConfluence,
    seed: seed.state, seedFailed: await seedFailure(seed), mcpUrl: mcpUrl(), isAdmin,
  };
}

/** Saves the project and the AI switch. The project must be one the admin can see in Jira. */
export async function saveSettings(accountId: string, input: { projectKey?: unknown; aiOn?: unknown }): Promise<SetupView> {
  if (typeof input.aiOn !== 'boolean') throw new CallError('BAD_INPUT', 'Turn AI on or off.');
  const key = input.projectKey ?? null;
  if (key !== null) {
    if (typeof key !== 'string' || !/^[A-Z][A-Z0-9_]{0,31}$/.test(key)) throw new CallError('BAD_INPUT', 'Pick a project from the list.');
    const projects = await listProjects('user');
    if (!projects.some((p) => p.key === key)) throw new CallError('BAD_INPUT', 'Pick a project from the list.');
  }
  await updateSettings({ projectKey: key, aiOn: input.aiOn });
  return getSetupView(accountId);
}
