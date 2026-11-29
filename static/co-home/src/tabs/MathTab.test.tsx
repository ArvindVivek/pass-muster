import { afterEach, describe, expect, it, vi } from 'vitest';

// Atlaskit tokens call matchMedia when they load; make sure the test DOM has one. Imports are hoisted, so this runs first.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
// The kit's JobProgress polls kit.getJob through @forge/bridge itself, not through lib/api.ts,
// so the job status for these tests is set here.
const bridge = vi.hoisted(() => ({ job: { status: 'running', step: 3, total: 40, message: 'Running the 40 test pairs: 3 of 40' } }));
vi.mock('@forge/bridge', () => ({
  invoke: async (name: string) => (name === 'kit.getJob' ? bridge.job : undefined),
  view: { theme: { enable: async () => undefined } },
}));
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { BaselineRow, MathView } from '@contracts';
import { setTransport } from '../lib/api';
import { MISS_TEXT } from '../components/EvalTable';
import { AI_INTRO, MathTab, RULES_INTRO } from './MathTab';

const baselines: BaselineRow[] = [
  { name: 'link_exists', accuracy: 0.4, offTopicCalledOnTopic: 12, n: 40 },
  { name: 'keyword', accuracy: 0.68, offTopicCalledOnTopic: 6, n: 40 },
  { name: 'pass_muster', accuracy: 0.9, offTopicCalledOnTopic: 0, n: 40 },
];

function makeView(over: Partial<MathView> = {}): MathView {
  const tests = Array.from({ length: 52 }, (_, i) => ({
    name: `[170.21(a)(${i})] Rule test number ${i}`, ruleRef: i % 5 === 0 ? 'ours' : `170.21(a)(${i})`, passed: i !== 30,
  }));
  return {
    ruleTests: { builtAt: '2026-12-10T09:00:00.000Z', version: '1.0.3', passed: 51, total: 52, tests },
    lastEval: {
      setId: 'co-evidence-40', n: 40, metrics: { accuracy: 0.9 },
      labelsHash: 'abcdef0123456789ffff', promptHash: '0123456789abcdefeeee', ranAt: '2026-12-09T14:00:00.000Z',
    },
    baselines,
    canRerun: true,
    ...over,
  };
}

const ok = <T,>(data: T) => ({ ok: true, data });

afterEach(() => cleanup());

