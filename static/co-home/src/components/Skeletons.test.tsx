import { afterEach, describe, expect, it, vi } from 'vitest';

// Atlaskit tokens call matchMedia when they load; make sure the test DOM has one. Imports are hoisted, so this runs first.
vi.hoisted(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});
import { cleanup, render, screen } from '@testing-library/react';
import { BoardSkeleton, MathSkeleton, PlanSkeleton, SetupSkeleton } from './Skeletons';

afterEach(() => cleanup());

function MathLoading() {
  return <MathSkeleton rulesHead={<h2 id="co-math-rules">The rules, tested</h2>} aiHead={<h2 id="co-math-ai">The AI check</h2>} />;
}

describe('[ours] loading skeletons keep the final layout', () => {
  it.each([
    ['Board', BoardSkeleton],
    ['Plan', PlanSkeleton],
    ['Check the math', MathLoading],
    ['Setup', SetupSkeleton],
  ])('[ours] %s has exactly one busy "Loading" status', (_name, Skeleton) => {
    render(<Skeleton />);
    const status = screen.getAllByRole('status', { name: 'Loading' });
    expect(status.length).toBe(1);
    expect(status[0]!.getAttribute('aria-busy')).toBe('true');
  });

  it('[ours] the Board skeleton draws the three cards and ten list rows', () => {
    const { container } = render(<BoardSkeleton />);
    expect(container.querySelectorAll('.co-score-row > .co-skel-card').length).toBe(3);
    expect(screen.getAllByTestId('co-skeleton-row').length).toBe(10);
  });

  it('[ours] the Board skeleton shows the real glossary line, outside the busy part', () => {
    window.localStorage.clear();
    render(<BoardSkeleton />);
    const note = screen.getByRole('note');
    expect(note.textContent).toMatch(/Fix plan: what the rules call a POA&M \(plan of action and milestones\)\./);
    expect(note.closest('[role="status"]')).toBeNull();
  });

  it('[ours] the Plan skeleton draws ten table rows, and Check the math twelve and three', () => {
    const plan = render(<PlanSkeleton />);
    expect(screen.getAllByTestId('co-skeleton-row').length).toBe(10);
    plan.unmount();
    render(<MathLoading />);
    expect(screen.getAllByTestId('co-skeleton-row').length).toBe(15);
  });

  it('[ours] Check the math shows its real headings while loading, each naming its section', () => {
    render(<MathLoading />);
    expect(screen.getByRole('region', { name: 'The rules, tested' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'The AI check' })).toBeTruthy();
    // The headings are real text, not part of the busy picture.
    expect(screen.getByRole('heading', { name: 'The rules, tested' }).closest('[role="status"]')).toBeNull();
  });

  it('[ours] the Setup skeleton gives each of its four cards its own height', () => {
    const { container } = render(<SetupSkeleton />);
    expect([1, 2, 3, 4].map((n) => container.querySelectorAll(`.co-skel-setup-${n}`).length)).toEqual([1, 1, 1, 1]);
  });

  it('[ours] the Setup skeleton draws two columns of two cards', () => {
    const { container } = render(<SetupSkeleton />);
    const cols = container.querySelectorAll('.co-setup > .co-setup-col');
    expect(cols.length).toBe(2);
    expect([...cols].map((c) => c.children.length)).toEqual([2, 2]);
  });
});
