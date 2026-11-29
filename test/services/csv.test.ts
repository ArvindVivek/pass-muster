// The fix plan CSV (docs/design.md section 5): header, RFC 4180 quoting, the formula guard.
import { describe, expect, it } from 'vitest';
import { CSV_HEADER, csvCell, csvFilename, planCsv } from '../../src/services/csv';
import type { PlanView, PlanViewItem } from '../../src/contracts';

const item = (over: Partial<PlanViewItem>): PlanViewItem => ({
  reqId: 'AC.L2-3.1.1', plainName: 'p', weakness: 'Not in place yet', owner: 'Robin Lee', milestone: null,
  dueDate: '2026-12-20', jiraKey: 'SECFIX-41', state: 'open', severity: 'ok', ...over,
});
const view = (items: PlanViewItem[]): PlanView => ({
  conditionalDate: null, deadline: null, daysLeft: null, items, score: 84,
  plan: { allowed: true, reasons: [], warnings: [], deadline: null, daysLeft: null },
});

describe('the CSV export', () => {
  it('[design 5] has the seven-column header and one CRLF line per item', () => {
    const csv = planCsv(view([item({}), item({ state: 'done', owner: null, dueDate: null, jiraKey: null })]));
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Requirement,Gap,Owner,Milestone,Due date,Jira key,Status');
    expect(CSV_HEADER).toHaveLength(7);
    expect(lines[1]).toBe('AC.L2-3.1.1,Not in place yet,Robin Lee,,2026-12-20,SECFIX-41,Open');
    expect(lines[2]).toBe('AC.L2-3.1.1,Not in place yet,,,,,Done');
    expect(lines[3]).toBe('');
  });

  it('[design 5] quotes cells with commas, quotes and line breaks (RFC 4180)', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell('plain')).toBe('plain');
  });

  it('[design 5] guards cells that a spreadsheet would run as a formula', () => {
    for (const lead of ['=', '+', '-', '@']) expect(csvCell(`${lead}SUM(A1)`)).toBe(`'${lead}SUM(A1)`);
    expect(csvCell('\tcmd')).toBe("'\tcmd");
    expect(csvCell('\rcmd')).toBe(`"'\rcmd"`);
    expect(csvCell('=HYPERLINK("x","y")')).toBe(`"'=HYPERLINK(""x"",""y"")"`);
    expect(csvCell('a=b')).toBe('a=b');
  });

  it('[design 5] guards a hostile weakness from Jira inside the full file', () => {
    const csv = planCsv(view([item({ weakness: '=cmd|"/c calc"!A0' })]));
    expect(csv.split('\r\n')[1]).toBe(`AC.L2-3.1.1,"'=cmd|""/c calc""!A0",Robin Lee,,2026-12-20,SECFIX-41,Open`);
  });

  it('[design 5] the file is named pass-muster-plan-YYYY-MM-DD.csv', () => {
    expect(csvFilename('2026-11-28')).toBe('pass-muster-plan-2026-11-28.csv');
  });
});
