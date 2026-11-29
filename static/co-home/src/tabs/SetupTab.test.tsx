import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Atlaskit tokens call matchMedia when they load; make sure the test DOM has one. Imports are hoisted, so this runs first.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { SetupView } from '@contracts';
import { Glossary, GLOSSARY_KEY } from '../components/Glossary';
import { setTransport } from '../lib/api';
import { AI_TEXT, ADMIN_ONLY, SetupTab } from './SetupTab';

const base: SetupView = {
  projectKey: 'SECFIX', projects: [{ key: 'SECFIX', name: 'Security fixes' }, { key: 'OPS', name: 'Shop operations' }],
  aiOn: true, hasConfluence: true, seed: 'loaded', mcpUrl: 'https://example.atlassian.net/mcp/pass-muster', isAdmin: true,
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

  it('[ours] shows the loading skeleton before the data arrives', () => {
    serve(base);
    render(<SetupTab go={() => {}} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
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
});
