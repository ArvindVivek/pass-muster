// The confirmation a person gives when a requirement moves up to a Met status or to Not
// applicable (design.md section 1). Nothing becomes Met by itself: someone confirms, and the
// backend records who and when.
//
// The dialog opens beside the row that was clicked, not in the middle of the window. Inside Jira
// the page is an iframe as tall as its content, so "the middle of the window" could be far off
// screen; next to the row is always in view.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import Button from '@atlaskit/button/new';
import { token } from '@atlaskit/tokens';
import type { EvidenceRef } from '@contracts';
import type { Status } from '@engine';
import { color, radius, space } from '../theme';
import { STATUS_HINT, statusLabel } from './RequirementList';

export const MET_TEXT = 'You are confirming that every objective of this requirement is satisfied, based on evidence. Pass Muster records your name and the time.';
export const NA_TEXT = 'You are confirming that this requirement does not apply to your systems, based on evidence. Pass Muster records your name and the time.';
export const NOTE_NEEDED = 'Add a note. This status needs one.';
export const EVIDENCE_BAD = 'Enter a page address that starts with https://, or a Jira work item key like SECFIX-12.';

/** A note is required for the three statuses that claim something a reviewer will ask about. */
export function noteRequired(status: Status): boolean {
  return status === 'met_enduring_exception' || status === 'met_temporary_deficiency' || status === 'na';
}

export function confirmTitle(reqId: string, status: Status): string {
  return status === 'na' ? `Confirm ${reqId} is not applicable` : `Confirm ${reqId} is met`;
}

/** Empty input is fine (no evidence). Otherwise it must be a Jira key or a web address. */
export function parseEvidence(input: string): { ok: true; evidence?: EvidenceRef } | { ok: false } {
  const value = input.trim();
  if (value === '') return { ok: true };
  if (/^[A-Za-z][A-Za-z0-9_]*-\d+$/.test(value)) return { ok: true, evidence: { kind: 'jira_issue', ref: value.toUpperCase() } };
  if (!/^https?:\/\/\S+$/i.test(value)) return { ok: false };
  return { ok: true, evidence: { kind: value.includes('/wiki/') ? 'confluence_page' : 'url', ref: value } };
}

export interface ConfirmDialogProps {
  reqId: string;
  shortName: string;
  /** The status being confirmed: one of the Met statuses, or Not applicable. */
  status: Status;
  /** Where on the page the click happened (px from the top of the document), or null to center. */
  anchorY: number | null;
  busy: boolean;
  /** A plain message from a failed save. */
  error: string | null;
  onConfirm: (value: { note?: string; evidence?: EvidenceRef }) => void;
  onCancel: () => void;
}

const field = {
  width: '100%', boxSizing: 'border-box', padding: '6px 8px', font: 'inherit', fontSize: 14, lineHeight: '20px',
  color: color.text, background: token('color.background.input'), border: `1px solid ${token('color.border.input')}`, borderRadius: radius,
} as const;
const labelStyle = { display: 'block', marginBottom: space.s050, fontSize: 12, lineHeight: '16px', fontWeight: 600, color: color.subtle } as const;
const helpStyle = { margin: `${space.s050} 0 0`, fontSize: 12, lineHeight: '16px', color: color.subtle } as const;
const errorStyle = { margin: `${space.s050} 0 0`, fontSize: 12, lineHeight: '16px', color: color.danger } as const;

// Space kept between the dialog and the edge of the visible page.
const EDGE = 16;

