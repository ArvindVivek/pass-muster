import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Atlaskit tokens call matchMedia when they load; make sure the test DOM has one. Imports are hoisted, so this runs first.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
// The kit's JobProgress polls kit.getJob through @forge/bridge itself: every job here is still queued.
vi.mock('@forge/bridge', () => ({
  invoke: async (name: string) => (name === 'kit.getJob' ? { status: 'queued', step: 0, total: 3, message: '' } : undefined),
  view: { theme: { enable: async () => undefined } },
}));
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { SetupView } from '@contracts';
import { Glossary, GLOSSARY_KEY } from '../components/Glossary';
import { setTransport } from '../lib/api';
import { AI_TEXT, ADMIN_ONLY, OUTSIDE_TEXT, SetupTab } from './SetupTab';
import { SEED_FIRST_STEP, UNSEED_FIRST_STEP } from '../../../../src/seed/sampleCompany';

const base: SetupView = {
  projectKey: 'SECFIX', projects: [{ key: 'SECFIX', name: 'Security fixes' }, { key: 'OPS', name: 'Shop operations' }],
  aiOn: true, hasConfluence: true, seed: 'loaded', seedFailed: null, mcpUrl: 'https://example.atlassian.net/mcp/pass-muster', isAdmin: true,
};

function serve(v: SetupView) {
  setTransport(async (name) => (name === 'getSetup' ? { ok: true, data: v } : { ok: false, error: { code: 'INTERNAL', message: 'no' } }));
}

