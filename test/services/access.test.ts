// Access checks (docs/design.md section 5): Jira's mypermissions for the configured project,
// Jira admins only before a project is set, ANY always, answers cached 60 s per account.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/api', async () => (await import('../../src/kit/testing/api')).apiModule());
vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());

import { fakeApi } from '../../src/kit/testing/api';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { CALL_PERMISSION } from '../../src/contracts';
import {
  clearPermissionCache, deniedMessage, hasPermission, NEEDS_SETUP_MESSAGE, PERMISSION_CACHE_MS, type Permission,
} from '../../src/services/access';
import { updateSettings } from '../../src/store/settings';

type Grant = { BROWSE_PROJECTS: boolean; EDIT_ISSUES: boolean; ADMINISTER: boolean };

function jiraSays(g: Grant): void {
  fakeApi.on('GET', /^\/rest\/api\/3\/mypermissions\?/, () => ({
    status: 200,
    body: { permissions: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { havePermission: v }])) },
  }));
}

const VIEWER: Grant = { BROWSE_PROJECTS: true, EDIT_ISSUES: false, ADMINISTER: false };
const EDITOR: Grant = { BROWSE_PROJECTS: true, EDIT_ISSUES: true, ADMINISTER: false };
const ADMIN: Grant = { BROWSE_PROJECTS: true, EDIT_ISSUES: true, ADMINISTER: true };
const OUTSIDER: Grant = { BROWSE_PROJECTS: false, EDIT_ISSUES: false, ADMINISTER: false };
// A Jira admin with no role in the project: admin rights do not imply project rights.
const ADMIN_ONLY: Grant = { BROWSE_PROJECTS: false, EDIT_ISSUES: false, ADMINISTER: true };

beforeEach(async () => {
  fakeApi.reset();
  fakeKvs.reset();
  clearPermissionCache();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the permission matrix with project SECFIX set', () => {
  beforeEach(async () => {
    await updateSettings({ projectKey: 'SECFIX' });
  });

  const cases: [string, Grant, Record<Permission, boolean>][] = [
    ['an outsider', OUTSIDER, { ANY: true, BROWSE_PROJECTS: false, EDIT_ISSUES: false, ADMINISTER: false }],
    ['a viewer', VIEWER, { ANY: true, BROWSE_PROJECTS: true, EDIT_ISSUES: false, ADMINISTER: false }],
    ['an editor', EDITOR, { ANY: true, BROWSE_PROJECTS: true, EDIT_ISSUES: true, ADMINISTER: false }],
    ['an admin', ADMIN, { ANY: true, BROWSE_PROJECTS: true, EDIT_ISSUES: true, ADMINISTER: true }],
    ['an admin outside the project', ADMIN_ONLY, { ANY: true, BROWSE_PROJECTS: false, EDIT_ISSUES: false, ADMINISTER: true }],
  ];
  for (const [who, grant, expected] of cases) {
    it(`[design 5] ${who}`, async () => {
      jiraSays(grant);
      for (const need of Object.keys(expected) as Permission[]) {
        expect(await hasPermission(`acc-${who}`, need), need).toBe(expected[need]);
      }
    });
  }

  it('[design 5] every resolver call maps to its permission for a viewer', async () => {
    jiraSays(VIEWER);
    const allowed = new Set<string>();
    for (const [call, need] of Object.entries(CALL_PERMISSION)) if (await hasPermission('acc-v', need)) allowed.add(call);
    expect([...allowed].sort()).toEqual(
      ['exportCsv', 'getBoard', 'getJob', 'getMath', 'getPlan', 'getSetup', 'recheck', 'startEvidenceCheck'],
    );
  });

  it('[design 5] asks Jira about the configured project, as the user', async () => {
    jiraSays(EDITOR);
    await hasPermission('acc-1', 'EDIT_ISSUES');
    const [call] = fakeApi.find('GET', /mypermissions/);
    expect(call!.as).toBe('user');
    expect(call!.path).toContain('projectKey=SECFIX');
    expect(call!.path).toContain('permissions=BROWSE_PROJECTS%2CEDIT_ISSUES%2CADMINISTER');
  });
});

describe('before a project is set', () => {
  it('[design 5] only Jira admins pass, whatever the need; ANY still passes', async () => {
    jiraSays(EDITOR);
    expect(await hasPermission('acc-e', 'BROWSE_PROJECTS')).toBe(false);
    expect(await hasPermission('acc-e', 'EDIT_ISSUES')).toBe(false);
    expect(await hasPermission('acc-e', 'ANY')).toBe(true);
    clearPermissionCache();
    jiraSays(ADMIN_ONLY);
    expect(await hasPermission('acc-a', 'BROWSE_PROJECTS')).toBe(true);
    expect(await hasPermission('acc-a', 'ADMINISTER')).toBe(true);
    expect(fakeApi.find('GET', /mypermissions/)[0]!.path).not.toContain('projectKey');
  });

  it('[design 5] the refusal says to ask an admin to set up Pass Muster', () => {
    expect(deniedMessage('getBoard', 'BROWSE_PROJECTS', null)).toBe(NEEDS_SETUP_MESSAGE);
    expect(NEEDS_SETUP_MESSAGE).toBe('Ask a Jira admin to set up Pass Muster.');
  });
});

