import { describe, expect, it } from 'vitest';
import { closeoutDates } from '../../src/engine';
import { addDays, formatDate, isIsoDate, todayUtc } from '../../src/engine/dates';

describe('closeoutDates', () => {
  it('[170.21(b)] the deadline is 180 days after the Conditional date', () => {
    expect(closeoutDates('2026-12-15', '2026-12-15').deadline).toBe('2027-06-13');
  });

  it('[170.21(b)] the 180 days cross a leap day correctly', () => {
    expect(closeoutDates('2027-12-15', '2027-12-15').deadline).toBe('2028-06-12');
  });

  it('[ours] the warning window is the last 14 days: warnFrom is the deadline minus 13', () => {
    const d = closeoutDates('2026-12-15', '2026-12-15');
    expect(d.warnFrom).toBe('2027-05-31');
    expect(addDays(d.deadline, -13)).toBe(d.warnFrom);
  });

  it('[ours] daysLeft counts down from today and goes negative after the deadline', () => {
    expect(closeoutDates('2026-12-15', '2026-12-15').daysLeft).toBe(180);
    expect(closeoutDates('2026-12-15', '2027-06-13').daysLeft).toBe(0);
    expect(closeoutDates('2026-12-15', '2027-06-20').daysLeft).toBe(-7);
  });

  it('[ours] a bad date throws instead of shifting quietly', () => {
    expect(() => closeoutDates('2027-02-30', '2027-01-01')).toThrow(RangeError);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('12/15/2026')).toBe(false);
  });

  it('[ours] dates in text read as "Jun 13, 2027" and today is taken in UTC', () => {
    expect(formatDate('2027-06-13')).toBe('Jun 13, 2027');
    expect(formatDate('2027-01-05')).toBe('Jan 5, 2027');
    expect(todayUtc(new Date('2026-12-15T23:30:00-08:00'))).toBe('2026-12-16');
  });
});