describe('SetupTab', () => {
  afterEach(cleanup);

  it('[ours] shows the AI text exactly, the judge guide and the three outside-tool steps', async () => {
    serve(base);
    render(<SetupTab go={() => {}} />);
    expect(await screen.findByText(AI_TEXT)).toBeTruthy();
    expect(AI_TEXT).toContain('up to 6 KB');
    expect(screen.getByText('Open Check the math.')).toBeTruthy();
    expect(screen.getByTestId('mcp-url').textContent).toBe(base.mcpUrl);
    expect(screen.getByText(/What is our working score\?/)).toBeTruthy();
    expect(screen.queryByText(ADMIN_ONLY)).toBeNull();
  });

  it('[ours] a non-admin sees the admin-only line and cannot change anything', async () => {
    serve({ ...base, isAdmin: false });
    render(<SetupTab go={() => {}} />);
    expect(await screen.findByText(ADMIN_ONLY)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Load sample company' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(true);
  });

  it('[ours] with no Confluence the sample section says where the evidence lives', async () => {
    serve({ ...base, hasConfluence: false, seed: 'none' });
    render(<SetupTab go={() => {}} />);
    expect(await screen.findByText('This site has no Confluence, so sample evidence is in Jira work items.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Load sample company' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('[ours] a failed sample load shows its plain reason, and the button offers Try again', async () => {
    const reason = 'The sample company did not finish loading. Try again.';
    serve({ ...base, seed: 'none', seedFailed: reason });
    render(<SetupTab go={() => {}} />);
    expect((await screen.findByRole('alert')).textContent).toBe(reason);
    expect((screen.getByRole('button', { name: 'Try again' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('[ours] shows the loading skeleton before the data arrives', () => {
    serve(base);
    render(<SetupTab go={() => {}} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });

  it('[ours] Save sits in the Settings card with what it saves, and its message shows beside it', async () => {
    const saved: unknown[] = [];
    setTransport(async (name, payload) => {
      if (name === 'getSetup') return { ok: true, data: base };
      if (name === 'saveSettings') { saved.push(payload); return { ok: true, data: { ...base, aiOn: false } }; }
      return { ok: false, error: { code: 'INTERNAL', message: 'no' } };
    });
    render(<SetupTab go={() => {}} />);
    const settings = await screen.findByRole('region', { name: 'Settings' });
    expect(within(settings).getByLabelText('Jira project')).toBeTruthy();
    expect((within(settings).getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(settings).getByRole('switch'));
    fireEvent.click(within(settings).getByRole('button', { name: 'Save' }));
    expect(await within(settings).findByText('Saved.')).toBeTruthy();
    expect(saved).toEqual([{ projectKey: 'SECFIX', aiOn: false }]);
    expect(within(settings).getByText('AI evidence check: Off')).toBeTruthy();
  });

  it('[ours] a sample company problem shows in the Sample company card, not beside Save', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setTransport(async (name) => (name === 'getSetup'
      ? { ok: true, data: { ...base, seed: 'none' } }
      : { ok: false, error: { code: 'CONFLICT', message: 'The sample company is already loading.' } }));
    render(<SetupTab go={() => {}} />);
    const sample = await screen.findByRole('region', { name: 'Sample company' });
    expect(within(sample).getByText('Not loaded yet.')).toBeTruthy();
    fireEvent.click(within(sample).getByRole('button', { name: 'Load sample company' }));
    expect(await within(sample).findByText('The sample company is already loading.')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Settings' })).queryByText('The sample company is already loading.')).toBeNull();
    spy.mockRestore();
  });

  it.each([
    ['Remove sample data', 'removeSample', 'loaded', `${UNSEED_FIRST_STEP}…`],
    ['Load sample company', 'seedSample', 'none', `${SEED_FIRST_STEP}…`],
  ] as const)('[ours] while the %s job waits to start, its bar names the first step', async (button, call, seed, line) => {
    setTransport(async (name) => {
      if (name === 'getSetup') return { ok: true, data: { ...base, seed } };
      if (name === call) return { ok: true, data: { jobId: `job-waiting-${call}` } };
      return { ok: false, error: { code: 'INTERNAL', message: 'no' } };
    });
    render(<SetupTab go={() => {}} />);
    const sample = await screen.findByRole('region', { name: 'Sample company' });
    fireEvent.click(within(sample).getByRole('button', { name: button }));
    expect(await within(sample).findByText(line)).toBeTruthy();
    expect(within(sample).queryByText('Waiting to start…')).toBeNull();
  });

  it('[ours] says what the outside tool can do before it names the connector, and explains "MCP server"', async () => {
    serve(base);
    render(<SetupTab go={() => {}} />);
    const card = await screen.findByRole('region', { name: 'Connect an outside AI tool' });
    expect(within(card).getByText(OUTSIDE_TEXT)).toBeTruthy();
    expect(OUTSIDE_TEXT).toMatch(/cannot change anything/);
    expect(card.textContent).toContain('add a connector with this address. Most tools call it an MCP server.');
    expect(card.textContent!.indexOf(OUTSIDE_TEXT)).toBeLessThan(card.textContent!.indexOf('MCP'));
    // The judge guide points at the card by what it is, not by a term it has not explained.
    expect(screen.getByRole('region', { name: 'Judge guide' }).textContent).not.toContain('MCP');
  });
});

describe('Glossary', () => {
  beforeEach(() => {
    window.localStorage.removeItem(GLOSSARY_KEY);
  });
  afterEach(cleanup);

  it('[ours] shows the exact line once, hides after Dismiss, and stays hidden on remount', () => {
    const first = render(<Glossary />);
    expect(screen.getByText(/Fix plan: what the rules call a POA&M \(plan of action and milestones\)\./)).toBeTruthy();
    expect(screen.getByText(/Affirming Official: the senior person who signs\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(/Fix plan: what the rules call/)).toBeNull();
    first.unmount();
    render(<Glossary />);
    expect(screen.queryByText(/Fix plan: what the rules call/)).toBeNull();
  });

  it('[ours] explains CUI, which the official requirement names in the list use', () => {
    render(<Glossary />);
    expect(screen.getByText(/CUI: controlled unclassified information, the government data these rules protect\.$/)).toBeTruthy();
  });
});
