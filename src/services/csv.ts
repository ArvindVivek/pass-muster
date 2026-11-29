// The fix plan as CSV (docs/design.md section 5): RFC 4180 quoting, and a guard so a cell can never
// run as a spreadsheet formula when the file is opened.
import type { PlanView } from '../contracts';

export const CSV_HEADER = ['Requirement', 'Gap', 'Owner', 'Milestone', 'Due date', 'Jira key', 'Status'] as const;

// A cell starting with one of these can run as a formula in Excel, Sheets or LibreOffice
// (OWASP "CSV injection"). A leading apostrophe makes the spreadsheet show it as text.
const FORMULA_START = /^[=+\-@\t\r]/;

/** One cell: guarded, then quoted when it holds a quote, comma or line break (RFC 4180). */
export function csvCell(value: string): string {
  const guarded = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

export function csvLine(cells: readonly string[]): string {
  return cells.map(csvCell).join(',');
}

const STATE_TEXT = { open: 'Open', done: 'Done' } as const;

/** The plan as CSV text. Lines end with CRLF, as RFC 4180 says. */
export function planCsv(view: PlanView): string {
  const lines = [
    csvLine(CSV_HEADER),
    ...view.items.map((i) => csvLine([
      i.reqId, i.weakness, i.owner ?? '', i.milestone ?? '', i.dueDate ?? '', i.jiraKey ?? '', STATE_TEXT[i.state],
    ])),
  ];
  return `${lines.join('\r\n')}\r\n`;
}

export function csvFilename(today: string): string {
  return `pass-muster-plan-${today.slice(0, 10)}.csv`;
}