export function ConfirmDialog({ reqId, shortName, status, anchorY, busy, error, onConfirm, onCancel }: ConfirmDialogProps) {
  const [evidence, setEvidence] = useState('');
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const [top, setTop] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const firstField = useRef<HTMLInputElement | null>(null);
  const titleId = useId();
  const textId = useId();

  const needNote = noteRequired(status);
  const parsed = parseEvidence(evidence);
  const noteMissing = needNote && note.trim() === '';
  const hint = STATUS_HINT[status];

  // Beside the click, and always inside the part of the page the reader can see.
  useLayoutEffect(() => {
    const height = panel.current?.offsetHeight ?? 0;
    const viewTop = window.scrollY;
    const min = viewTop + EDGE;
    const max = Math.max(min, viewTop + window.innerHeight - height - EDGE);
    const center = anchorY ?? viewTop + window.innerHeight / 2;
    setTop(Math.min(max, Math.max(min, center - height / 2)));
  }, [anchorY]);

  // Focus goes into the dialog, and back to where it was when the dialog closes.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    firstField.current?.focus();
    return () => before?.focus();
  }, []);

  const submit = () => {
    setTried(true);
    if (noteMissing || !parsed.ok || busy) return;
    const trimmed = note.trim();
    onConfirm({ ...(trimmed ? { note: trimmed } : {}), ...(parsed.evidence ? { evidence: parsed.evidence } : {}) });
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.stopPropagation(); onCancel(); return; }
    if (e.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>('input, textarea, button:not([disabled])'));
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  };

  return createPortal(
    <div style={{ position: 'absolute', inset: 0, zIndex: 510 }}>
      <div aria-hidden onClick={onCancel} style={{ position: 'fixed', inset: 0, background: token('color.blanket') }} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        onKeyDown={onKey}
        style={{
          position: 'absolute', top: top ?? 0, left: '50%', transform: 'translateX(-50%)', visibility: top === null ? 'hidden' : 'visible',
          width: 'min(480px, calc(100vw - 32px))', boxSizing: 'border-box', padding: space.s300,
          background: token('elevation.surface.overlay'), color: color.text, borderRadius: token('radius.large'),
          boxShadow: token('elevation.shadow.overlay'),
        }}
      >
        <h2 id={titleId} style={{ margin: 0, fontSize: 20, lineHeight: '24px', fontWeight: 653 }}>{confirmTitle(reqId, status)}</h2>
        <p style={{ margin: `${space.s050} 0 0`, fontSize: 14, lineHeight: '20px', color: color.subtle }}>
          {shortName}. New status: {statusLabel(status)}.
        </p>
        <p id={textId} style={{ margin: `${space.s200} 0 0`, fontSize: 14, lineHeight: '20px' }}>{status === 'na' ? NA_TEXT : MET_TEXT}</p>
        {hint ? <p style={{ margin: `${space.s100} 0 0`, fontSize: 14, lineHeight: '20px', color: color.subtle }}>{statusLabel(status)}: {hint}</p> : null}

        <div style={{ marginTop: space.s200 }}>
          <label htmlFor={`${titleId}-evidence`} style={labelStyle}>Evidence link (optional)</label>
          <input
            ref={firstField}
            id={`${titleId}-evidence`}
            type="text"
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
            placeholder="https://… or SECFIX-12"
            aria-invalid={tried && !parsed.ok}
            aria-describedby={`${titleId}-evidence-help`}
            style={field}
          />
          {tried && !parsed.ok
            ? <p id={`${titleId}-evidence-help`} role="alert" style={errorStyle}>{EVIDENCE_BAD}</p>
            : <p id={`${titleId}-evidence-help`} style={helpStyle}>Without one, the row shows &ldquo;No evidence linked&rdquo;.</p>}
        </div>

        <div style={{ marginTop: space.s200 }}>
          <label htmlFor={`${titleId}-note`} style={labelStyle}>{needNote ? 'Note (required)' : 'Note (optional)'}</label>
          <textarea
            id={`${titleId}-note`}
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-required={needNote}
            aria-invalid={tried && noteMissing}
            style={{ ...field, resize: 'vertical', display: 'block' }}
          />
          {tried && noteMissing ? <p role="alert" style={errorStyle}>{NOTE_NEEDED}</p> : null}
        </div>

        {error ? <p role="alert" style={{ ...errorStyle, fontSize: 14, lineHeight: '20px', marginTop: space.s200 }}>{error}</p> : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: space.s100, marginTop: space.s300 }}>
          <Button appearance="subtle" onClick={onCancel}>Cancel</Button>
          <Button appearance="primary" isLoading={busy} onClick={submit}>Confirm</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
