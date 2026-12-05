import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Atlaskit tokens call matchMedia when they load; make sure the test DOM has one. Imports are hoisted, so this runs first.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ApiResult, BoardView } from '@contracts';
import { MET_TEXT, NOTE_NEEDED } from '../components/ConfirmDialog';
import { FIX_PLAN_TEXT } from '../components/PlanVerdict';
import { gapBreakdown, UNASSESSED_LINE } from '../components/ScoreHero';
import { setTransport } from '../lib/api';
import { mockTransport, resetMock } from '../mock/backend';
import { SEED_FIRST_STEP } from '../../../../src/seed/sampleCompany';
import { BoardTab } from './BoardTab';

// The mock answers after 250 ms and the score counts for 600 ms, so the waits are generous.
const WAIT = { timeout: 4000 };

let calls: { name: string; payload: unknown }[] = [];

/** The sample backend, with every call written down. */
function useMock(): void {
  setTransport(async (name, payload) => {
    calls.push({ name, payload });
    return mockTransport(name, payload);
  });
}

async function seededBoard(): Promise<BoardView> {
  const res = (await mockTransport('getBoard', {})) as ApiResult<BoardView>;
  if (!res.ok) throw new Error('the mock board did not load');
  return res.data;
}

const scoreNumber = () => screen.getByTestId('score-number').textContent;

async function boardAt(score: string): Promise<void> {
  await waitFor(() => expect(scoreNumber()).toBe(score), WAIT);
}

/** The board opens on its gaps. A test that needs a Met row asks for every row first. */
function showAll(): void {
  fireEvent.click(screen.getByRole('button', { name: 'All 110' }));
}

const rowIds = () => Array.from(document.querySelectorAll<HTMLElement>('.co-row')).map((el) => el.dataset.req);