describe('the cache and failures', () => {
  beforeEach(async () => {
    await updateSettings({ projectKey: 'SECFIX' });
  });

  it('[design 5] one Jira call per account per 60 s, then a fresh one', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-28T10:00:00Z'));
    jiraSays(EDITOR);
    await hasPermission('acc-1', 'BROWSE_PROJECTS');
    await hasPermission('acc-1', 'EDIT_ISSUES');
    await hasPermission('acc-2', 'EDIT_ISSUES');
    expect(fakeApi.find('GET', /mypermissions/)).toHaveLength(2);
    vi.setSystemTime(new Date(Date.now() + PERMISSION_CACHE_MS - 1));
    await hasPermission('acc-1', 'EDIT_ISSUES');
    expect(fakeApi.find('GET', /mypermissions/)).toHaveLength(2);
    vi.setSystemTime(new Date(Date.now() + 2));
    await hasPermission('acc-1', 'EDIT_ISSUES');
    expect(fakeApi.find('GET', /mypermissions/)).toHaveLength(3);
  });

  it('[ours] a Jira failure is a no, logged, and never cached', async () => {
    fakeApi.on('GET', /mypermissions/, () => ({ status: 500 }));
    expect(await hasPermission('acc-1', 'BROWSE_PROJECTS')).toBe(false);
    expect(console.error).toHaveBeenCalled();
    jiraSays(VIEWER);
    expect(await hasPermission('acc-1', 'BROWSE_PROJECTS')).toBe(true);
  });

  it('[ours] the cache key names the install: a yes on one site never answers for another', async () => {
    jiraSays(ADMIN);
    fakeApi.installId = 'install-a';
    expect(await hasPermission('acc-1', 'ADMINISTER')).toBe(true);
    jiraSays(OUTSIDER);
    fakeApi.installId = 'install-b';
    expect(await hasPermission('acc-1', 'ADMINISTER')).toBe(false);
    expect(fakeApi.find('GET', /mypermissions/)).toHaveLength(2);
  });

  it('[ours] with no install id the cache is never read or written', async () => {
    // A yes cached under a real install, then the install id goes missing.
    jiraSays(ADMIN);
    expect(await hasPermission('acc-1', 'ADMINISTER')).toBe(true);
    fakeApi.installId = '';
    jiraSays(OUTSIDER);
    expect(await hasPermission('acc-1', 'ADMINISTER')).toBe(false);   // not read: Jira is asked
    jiraSays(ADMIN);
    expect(await hasPermission('acc-2', 'ADMINISTER')).toBe(true);
    jiraSays(OUTSIDER);
    expect(await hasPermission('acc-2', 'ADMINISTER')).toBe(false);   // not written: asked again
    expect(fakeApi.find('GET', /mypermissions/)).toHaveLength(4);
  });

  it('[ours] when the install id cannot be read at all, a Jira failure is still a no', async () => {
    Object.defineProperty(fakeApi, 'installId', {
      configurable: true,
      get: () => { throw new Error('no app context'); },
    });
    try {
      fakeApi.on('GET', /mypermissions/, () => ({ status: 500 }));
      expect(await hasPermission('acc-1', 'BROWSE_PROJECTS')).toBe(false);
      jiraSays(VIEWER);
      expect(await hasPermission('acc-1', 'BROWSE_PROJECTS')).toBe(true);
      jiraSays(OUTSIDER);
      expect(await hasPermission('acc-1', 'BROWSE_PROJECTS')).toBe(false);
    } finally {
      delete (fakeApi as { installId?: string }).installId;
      fakeApi.reset();
    }
  });

  it('[ours] an empty account id never passes and never calls Jira', async () => {
    jiraSays(ADMIN);
    expect(await hasPermission('', 'BROWSE_PROJECTS')).toBe(false);
    expect(fakeApi.requests).toHaveLength(0);
  });

  it('[design 5] the refusal wording names the project and the kind of access', () => {
    expect(deniedMessage('getBoard', 'BROWSE_PROJECTS', 'SECFIX')).toBe('You need access to project SECFIX to see this.');
    expect(deniedMessage('setStatus', 'EDIT_ISSUES', 'SECFIX')).toBe('You need permission to edit work items in project SECFIX to change this.');
    expect(deniedMessage('saveSettings', 'ADMINISTER', 'SECFIX')).toBe('Only a Jira admin can change Setup.');
    expect(deniedMessage('startEval', 'ADMINISTER', 'SECFIX')).toBe('Only a Jira admin can do this.');
  });
});