describe('[ours] Check the math tab', () => {
  it('[ours] shows the loading skeleton before data arrives', () => {
    setTransport(() => new Promise(() => undefined));
    render(<MathTab go={() => undefined} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });

  it('[170.21] computes the header from the data and lists the failure first', async () => {
    setTransport(async () => ok(makeView()));
    render(<MathTab go={() => undefined} />);
    expect(await screen.findByText(/51 of 52 rule tests passed on Dec 10, 2026 \(build 1\.0\.3\)/)).toBeTruthy();
    const rows = screen.getAllByRole('row');
    // rows[0] is the header of the rule table; the failing test is the first data row.
    expect(within(rows[1]!).getByText('Failed')).toBeTruthy();
    expect(within(rows[1]!).getByText('Rule test number 30')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show all 52' })).toBeTruthy();
    expect(screen.getAllByText('Our rule').length).toBeGreaterThan(0);
  });

  it('[ours] shows all rule tests after the toggle', async () => {
    setTransport(async () => ok(makeView()));
    render(<MathTab go={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show all 52' }));
    expect(screen.getByText('Rule test number 51')).toBeTruthy();
  });

  it('[ours] says there are no rule tests instead of "0 of 0"', async () => {
    setTransport(async () => ok(makeView({ ruleTests: { builtAt: '2026-12-10T09:00:00.000Z', version: '1.0.3', passed: 0, total: 0, tests: [] } })));
    render(<MathTab go={() => undefined} />);
    expect(await screen.findByText('No rule tests in this build.')).toBeTruthy();
    expect(screen.queryByText(/0 of 0/)).toBeNull();
  });

  it('[ours] shows the three baseline rows in order, off-topic column first', async () => {
    setTransport(async () => ok(makeView()));
    render(<MathTab go={() => undefined} />);
    await screen.findByText('Keyword match');
    const evalTable = screen.getByRole('columnheader', { name: 'Off topic called On topic' }).closest('table')!;
    const heads = within(evalTable).getAllByRole('columnheader').map((h) => h.textContent);
    expect(heads).toEqual(['Method', 'Off topic called On topic', 'Accuracy']);
    const rows = within(evalTable).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent)).length).toBe(3);
    expect(rows[0]!.textContent).toContain('A link exists, so it counts');
    expect(rows[0]!.textContent).toContain('12 of 40 pairs');
    expect(rows[0]!.textContent).toContain('40%');
    expect(rows[1]!.textContent).toContain('Keyword match');
    expect(rows[1]!.textContent).toContain('6 of 40 pairs');
    expect(rows[2]!.textContent).toContain('Pass Muster');
    expect(rows[2]!.textContent).toContain('0 of 40 pairs');
    expect(rows[2]!.textContent).toContain('90%');
  });

  it('[ours] shortens hashes to 12 characters and keeps the full value in the title', async () => {
    setTransport(async () => ok(makeView()));
    render(<MathTab go={() => undefined} />);
    const label = await screen.findByText('abcdef012345');
    expect(label.getAttribute('title')).toBe('abcdef0123456789ffff');
    expect(screen.getByText('0123456789ab').getAttribute('title')).toBe('0123456789abcdefeeee');
    expect(screen.getByText(/Claude Haiku 5\.5/)).toBeTruthy();
    expect(screen.getByText(/Dec 9, 2026/)).toBeTruthy();
  });

  it('[ours] says the eval is not run yet but still shows the baselines', async () => {
    setTransport(async () => ok(makeView({ lastEval: null })));
    render(<MathTab go={() => undefined} />);
    expect(await screen.findByText('Not run yet on this site.')).toBeTruthy();
    expect(screen.getByText('Keyword match')).toBeTruthy();
  });

  it('[ours] disables Run again and explains why when canRerun is false', async () => {
    setTransport(async () => ok(makeView({ canRerun: false })));
    render(<MathTab go={() => undefined} />);
    expect(await screen.findByText('You can run this once a day per site.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Run again' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('[ours] enables Run again when canRerun is true and starts the eval', async () => {
    const calls: string[] = [];
    setTransport(async (name) => {
      calls.push(name);
      if (name === 'startEval') return ok({ jobId: 'j1' });
      return ok(makeView());
    });
    render(<MathTab go={() => undefined} />);
    const button = await screen.findByRole('button', { name: 'Run again' });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(button);
    expect(await screen.findByText('Running the 40 test pairs: 3 of 40')).toBeTruthy();
    expect(calls).toContain('startEval');
  });

  it('[ours] a failed eval job says so: onDone gets the whole job, so the tab reads job.status', async () => {
    const running = bridge.job;
    bridge.job = { status: 'failed', step: 3, total: 40, message: 'The check stopped.' };
    try {
      setTransport(async (name) => (name === 'startEval' ? ok({ jobId: 'j2' }) : ok(makeView())));
      render(<MathTab go={() => undefined} />);
      fireEvent.click(await screen.findByRole('button', { name: 'Run again' }));
      expect(await screen.findByText('The check did not finish. Try again later.')).toBeTruthy();
    } finally {
      bridge.job = running;
    }
  });

  it('[ours] shows the error state when getMath fails, and retry calls again', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let n = 0;
    setTransport(async () => {
      n += 1;
      return n === 1 ? { ok: false, error: { code: 'INTERNAL', message: 'boom' } } : ok(makeView());
    });
    render(<MathTab go={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText(/51 of 52 rule tests passed/)).toBeTruthy());
    expect(n).toBe(2);
    spy.mockRestore();
  });

  it('[ours] shows the plain name of a rule test and keeps its code words off the page', async () => {
    const tests = [
      { name: '[ours] an unknown status or a missing "=" is BAD_STATUS', ruleRef: 'Our rule', passed: true },
      { name: '[170.24(c)(2)] all not met gives the floor of -203', ruleRef: '32 CFR 170.24(c)(2)', passed: true },
    ];
    setTransport(async () => ok(makeView({ ruleTests: { builtAt: '2026-12-10T09:00:00.000Z', version: '1.0.3', passed: 2, total: 2, tests } })));
    render(<MathTab go={() => undefined} />);
    expect(await screen.findByText('An unknown status, or a missing "=", is refused')).toBeTruthy();
    expect(screen.queryByText(/BAD_STATUS/)).toBeNull();
    expect(screen.getByText('All not met gives the lowest score, −203')).toBeTruthy();
    expect(screen.queryByText(/floor of -203/)).toBeNull();
  });

  it('[170.21] names the section without repeating "32 CFR" on every row', async () => {
    const tests = [
      { name: '[170.21(b)] the deadline is 180 days after the Conditional date', ruleRef: '32 CFR 170.21(b)', passed: true },
      { name: '[ours] a done plan item is never late', ruleRef: 'Our rule', passed: true },
    ];
    setTransport(async () => ok(makeView({ ruleTests: { builtAt: '2026-12-10T09:00:00.000Z', version: '1.0.3', passed: 2, total: 2, tests } })));
    render(<MathTab go={() => undefined} />);
    expect(await screen.findByText('170.21(b)')).toBeTruthy();
    expect(screen.getByText('Our rule')).toBeTruthy();
    expect(screen.queryByText('32 CFR 170.21(b)')).toBeNull();
    // The line above the table says which rule the sections belong to.
    expect(screen.getByText(RULES_INTRO).textContent).toContain('32 CFR part 170');
  });

  it('[ours] says in plain words what each section proves and what the middle column counts', async () => {
    setTransport(async () => ok(makeView()));
    render(<MathTab go={() => undefined} />);
    expect(await screen.findByText(RULES_INTRO)).toBeTruthy();
    expect(screen.getByText(AI_INTRO)).toBeTruthy();
    expect(screen.getByText(MISS_TEXT)).toBeTruthy();
    expect(MISS_TEXT).toMatch(/Lower is better\.$/);
  });

  it('[ours] before the first run the Pass Muster row says "Not run yet", not a blank or a zero', async () => {
    setTransport(async () => ok(makeView({ lastEval: null, baselines: baselines.filter((b) => b.name !== 'pass_muster') })));
    render(<MathTab go={() => undefined} />);
    await screen.findByText('Not run yet on this site.');
    const row = screen.getByRole('rowheader', { name: /Pass Muster/ }).closest('tr')!;
    expect(within(row).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Not run yet', 'Not run yet']);
    expect(row.textContent).not.toMatch(/0 of|0%/);
  });

  it('[ours] a running check sits in the job card, which marks a bar with no finished step as waiting', async () => {
    setTransport(async (name) => (name === 'startEval' ? ok({ jobId: 'j3' }) : ok(makeView())));
    const { container } = render(<MathTab go={() => undefined} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Run again' }));
    await screen.findByText('Running the 40 test pairs: 3 of 40');
    expect(container.querySelector('.co-job [data-testid="kit-job-progress"]')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Run again' })).toBeNull();
  });
});
