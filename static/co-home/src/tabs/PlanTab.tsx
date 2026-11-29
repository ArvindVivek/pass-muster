// Plan tab (design.md section 1): the Conditional status date, the fix-plan table, and the three
// buttons (Export CSV, Print, Save as assessment). print.css hides the buttons and the tab bar and
// shows the two print-only lines.
import { useCallback, useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import { DatePicker } from '@atlaskit/datetime-picker';
import ErrorIcon from '@atlaskit/icon/core/error';
import WarningIcon from '@atlaskit/icon/core/warning';
import DownloadIcon from '@atlaskit/icon/core/download';
import PrinterIcon from '@atlaskit/icon/core/printer';
import Lozenge from '@atlaskit/lozenge';
import Modal, { ModalBody, ModalFooter, ModalHeader, ModalTitle, ModalTransition } from '@atlaskit/modal-dialog';
import { token } from '@atlaskit/tokens';
import type { AssessmentRow, PlanView, PlanViewItem } from '@contracts';
import { formatDate } from '@engine/dates';
import { EmptyState, ErrorState } from '@kit/ui';
import { JiraKeyLink, MONO } from '../components/RequirementList';
import { PlanSkeleton } from '../components/Skeletons';
import { invoke, LOAD_FAILED } from '../lib/api';
import { color, space } from '../theme';
import type { TabProps } from './types';

const BLOCK_TEXT = 'Due after the 180-day deadline';
const WARN_TEXT = 'Due in the last 14 days: leave time to re-assess and post';

/** Today in the browser's own time zone, as YYYY-MM-DD (the shape formatDate takes). */
function browserToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function downloadCsv(filename: string, csv: string): void {
  try {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('[plan] csv download failed', err);
  }
}

const th = { textAlign: 'left', padding: `${space.s100} ${space.s150}`, fontSize: 12, lineHeight: '16px', fontWeight: 653, color: color.subtle, borderBottom: `2px solid ${color.border}`, verticalAlign: 'bottom', whiteSpace: 'nowrap' } as const;
const td = { padding: `10px ${space.s150}`, fontSize: 14, lineHeight: '20px', borderBottom: `1px solid ${color.border}`, verticalAlign: 'top' } as const;
const none = { color: color.subtle } as const;

/** What Conditional status is, in one line, where the tab first uses the term. */
export const CONDITIONAL_TEXT =
  'Conditional status is what you hold when the score is 88 or more and every open gap is on an allowed fix plan. From that date you have 180 days to close every item.';

/** "12 items, 9 still open." Numbers that explain themselves; nothing when the plan is empty. */
export function planCount(items: PlanViewItem[]): string {
  const n = items.length;
  if (n === 0) return '';
  const open = items.filter((i) => i.state === 'open').length;
  return `${n === 1 ? '1 item' : `${n} items`}, ${open === 0 ? 'all done' : `${open} still open`}.`;
}

function SeverityNote({ severity }: { severity: PlanViewItem['severity'] }) {
  if (severity === 'ok') return null;
  const block = severity === 'block';
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: space.s050, marginTop: space.s050, fontSize: 12, lineHeight: '16px', color: block ? color.danger : color.warning, fontWeight: 500 }}>
      <span style={{ flex: 'none', display: 'inline-flex' }}>
        {block ? <ErrorIcon label="" color={color.danger} /> : <WarningIcon label="" color={color.warning} />}
      </span>
      <span>{block ? BLOCK_TEXT : WARN_TEXT}</span>
    </div>
  );
}

