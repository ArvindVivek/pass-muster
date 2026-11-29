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
import type { AssessmentRow, PlanView, PlanViewItem } from '@contracts';
import { formatDate } from '@engine/dates';
import { EmptyState, ErrorState, LoadingState } from '@kit/ui';
import { invoke, LOAD_FAILED } from '../lib/api';
import { color, radius, space } from '../theme';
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

const th = { textAlign: 'left', padding: `${space.s100} ${space.s100}`, fontSize: 12, fontWeight: 653, color: color.subtle, borderBottom: `2px solid ${color.border}`, verticalAlign: 'bottom' } as const;
const td = { padding: `${space.s100}`, fontSize: 14, borderBottom: `1px solid ${color.border}`, verticalAlign: 'top' } as const;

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
                <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}>{it.reqId}</code>
                <div style={{ color: color.subtle }}>{it.plainName}</div>
              </td>
              <td style={td}>{it.weakness}</td>
              <td style={td}>{it.owner ?? 'No owner yet'}</td>
              <td style={td}>{it.milestone ?? 'No milestone yet'}</td>
              <td style={{ ...td, color: tone }}>
                <div style={{ fontWeight: it.severity === 'ok' ? 400 : 600 }}>{it.dueDate ? formatDate(it.dueDate) : 'No date yet'}</div>
                <SeverityNote severity={it.severity} />
              </td>
              <td style={td}>
                {it.jiraKey ? <code style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }}>{it.jiraKey}</code> : 'None yet'}
              </td>
              <td style={td}>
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
  if (!view) return <LoadingState layout="table" rows={10} />;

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
    <div style={{ display: 'grid', gap: space.s300 }}>
      <p className="co-print-only" style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
        Working score {view.score} of 110 on {today}. Not a submission.
      </p>

      <section aria-labelledby="co-plan-date" style={{ display: 'flex', flexWrap: 'wrap', gap: space.s300, alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <div className="co-no-print" style={{ maxWidth: 320 }}>
          <label id="co-plan-date" htmlFor="co-plan-date-input" style={{ display: 'block', fontSize: 14, fontWeight: 653, marginBottom: space.s050 }}>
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
          <p style={{ margin: `${space.s050} 0 0`, fontSize: 12, color: color.subtle }}>
            The date your Conditional status began. Leave it empty until you have one.
          </p>
          {dateError ? <p role="alert" style={{ margin: `${space.s050} 0 0`, fontSize: 12, color: color.danger }}>{dateError}</p> : null}
        </div>

        {view.deadline && daysLeft !== null ? (
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 16 }}>Close every plan item by <strong>{formatDate(view.deadline)}</strong></div>
            <div style={{ fontSize: 16, color: daysLeft < 0 ? color.danger : color.text }}>
              <strong>{daysLeft < 0 ? `${-daysLeft} days past the deadline` : daysLeft === 1 ? '1 day left' : `${daysLeft} days left`}</strong>
            </div>
          </div>
        ) : null}
      </section>

      <div className="co-no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: space.s100, alignItems: 'center' }}>
        <Button iconBefore={DownloadIcon} onClick={() => void onExport()}>Export CSV</Button>
        <Button iconBefore={PrinterIcon} onClick={() => window.print()}>Print</Button>
        <Button appearance="primary" onClick={() => { setSaveError(null); setSaveOpen(true); }}>Save as assessment</Button>
        {saved ? (
          <span role="status" style={{ fontSize: 14, color: color.success }}>
            Saved: {saved.score} of 110 on {formatDate(saved.savedAt.slice(0, 10))}.
          </span>
        ) : null}
      </div>

      {view.items.length === 0 ? (
        <EmptyState title="Nothing on the fix plan yet" body="Gaps that may wait on a fix plan show up here, with an owner, a milestone and a due date." />
      ) : (
        <div style={{ border: `1px solid ${color.border}`, borderRadius: radius, background: color.surfaceRaised, overflowX: 'auto' }}>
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
