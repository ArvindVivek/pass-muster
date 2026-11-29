// Calendar dates as 'YYYY-MM-DD', always in UTC with no time of day, so a deadline never moves
// with the server's time zone.
import { CLOSEOUT_DAYS, LAST_DAYS_WARNING } from './rules';

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Days since 1970-01-01 for a valid 'YYYY-MM-DD'; throws on anything else. */
export function toDay(date: string): number {
  const m = ISO_DATE.exec(date);
  if (!m) throw new RangeError(`Not a YYYY-MM-DD date: ${date}`);
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const day = ms / DAY_MS;
  if (fromDay(day) !== date) throw new RangeError(`Not a real calendar date: ${date}`);
  return day;
}

export function fromDay(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function isIsoDate(date: string): boolean {
  try {
    toDay(date);
    return true;
  } catch {
    return false;
  }
}

export function addDays(date: string, days: number): string {
  return fromDay(toDay(date) + days);
}

export function daysBetween(from: string, to: string): number {
  return toDay(to) - toDay(from);
}

/** 'Jun 13, 2027': the form every finding text uses. */
export function formatDate(date: string): string {
  const d = new Date(toDay(date) * DAY_MS);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/**
 * 170.21(b): the deadline is 180 calendar days after the Conditional status date. The warning
 * window is our rule: the last 14 days, so warnFrom is deadline - 13 (deadline - 14 does not warn).
 */
export function closeoutDates(conditionalDate: string, today: string): { deadline: string; warnFrom: string; daysLeft: number } {
  const deadline = addDays(conditionalDate, CLOSEOUT_DAYS);
  return {
    deadline,
    warnFrom: addDays(deadline, -(LAST_DAYS_WARNING - 1)),
    daysLeft: daysBetween(today, deadline),
  };
}

/** Today's UTC date. Only the edges call this; engine functions take `today` as input. */
export function todayUtc(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
