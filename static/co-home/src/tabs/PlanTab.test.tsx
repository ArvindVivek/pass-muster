import { afterEach, describe, expect, it, vi } from 'vitest';

// Atlaskit tokens call matchMedia when they load; make sure the test DOM has one. Imports are hoisted, so this runs first.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PlanView, PlanViewItem } from '@contracts';
import { setTransport } from '../lib/api';
import { PlanTab } from './PlanTab';

function item(over: Partial<PlanViewItem>): PlanViewItem {
  return {
    reqId: 'AC.L2-3.1.1', plainName: 'Limit system access to approved users', weakness: 'Open to all staff', owner: 'Dana Ortiz',
    milestone: 'Fix and re-check', dueDate: '2027-02-01', jiraKey: 'SECFIX-1', state: 'open', severity: 'ok', ...over,
  };
}

function view(over: Partial<PlanView> = {}): PlanView {
  return {
    conditionalDate: null, deadline: null, daysLeft: null,
    items: [
      item({}),
      item({ reqId: 'IA.L2-3.5.3', plainName: 'Use multi-factor sign-in', weakness: 'No multi-factor sign-in', jiraKey: 'SECFIX-2', severity: 'block' }),
      item({ reqId: 'PE.L2-3.10.3', plainName: 'Escort visitors', weakness: 'Visitors walk alone', jiraKey: 'SECFIX-3', severity: 'warn' }),
    ],
    plan: { allowed: false, reasons: [], warnings: [], deadline: null, daysLeft: null },
    score: 84,
    ...over,
  };
}

function fake(initial: PlanView) {
  let current = initial;
  const calls: string[] = [];
  setTransport(async (name, payload) => {
    calls.push(name);
    if (name === 'getPlan') return { ok: true, data: current };
    if (name === 'setConditionalDate') {
      const date = (payload as { date: string | null }).date;
      current = { ...current, conditionalDate: date, deadline: date ? '2027-06-06' : null, daysLeft: date ? 170 : null };
      return { ok: true, data: current };
    }
    if (name === 'saveAssessment') {
      return { ok: true, data: { id: 'a1', score: 84, allowed: false, reasons: [], weakPoints: 0, weakItems: [], conditionalDate: null, rulesCheckedOn: '2026-11-28', savedBy: 'You', savedAt: '2026-12-09T16:00:00.000Z' } };
    }
    return { ok: false, error: { code: 'INTERNAL', message: 'no' } };
  });
  return calls;
}

describe('PlanTab', () => {
  afterEach(cleanup);

  it('[ours] shows the loading skeleton first, then the plan rows', async () => {
    fake(view());
    render(<PlanTab go={() => {}} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
    expect(await screen.findByText('Visitors walk alone')).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Loading' })).toBeNull();
    expect(screen.getByText('SECFIX-1')).toBeTruthy();
  });

  it('[ours] a row due after the deadline says so in words, and a late row warns', async () => {
    fake(view());
    render(<PlanTab go={() => {}} />);
    expect(await screen.findByText('Due after the 180-day deadline')).toBeTruthy();
    expect(screen.getByText('Due in the last 14 days: leave time to re-assess and post')).toBeTruthy();
  });

  it('[ours] the print lines are in the page, with the score and the signer line', async () => {
    fake(view());
    render(<PlanTab go={() => {}} />);
    await screen.findByText('Visitors walk alone');
    expect(screen.getByText(/Working score 84 of 110 on .*Not a submission\./)).toBeTruthy();
    expect(screen.getByText('Affirming Official: __________ Date: __________')).toBeTruthy();
  });

  it('[170.21(b)] setting the date shows the deadline and the days left', async () => {
    fake(view());
    render(<PlanTab go={() => {}} />);
    await screen.findByText('Visitors walk alone');
    expect(screen.queryByText(/Close every plan item by/)).toBeNull();
    const input = screen.getByRole('combobox', { name: /Conditional status date/ });
    // Open the calendar and pick a day (the picker's own text parsing needs a real browser).
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    const day = (await screen.findAllByRole('gridcell')).find((c) => c.textContent === '15');
    expect(day).toBeTruthy();
    fireEvent.click((day as HTMLElement).querySelector('button') ?? (day as HTMLElement));
    expect(await screen.findByText(/Close every plan item by/)).toBeTruthy();
    expect(screen.getByText('Jun 6, 2027')).toBeTruthy();
    expect(screen.getByText('170 days left')).toBeTruthy();
  });

  it('[ours] past the deadline reads as days past, not a negative number', async () => {
    fake(view({ conditionalDate: '2026-01-01', deadline: '2026-06-30', daysLeft: -12 }));
    render(<PlanTab go={() => {}} />);
    expect(await screen.findByText('12 days past the deadline')).toBeTruthy();
  });

  it('[ours] the save dialog names the score and the plan answer, and saving shows the result', async () => {
    const calls = fake(view());
    render(<PlanTab go={() => {}} />);
    await screen.findByText('Visitors walk alone');
    fireEvent.click(screen.getByRole('button', { name: 'Save as assessment' }));
    expect(await screen.findByText(/This saves today's score \(84\), the plan answer \(No\) and the reasons as a dated record\./)).toBeTruthy();
    expect(screen.getByText(/The working score keeps moving; the saved one does not\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(calls).toContain('saveAssessment'));
    expect(await screen.findByText('Saved: 84 of 110 on Dec 9, 2026.')).toBeTruthy();
  });

  it('[ours] a failed load shows the themed error, never a raw one', async () => {
    setTransport(async () => ({ ok: false, error: { code: 'INTERNAL', message: 'boom' } }));
    const spy = console.error;
    console.error = () => {};
    try {
      render(<PlanTab go={() => {}} />);
      expect(await screen.findByText('Pass Muster could not load this. Try again.')).toBeTruthy();
      expect(screen.queryByText('boom')).toBeNull();
    } finally {
      console.error = spy;
    }
  });
});