async function pickStatus(reqId: string, choice: RegExp): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Status of ${reqId.replace(/\./g, '\\.')} `) }));
  fireEvent.click(await screen.findByRole('menuitemradio', { name: choice }));
}

describe('BoardTab', () => {
  beforeEach(() => {
    calls = [];
    resetMock();
    window.localStorage.clear();
    useMock();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('[ours] shows the loading skeleton first, then 84 of 110 with the answer No', async () => {
    render(<BoardTab go={vi.fn()} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    expect(screen.queryByTestId('score-number')).toBeNull();

    await boardAt('84');
    expect(screen.getByText('of 110')).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
    expect(screen.getByText('Working score')).toBeTruthy();
    expect(screen.getByText('Can these gaps wait on a fix plan?')).toBeTruthy();
    expect(screen.getByTestId('plan-answer').textContent).toBe('No');
    expect(screen.getByText(/^Last saved assessment:/).textContent).toBe('Last saved assessment: none yet');
    expect(screen.getByRole('button', { name: 'All 110' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Gaps 12' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ready to confirm 0' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Weak evidence 3' })).toBeTruthy();
  });

  it('[ours] the board opens on its 12 gaps, with all 110 one click away at the top and under the list', async () => {
    const seeded = await seededBoard();
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    expect(screen.getByRole('button', { name: 'Gaps 12' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'All 110' }).getAttribute('aria-pressed')).toBe('false');
    expect(rowIds().sort()).toEqual(seeded.score.gaps.map((g) => g.reqId).sort());
    expect(screen.getByText('3 of 22 shown')).toBeTruthy();
    const foot = document.querySelector('.co-list-foot') as HTMLElement;
    expect(foot.textContent).toBe('Showing 12 of 110 requirements. Show all 110');

    fireEvent.click(within(foot).getByRole('button', { name: 'Show all 110' }));
    expect(screen.getByRole('button', { name: 'All 110' }).getAttribute('aria-pressed')).toBe('true');
    expect(document.querySelector('.co-list-foot')).toBeNull();
    // In the All view the families with gaps are open and the others are closed.
    const heads = Array.from(document.querySelectorAll('.co-group-head'));
    expect(heads).toHaveLength(14);
    expect(heads.filter((h) => h.getAttribute('aria-expanded') === 'true')).toHaveLength(8);
    expect(rowIds()).toContain('AC.L2-3.1.1');
    expect(screen.getByText('22 requirements')).toBeTruthy();
  });

  it('[ours] a refresh keeps the filter the reader picked', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    showAll();
    fireEvent.click(screen.getByRole('button', { name: 'Recheck Jira' }));
    expect(await screen.findByText('2 ready to confirm', undefined, WAIT)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'All 110' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('[ours] after Recheck Jira the line counts the ready rows, even when Jira had already marked them', async () => {
    // Live on a new site, Jira's update event marked SECFIX-2 and SECFIX-3 ready before the press,
    // so recheck answered 0 newly marked while two rows were ready ("0 ready to confirm" was wrong).
    setTransport(async (name, payload) => {
      const res = (await mockTransport(name, payload)) as ApiResult<{ ready: number; board: BoardView }>;
      return name === 'recheck' && res.ok ? { ...res, data: { ...res.data, ready: 0 } } : res;
    });
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    fireEvent.click(screen.getByRole('button', { name: 'Recheck Jira' }));
    expect(await screen.findByText('2 ready to confirm', undefined, WAIT)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ready to confirm 2' })).toBeTruthy();
  });

  it('[ours] the score card says where the 26 points went, in the engine\'s own numbers', async () => {
    const seeded = await seededBoard();
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    expect(screen.getByText('12 open gaps cost 26 points.')).toBeTruthy();
    const lines = within(screen.getByRole('list', { name: 'Where the points went' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(lines).toEqual(['3 gaps worth 5 points each−15', '1 gap worth 3 points−3', '8 gaps worth 1 point each−8']);
    expect(gapBreakdown(seeded.score.gaps).reduce((sum, g) => sum + g.lost, 0)).toBe(seeded.score.lost);
  });

  it('[170.21(a)(2)(ii)] every reason carries its section chip, and the chip opens the rule in plain words', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    fireEvent.click(screen.getByRole('button', { name: '170.21(a)(2)(ii)' }));
    expect(await screen.findByText('32 CFR 170.21(a)(2)(ii), in plain words')).toBeTruthy();
    expect(screen.getByText(/No gap on a fix plan may be worth more than 1 point/)).toBeTruthy();
  });

  it('[ours] a down-change applies at once, counts the score to 79, slides in a new reason and offers Undo', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');

    showAll();
    await pickStatus('AC.L2-3.1.1', /^Not met/);
    await boardAt('79');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.filter((c) => c.name === 'setStatus').map((c) => c.payload)).toEqual([{ reqId: 'AC.L2-3.1.1', status: 'not_met', partial: 'none' }]);
    expect(screen.getByText('−5')).toBeTruthy();
    expect(screen.getByText('Set to Not met. Score is now 79 of 110.')).toBeTruthy();
    const fresh = document.querySelector('[data-fresh="new"]');
    expect(fresh?.getAttribute('data-code')).toBe('NO_PLAN_ITEM');
    expect(within(fresh as HTMLElement).getByText('New')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await boardAt('84');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(calls.filter((c) => c.name === 'setStatus')[1]?.payload).toMatchObject({ reqId: 'AC.L2-3.1.1', status: 'met', partial: 'none' });
  });

  it('[ours] an up-change opens the dialog with the exact title and text, and changes nothing until Confirm', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');

    await pickStatus('AU.L2-3.3.1', /^Met$/);
    const dialog = await screen.findByRole('dialog', { name: 'Confirm AU.L2-3.3.1 is met' });
    expect(within(dialog).getByText(MET_TEXT)).toBeTruthy();
    expect(within(dialog).getByLabelText('Evidence link (optional)')).toBeTruthy();
    expect(within(dialog).getByLabelText('Note (optional)')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeTruthy();
    expect(calls.some((c) => c.name === 'setStatus')).toBe(false);
    expect(scoreNumber()).toBe('84');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await boardAt('89');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.find((c) => c.name === 'setStatus')?.payload).toEqual({ reqId: 'AU.L2-3.3.1', status: 'met', partial: 'none' });
  });

  it.each([
    ['Met (enduring exception)', /^Met \(enduring exception\)/, 'met_enduring_exception', 'Confirm AU.L2-3.3.1 is met'],
    ['Met (temporary deficiency)', /^Met \(temporary deficiency\)/, 'met_temporary_deficiency', 'Confirm AU.L2-3.3.1 is met'],
    ['Not applicable', /^Not applicable$/, 'na', 'Confirm AU.L2-3.3.1 is not applicable'],
  ])('[ours] the note is required for %s', async (_label, choice, status, title) => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');

    await pickStatus('AU.L2-3.3.1', choice);
    const dialog = await screen.findByRole('dialog', { name: title });
    expect(within(dialog).getByLabelText('Note (required)')).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(within(dialog).getByText(NOTE_NEEDED)).toBeTruthy();
    expect(calls.some((c) => c.name === 'setStatus')).toBe(false);

    fireEvent.change(within(dialog).getByLabelText('Note (required)'), { target: { value: 'Written up in the security plan, section 4.' } });
    fireEvent.change(within(dialog).getByLabelText('Evidence link (optional)'), { target: { value: 'secfix-2' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), WAIT);
    expect(calls.find((c) => c.name === 'setStatus')?.payload).toEqual({
      reqId: 'AU.L2-3.3.1', status, partial: 'none',
      note: 'Written up in the security plan, section 4.', evidence: { kind: 'jira_issue', ref: 'SECFIX-2' },
    });
  });

  it('[ours] a bad evidence link is refused in plain words, and Cancel changes nothing', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    await pickStatus('AU.L2-3.3.1', /^Met$/);
    const dialog = await screen.findByRole('dialog', { name: 'Confirm AU.L2-3.3.1 is met' });
    fireEvent.change(within(dialog).getByLabelText('Evidence link (optional)'), { target: { value: 'the shared drive' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
    expect(within(dialog).getByText(/Enter a page address that starts with https:\/\//)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(calls.some((c) => c.name === 'setStatus')).toBe(false);
    expect(scoreNumber()).toBe('84');
  });

  it('[170.24(c)(2)(i)(B)(4)] the two partial requirements offer a second Not met choice', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');

    fireEvent.click(screen.getByRole('button', { name: /^Status of IA\.L2-3\.5\.3 / }));
    expect(await screen.findByRole('menuitemradio', { name: 'No multi-factor sign-in (5 pts)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Only for remote and admin access (3 pts)' }));
    await boardAt('86');
    expect(calls.find((c) => c.name === 'setStatus')?.payload).toEqual({ reqId: 'IA.L2-3.5.3', status: 'not_met', partial: 'mfa_remote_privileged' });

    fireEvent.click(screen.getByRole('button', { name: /^Status of SC\.L2-3\.13\.11 / }));
    expect(await screen.findByRole('menuitemradio', { name: 'No encryption (5 pts)' })).toBeTruthy();
    expect(screen.getByRole('menuitemradio', { name: 'Encryption, not FIPS-validated (3 pts)' }).getAttribute('aria-checked')).toBe('true');
  });

  it('[ours] Recheck Jira, then Confirm: 84 to 94 and still No, then 100 and Yes', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');

    const confirmRow = async (reqId: string) => {
      fireEvent.click(await screen.findByRole('button', { name: `Confirm ${reqId}` }));
      const dialog = await screen.findByRole('dialog', { name: `Confirm ${reqId} is met` });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull(), WAIT);
    };

    fireEvent.click(screen.getByRole('button', { name: 'Recheck Jira' }));
    expect(await screen.findByText('2 ready to confirm', undefined, WAIT)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show them' }));
    expect(screen.getByRole('button', { name: 'Ready to confirm 2' }).getAttribute('aria-pressed')).toBe('true');
    await confirmRow('AU.L2-3.3.1');
    await confirmRow('IR.L2-3.6.1');
    await boardAt('94');
    expect(screen.getByTestId('plan-answer').textContent).toBe('No');

    fireEvent.click(screen.getByRole('button', { name: 'Recheck Jira' }));
    await screen.findByRole('button', { name: 'Confirm IA.L2-3.5.3' }, WAIT);
    await confirmRow('IA.L2-3.5.3');
    await confirmRow('PE.L2-3.10.3');
    await boardAt('100');
    expect(screen.getByTestId('plan-answer').textContent).toBe('Yes');
    expect(calls.filter((c) => c.name === 'confirmReady')).toHaveLength(4);
  }, 20_000);

  it('[ours] with the AI check on, 9 points rest on weak evidence and Check evidence shows', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    expect(screen.getByText('9 points rest on weak evidence')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Check evidence' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(screen.getByText('Off topic', { selector: 'li span' })).toBeTruthy();
  });

  it('[ours] with the AI check off, Check evidence is hidden and only the code flags count', async () => {
    await mockTransport('saveSettings', { projectKey: 'SECFIX', aiOn: false });
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    expect(screen.getByText('6 points rest on weak evidence')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Check evidence' })).toBeNull();
    expect(screen.getByText(/The AI check is off/)).toBeTruthy();
    expect(screen.queryByText('Off topic')).toBeNull();
    showAll();
    expect(screen.queryByText('Off topic')).toBeNull();
    expect(screen.getAllByText('No evidence linked').length).toBeGreaterThan(0);
  });

  it('[ours] Check evidence shows the job inline and the board stays usable', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    fireEvent.click(screen.getByRole('button', { name: 'Check evidence' }));
    expect(await screen.findByText(/^(Finding the evidence to check|Checking evidence: \d+ of 96)$/, undefined, WAIT)).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
    expect(scoreNumber()).toBe('84');
    expect(screen.getByRole('button', { name: 'Recheck Jira' })).toBeTruthy();
  });

  it('[170.21(a)(2)(i)] the score card shows where 88 sits, and the cards say what they mean in plain words', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    const meter = screen.getByTestId('score-meter');
    expect(meter.textContent).toBe('88 needed for a fix plan');
    // 84 of 110 fills 76.4% of the bar.
    expect(parseFloat((meter.querySelector('.co-meter-fill') as HTMLElement).style.width)).toBeCloseTo(76.36, 1);
    expect(screen.getByRole('heading', { name: 'What to do next' })).toBeTruthy();
    expect(screen.queryByText('Shortest path')).toBeNull();
    expect(screen.getByText(FIX_PLAN_TEXT)).toBeTruthy();
  });

  it('[ours] the meter stays empty below zero, and is left out when nothing is marked yet', async () => {
    const seeded = await seededBoard();
    setTransport(async () => ({ ok: true, data: { ...seeded, score: { ...seeded.score, score: -12 } } }));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('−12');
    expect(parseFloat((screen.getByTestId('score-meter').querySelector('.co-meter-fill') as HTMLElement).style.width)).toBe(0);
    cleanup();
    setTransport(async () => ({
      ok: true,
      data: { ...seeded, score: { ...seeded.score, score: -203, reportable: false }, rows: seeded.rows.map((r) => ({ ...r, status: 'not_assessed', partial: 'none', flags: [] })) },
    }));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('−203');
    expect(screen.queryByTestId('score-meter')).toBeNull();
  });

  it('[ours] with no project, the empty state offers Load sample company and Open Setup', async () => {
    const seeded = await seededBoard();
    setTransport(async () => ({ ok: true, data: { ...seeded, projectKey: null, seed: 'none' } }));
    const go = vi.fn();
    render(<BoardTab go={go} />);
    expect(await screen.findByText('Pick the Jira project that holds your security fix work, or load the sample company to try Pass Muster.', undefined, WAIT)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Load sample company' })).toBeTruthy();
    expect(screen.queryByTestId('score-number')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open Setup' }));
    expect(go).toHaveBeenCalledWith('setup');
  });

  it('[ours] a reload while the evidence check runs picks its progress bar back up at the live step', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    fireEvent.click(screen.getByRole('button', { name: 'Check evidence' }));
    await screen.findByText(/^(Finding the evidence to check|Checking evidence: \d+ of 96)$/, undefined, WAIT);
    cleanup();
    calls = [];
    // The page reloads: a new Board, nothing clicked, and the job still going on the backend.
    render(<BoardTab go={vi.fn()} />);
    expect(await screen.findByText(/^Checking evidence: [1-9]\d* of 96$/, undefined, WAIT)).toBeTruthy();
    expect(calls.map((c) => c.name)).not.toContain('startEvidenceCheck');
    expect(screen.queryByRole('button', { name: 'Check evidence' })).toBeNull();
  });

  /** The loading state, not the empty one: its title, no "pick a project" text, the first step named. */
  async function expectSampleLoading(): Promise<void> {
    expect(await screen.findByText('Loading the sample company', undefined, WAIT)).toBeTruthy();
    expect(screen.getByTestId('co-sample-loading')).toBeTruthy();
    // Not the kit's EmptyState: its inbox icon reads as "nothing here".
    expect(screen.queryByTestId('kit-empty-state')).toBeNull();
    expect(screen.queryByText('No Jira project picked yet')).toBeNull();
    expect(screen.queryByText(/Pick the Jira project/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Load sample company' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open Setup' })).toBeNull();
    // While waiting (kit waitingLabel) and while step 1 runs (the job's own first line), never
    // a bare "Waiting to start…" or a blank line.
    expect(await screen.findByText(`${SEED_FIRST_STEP}…`, undefined, WAIT)).toBeTruthy();
    expect(screen.queryByText('Waiting to start…')).toBeNull();
  }

  it('[ours] Load sample company swaps the empty state for a loading state that names the live step', async () => {
    const seeded = await seededBoard();
    const empty: BoardView = { ...seeded, projectKey: null, seed: 'none', running: { check: null, seed: null } };
    setTransport(async (name, payload) => (name === 'getBoard' ? { ok: true, data: empty } : mockTransport(name, payload)));
    render(<BoardTab go={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Load sample company' }, WAIT));
    await expectSampleLoading();
    // Then the line production's seed job reports as each step finishes (src/seed/seedJob.ts).
    expect(await screen.findByText(/^(Created the Jira project\.|Created 12 of 12 work items\.|Created 20 of 20 evidence pages\.|Linked the evidence\.)$/, undefined, WAIT)).toBeTruthy();
  });

  it('[ours] a reload while the sample loads shows the loading state and its live step, not the Load button', async () => {
    const seeded = await seededBoard();
    const started = (await mockTransport('seedSample', {})) as ApiResult<{ jobId: string }>;
    if (!started.ok) throw new Error('the mock seed did not start');
    const loading: BoardView = { ...seeded, projectKey: null, seed: 'none', running: { check: null, seed: started.data.jobId } };
    setTransport(async (name, payload) => (name === 'getBoard' ? { ok: true, data: loading } : mockTransport(name, payload)));
    render(<BoardTab go={vi.fn()} />);
    await expectSampleLoading();
    expect(await screen.findByText(/^(Created the Jira project\.|Created 12 of 12 work items\.|Created 20 of 20 evidence pages\.|Linked the evidence\.)$/, undefined, WAIT)).toBeTruthy();
  });

  it('[ours] a board with no running job shows no progress bar', async () => {
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    expect(screen.queryByText(/^(Finding the evidence to check|Checking evidence: \d+ of 96)$/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Check evidence' })).toBeTruthy();
  });

  it('[ours] a failed sample load still shows after a reload, with its plain reason and Try again', async () => {
    const seeded = await seededBoard();
    const reason = 'The sample company did not finish loading. Try again.';
    const sent: string[] = [];
    setTransport(async (name) => {
      sent.push(name);
      return name === 'seedSample'
        ? { ok: true, data: { jobId: 'job-9' } }
        : { ok: true, data: { ...seeded, projectKey: null, seed: 'none', seedFailed: reason } };
    });
    render(<BoardTab go={vi.fn()} />);
    expect((await screen.findByRole('alert', undefined, WAIT)).textContent).toBe(reason);
    expect(screen.queryByRole('button', { name: 'Load sample company' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(sent).toContain('seedSample'), WAIT);
  });

  it('[ours] with nothing assessed, the board shows the honest −203 and says why', async () => {
    const seeded = await seededBoard();
    const board: BoardView = {
      ...seeded,
      score: { ...seeded.score, score: -203, reportable: false },
      rows: seeded.rows.map((r) => ({ ...r, status: 'not_assessed', partial: 'none', flags: [] })),
    };
    setTransport(async () => ({ ok: true, data: board }));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('−203');
    expect(screen.getByText(UNASSESSED_LINE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Load sample company' })).toBeTruthy();
  });

  it('[ours] a board with nothing marked opens on all 110, as a list of families with only the first one open', async () => {
    const seeded = await seededBoard();
    setTransport(async () => ({
      ok: true,
      data: { ...seeded, score: { ...seeded.score, score: -203, reportable: false }, rows: seeded.rows.map((r) => ({ ...r, status: 'not_assessed', partial: 'none', flags: [] })) },
    }));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('−203');
    expect(screen.getByRole('button', { name: 'All 110' }).getAttribute('aria-pressed')).toBe('true');
    const heads = Array.from(document.querySelectorAll('.co-group-head'));
    expect(heads).toHaveLength(14);
    expect(heads.map((h) => h.getAttribute('aria-expanded') === 'true')).toEqual([true, ...Array.from({ length: 13 }, () => false)]);
    expect(rowIds()).toHaveLength(22);
    expect(document.querySelector('.co-list-foot')).toBeNull();
  });

  it('[ours] when the sample company finishes loading, the list starts over on its 12 gaps', async () => {
    const seeded = await seededBoard();
    const blank: BoardView = {
      ...seeded,
      score: { ...seeded.score, score: -203, reportable: false },
      rows: seeded.rows.map((r) => ({ ...r, status: 'not_assessed', partial: 'none', flags: [] })),
    };
    let boards = 0;
    // The first board is blank; after the sample job the mock answers with the sample company.
    setTransport(async (name, payload) => (name === 'getBoard' && boards++ === 0 ? { ok: true, data: blank } : mockTransport(name, payload)));
    // Only the clock is faked, so the mock's seed job can be finished at once; the timers stay real.
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      render(<BoardTab go={vi.fn()} />);
      await boardAt('−203');
      expect(screen.getByRole('button', { name: 'All 110' }).getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: 'Load sample company' }));
      // The job card shows once the job exists; only then may the clock jump past the job's end.
      await waitFor(() => expect(document.querySelector('.co-job')).not.toBeNull(), WAIT);
      vi.setSystemTime(Date.now() + 600_000);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Gaps 12' }).getAttribute('aria-pressed')).toBe('true'), { timeout: 12_000 });
      expect(rowIds()).toHaveLength(12);
      fireEvent.click(screen.getByRole('button', { name: 'All 110' }));
      expect(Array.from(document.querySelectorAll('.co-group-head')).filter((h) => h.getAttribute('aria-expanded') === 'true')).toHaveLength(8);
    } finally {
      vi.useRealTimers();
    }
  }, 20_000);

  it('[ours] a next step with no Jira work item shows its name first, with the requirement ID under it', async () => {
    const seeded = await seededBoard();
    const first = seeded.path.suggested[0]!;
    const board: BoardView = {
      ...seeded,
      path: { ...seeded.path, suggested: [{ ...first, jiraKey: null }, ...seeded.path.suggested.slice(1)] },
    };
    setTransport(async () => ({ ok: true, data: board }));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    const name = seeded.rows.find((r) => r.id === first.reqId)!.plainName;
    const cells = screen.getAllByTestId('co-path-unlinked');
    expect(cells.length).toBe(1);
    expect(cells[0]!.textContent).toBe(`${name}${first.reqId}`);
    // The steps that have a work item keep their link.
    const steps = within(screen.getByRole('region', { name: 'What to do next' })).getAllByRole('listitem');
    expect(steps.length).toBe(5);
    expect(within(steps[1]!).getByRole('link', { name: seeded.path.suggested[1]!.jiraKey! })).toBeTruthy();
  });

  it('[ours] the security plan banner sits in the score card when the score cannot be reported', async () => {
    const seeded = await seededBoard();
    const text = 'Score cannot be reported until the system security plan is in place.';
    setTransport(async () => ({ ok: true, data: { ...seeded, score: { ...seeded.score, reportable: false, reportBlock: text } } }));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    const banner = screen.getByText(text).closest('[role="note"]');
    expect(banner).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Working score' }).contains(banner)).toBe(true);
  });

  it('[ours] a saved assessment shows as its own labeled line', async () => {
    const seeded = await seededBoard();
    setTransport(async () => ({ ok: true, data: { ...seeded, lastAssessment: { score: 91, allowed: false, savedAt: '2026-12-09T16:00:00.000Z' } } }));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    expect(screen.getByText(/^Last saved assessment:/).textContent).toBe('Last saved assessment: 91 on Dec 9, 2026');
  });

  it('[ours] a failed load shows the themed error with a retry, and the detail goes to the console', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let fail = true;
    setTransport(async (name, payload) => (fail ? { ok: false, error: { code: 'INTERNAL', message: 'db down' } } : mockTransport(name, payload)));
    render(<BoardTab go={vi.fn()} />);
    expect(await screen.findByText('Pass Muster could not load this. Try again.')).toBeTruthy();
    expect(screen.queryByText('db down')).toBeNull();
    expect(log).toHaveBeenCalled();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await boardAt('84');
  });

  it('[ours] a failed change shows the plain message in the row and keeps the score', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setTransport(async (name, payload) => (name === 'setStatus'
      ? { ok: false, error: { code: 'FORBIDDEN', message: 'You need access to project SECFIX to see this.' } }
      : mockTransport(name, payload)));
    render(<BoardTab go={vi.fn()} />);
    await boardAt('84');
    showAll();
    await pickStatus('AC.L2-3.1.1', /^Not met/);
    expect(await screen.findByText('You need access to project SECFIX to see this.', undefined, WAIT)).toBeTruthy();
    expect(scoreNumber()).toBe('84');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });
});
