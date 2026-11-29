// The score never jumps: it counts from the old value to the new one (design.md section 1).
// One hook, used by ScoreHero. Under prefers-reduced-motion the number changes at once.
import { useEffect, useRef, useState } from 'react';

/** Why 600 ms: long enough to see the count move, short enough that the page never feels slow. */
export const TICK_MS = 600;

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Ease-out cubic: fast at first, then it settles on the new number. */
export function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

/**
 * Returns the number to show right now. The first value shows at once; every later change is
 * counted from the number on screen (so a change in the middle of a count never jumps back).
 */
export function useTicker(target: number, durationMs: number = TICK_MS): number {
  const [shown, setShown] = useState(target);
  const onScreen = useRef(target);

  useEffect(() => {
    const from = onScreen.current;
    if (from === target) return undefined;
    if (prefersReducedMotion() || durationMs <= 0 || typeof requestAnimationFrame !== 'function') {
      onScreen.current = target;
      setShown(target);
      return undefined;
    }
    let frame = 0;
    let startedAt: number | null = null;
    const step = (now: number) => {
      startedAt ??= now;
      const t = Math.min(1, (now - startedAt) / durationMs);
      const value = t >= 1 ? target : Math.round(from + (target - from) * easeOut(t));
      onScreen.current = value;
      setShown(value);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);

  return shown;
}
