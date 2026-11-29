import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { easeOut, TICK_MS, useTicker } from './useTicker';

function setReducedMotion(reduced: boolean): void {
  window.matchMedia = ((query: string) => ({
    matches: reduced && query.includes('prefers-reduced-motion'), media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

describe('useTicker', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
    setReducedMotion(false);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('[ours] the tick lasts 600 ms', () => {
    expect(TICK_MS).toBe(600);
  });

  it('[ours] the first value shows at once, with no count from zero', () => {
    const { result } = renderHook(() => useTicker(84));
    expect(result.current).toBe(84);
  });

  it('[ours] a new value is counted from the old one and lands on it after 600 ms', () => {
    const { result, rerender } = renderHook(({ v }) => useTicker(v), { initialProps: { v: 0 } });
    rerender({ v: 1000 });
    expect(result.current).toBe(0);

    act(() => { vi.advanceTimersByTime(200); });
    const early = result.current;
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(1000);

    act(() => { vi.advanceTimersByTime(300); });
    const late = result.current;
    expect(late).toBeGreaterThan(early);
    expect(late).toBeLessThan(1000);

    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current).toBe(1000);
  });

  it('[ours] the count eases out: most of the distance is covered in the first half', () => {
    const { result, rerender } = renderHook(({ v }) => useTicker(v), { initialProps: { v: 0 } });
    rerender({ v: 1000 });
    act(() => { vi.advanceTimersByTime(300); });
    // Linear would be near 500 here; ease-out cubic is near 870.
    expect(result.current).toBeGreaterThan(750);
    expect(easeOut(0)).toBe(0);
    expect(easeOut(0.5)).toBeCloseTo(0.875);
    expect(easeOut(1)).toBe(1);
  });

  it('[ours] it counts down as well as up (84 to 79)', () => {
    const { result, rerender } = renderHook(({ v }) => useTicker(v), { initialProps: { v: 84 } });
    rerender({ v: 79 });
    act(() => { vi.advanceTimersByTime(120); });
    expect(result.current).toBeLessThan(84);
    expect(result.current).toBeGreaterThan(79);
    act(() => { vi.advanceTimersByTime(600); });
    expect(result.current).toBe(79);
  });

  it('[ours] a change in the middle of a count starts from the number on screen', () => {
    const { result, rerender } = renderHook(({ v }) => useTicker(v), { initialProps: { v: 0 } });
    rerender({ v: 1000 });
    act(() => { vi.advanceTimersByTime(200); });
    const mid = result.current;
    rerender({ v: 0 });
    act(() => { vi.advanceTimersByTime(32); });
    expect(result.current).toBeLessThanOrEqual(mid);
    expect(result.current).toBeGreaterThan(0);
    act(() => { vi.advanceTimersByTime(700); });
    expect(result.current).toBe(0);
  });

  it('[ours] under prefers-reduced-motion the number changes at once, with no animation frames', () => {
    setReducedMotion(true);
    const frames = vi.spyOn(window, 'requestAnimationFrame');
    const { result, rerender } = renderHook(({ v }) => useTicker(v), { initialProps: { v: 84 } });
    rerender({ v: 79 });
    expect(result.current).toBe(79);
    expect(frames).not.toHaveBeenCalled();
  });
});