function PlanTable({ items }: { items: PlanViewItem[] }) {
  return (
    <table className="co-plan-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          <th style={th}>Requirement</th>
          <th style={th}>Gap</th>
          <th style={th}>Owner</th>
          <th style={th}>Milestone</th>
          <th style={th}>Due date</th>
          <th style={th}>Jira work item</th>
          <th style={th}>Status</th>
        </tr>
      </thead>
      <tbody>
        {items.map((it) => {
          const tone = it.severity === 'block' ? color.danger : it.severity === 'warn' ? color.warning : color.text;
          return (
            <tr key={it.reqId}>
              <td style={td}>
                <div style={{ fontWeight: 500 }}>{it.plainName}</div>
                <code className="co-plan-id" style={{ fontFamily: MONO, fontSize: 12, color: color.subtle }}>{it.reqId}</code>
              </td>
              <td data-label="Gap" style={td}>{it.weakness}</td>
              <td data-label="Owner" style={td}>{it.owner ?? <span style={none}>No owner yet</span>}</td>
              <td data-label="Milestone" style={td}>{it.milestone ?? <span style={none}>No milestone yet</span>}</td>
              <td data-label="Due date" style={{ ...td, color: tone }}>
                <div>
                  <div className="co-plan-id" style={{ fontWeight: it.severity === 'ok' ? 400 : 600, fontVariantNumeric: 'tabular-nums' }}>
                    {it.dueDate ? formatDate(it.dueDate) : <span style={none}>No date yet</span>}
                  </div>
                  <SeverityNote severity={it.severity} />
                </div>
              </td>
              <td data-label="Jira work item" style={td}>
                {it.jiraKey ? <JiraKeyLink jiraKey={it.jiraKey} /> : <span style={none}>None yet</span>}
              </td>
              <td data-label="Status" style={td}>
                <Lozenge appearance={it.state === 'done' ? 'success' : 'default'}>{it.state === 'done' ? 'Done' : 'Open'}</Lozenge>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function PlanTab(_props: TabProps) {
  const [view, setView] = useState<PlanView | null>(null);
  const [failed, setFailed] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState<AssessmentRow | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    const res = await invoke('getPlan', {});
    if (res.ok) setView(res.data);
    else { console.error('[plan] getPlan failed', res.error); setFailed(true); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  if (failed) return <ErrorState title={LOAD_FAILED} onRetry={() => { setView(null); void load(); }} />;
  if (!view) return <PlanSkeleton />;

  const onDate = async (value: string) => {
    setDateError(null);
    const res = await invoke('setConditionalDate', { date: value === '' ? null : value });
    if (res.ok) setView(res.data);
    else { console.error('[plan] setConditionalDate failed', res.error); setDateError(res.error.message); }
  };

  const onExport = async () => {
    const res = await invoke('exportCsv', {});
    if (res.ok) downloadCsv(res.data.filename, res.data.csv);
    else console.error('[plan] exportCsv failed', res.error);
  };

  const onSave = async () => {
    setSaving(true);
    setSaveError(null);
    const res = await invoke('saveAssessment', {});
    setSaving(false);
    if (res.ok) { setSaved(res.data); setSaveOpen(false); }
    else { console.error('[plan] saveAssessment failed', res.error); setSaveError(res.error.message); }
  };

  const today = formatDate(browserToday());
  const answer = view.plan.allowed ? 'Yes' : 'No';
  const daysLeft = view.daysLeft;

  return (
    <div style={{ display: 'grid', gap: space.s200 }}>
      <style>{PLAN_CSS}</style>
      <p className="co-print-only" style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
        Working score {view.score} of 110 on {today}. Not a submission.
      </p>

      <div className="co-plan-head">
        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 20, lineHeight: '24px', fontWeight: 653 }}>Fix plan</h2>
          <p style={{ margin: `${space.s050} 0 0`, fontSize: 14, lineHeight: '20px', color: color.subtle }}>
            The gaps you plan to close later, each with an owner and a due date. {planCount(view.items)}
          </p>
        </div>
        <div className="co-no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: space.s100, alignItems: 'center' }}>
          {saved ? (
            <span role="status" style={{ fontSize: 14, color: color.success }}>
              Saved: {saved.score} of 110 on {formatDate(saved.savedAt.slice(0, 10))}.
            </span>
          ) : null}
          <Button iconBefore={DownloadIcon} onClick={() => void onExport()}>Export CSV</Button>
          <Button iconBefore={PrinterIcon} onClick={() => window.print()}>Print</Button>
          <Button appearance="primary" onClick={() => { setSaveError(null); setSaveOpen(true); }}>Save as assessment</Button>
        </div>
      </div>

      <section aria-labelledby="co-plan-date" className="co-plan-date">
        <div className="co-no-print">
          <label id="co-plan-date" htmlFor="co-plan-date-input" style={{ display: 'block', fontSize: 14, lineHeight: '20px', fontWeight: 653, marginBottom: space.s050 }}>
            Conditional status date
          </label>
          <DatePicker
            id="co-plan-date-input"
            label="Conditional status date"
            value={view.conditionalDate ?? ''}
            onChange={(v) => void onDate(v)}
            dateFormat="MMM D, YYYY"
            placeholder="Pick a date"
          />
          <p style={{ margin: `${space.s050} 0 0`, fontSize: 12, lineHeight: '16px', color: color.subtle }}>
            The date your Conditional status began. Leave it empty until you have one.
          </p>
          {dateError ? <p role="alert" style={{ margin: `${space.s050} 0 0`, fontSize: 12, lineHeight: '16px', color: color.danger }}>{dateError}</p> : null}
        </div>

        <div className="co-plan-deadline">
          {view.deadline && daysLeft !== null ? (
            <>
              <div style={{ fontSize: 14, lineHeight: '20px', color: color.subtle }}>Close every plan item by <strong style={{ color: color.text }}>{formatDate(view.deadline)}</strong></div>
              <div style={{ fontSize: 24, lineHeight: '32px', color: daysLeft < 0 ? color.danger : color.text, fontVariantNumeric: 'tabular-nums' }}>
                <strong>{daysLeft < 0 ? `${-daysLeft} days past the deadline` : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`}</strong>
              </div>
            </>
          ) : null}
          <p className="co-no-print" style={{ margin: view.deadline ? `${space.s050} 0 0` : 0, fontSize: 13, lineHeight: '20px', color: color.subtle }}>{CONDITIONAL_TEXT}</p>
        </div>
      </section>

      {view.items.length === 0 ? (
        <EmptyState title="Nothing on the fix plan yet" body="Gaps that may wait on a fix plan show up here, with an owner, a milestone and a due date." />
      ) : (
        <div className="co-plan-box" style={{ border: `1px solid ${color.border}`, borderRadius: token('radius.large'), background: color.surfaceRaised, overflowX: 'auto' }}>
          <PlanTable items={view.items} />
        </div>
      )}

      <p className="co-print-only" style={{ margin: `${space.s400} 0 0`, fontSize: 14 }}>
        Affirming Official: __________ Date: __________
      </p>

      <ModalTransition>
        {saveOpen ? (
          <Modal onClose={() => setSaveOpen(false)} width="small">
            <ModalHeader hasCloseButton><ModalTitle>Save as assessment</ModalTitle></ModalHeader>
            <ModalBody>
              <p style={{ margin: 0 }}>
                This saves today&apos;s score ({view.score}), the plan answer ({answer}) and the reasons as a dated record.
                The working score keeps moving; the saved one does not.
              </p>
              {saveError ? <p role="alert" style={{ color: color.danger }}>{saveError}</p> : null}
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setSaveOpen(false)}>Cancel</Button>
              <Button appearance="primary" isLoading={saving} onClick={() => void onSave()}>Confirm</Button>
            </ModalFooter>
          </Modal>
        ) : null}
      </ModalTransition>
    </div>
  );
}

// The title row holds the three buttons on the right. The date strip puts the field beside what
// the date means. Under 700 px (a phone) the table becomes one small card per plan item with every
// field labeled, so no column is hidden and no ID is split. `screen` keeps paper a table (print.css).
export const PLAN_CSS = `
.co-plan-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px 24px; }
.co-plan-date {
  display: grid; grid-template-columns: minmax(0, 320px) minmax(0, 1fr); gap: 12px 32px; align-items: start;
  padding: 16px; border: 1px solid ${color.border}; border-radius: ${token('radius.large')}; background: ${color.sunken};
}
.co-plan-deadline { max-width: 560px; }
.co-plan-id { white-space: nowrap; }
@media screen {
  .co-plan-table tbody tr:last-child td { border-bottom: 0 !important; }
}
@media screen and (max-width: 699px) {
  .co-plan-date { grid-template-columns: minmax(0, 1fr); }
  .co-plan-box { overflow-x: visible !important; }
  .co-plan-table, .co-plan-table tbody, .co-plan-table tr, .co-plan-table td { display: block; }
  .co-plan-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .co-plan-table tr { padding: 12px 16px; border-bottom: 1px solid ${color.border}; }
  .co-plan-table tr:last-child { border-bottom: 0; }
  .co-plan-table td { padding: 0 !important; border: 0 !important; }
  .co-plan-table td[data-label] { display: grid; grid-template-columns: 104px minmax(0, 1fr); column-gap: 12px; align-items: start; margin-top: 6px; }
  .co-plan-table td[data-label] > * { justify-self: start; }
  .co-plan-table td[data-label]::before { content: attr(data-label); font-size: 12px; line-height: 20px; font-weight: 600; color: ${color.subtle}; }
}
@media print {
  .co-plan-date { display: block; padding: 0; border: 0; background: none; }
}
`;
