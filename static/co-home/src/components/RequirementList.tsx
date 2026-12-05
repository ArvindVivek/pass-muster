// The requirement list of the Board tab (design.md section 1): filter chips, "Recheck Jira",
// and the 110 rows grouped by family. The Board opens it on the Gaps filter (startFilter), so the
// work to do leads and the page is short; "All 110" is one click away, at the top and under the
// list. In the All view a family with gaps starts open and the others start closed (firstOpen).
// This file also holds the small parts every Board card shares: Chip, PopupChip and BridgeLink.
import {
  memo, useMemo, useRef, useState,
  type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref,
} from 'react';
import Button from '@atlaskit/button/new';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import CheckCircleUncheckedIcon from '@atlaskit/icon/core/check-circle-unchecked';
import CheckMarkIcon from '@atlaskit/icon/core/check-mark';
import ChevronDownIcon from '@atlaskit/icon/core/chevron-down';
import ChevronRightIcon from '@atlaskit/icon/core/chevron-right';
import CrossCircleIcon from '@atlaskit/icon/core/cross-circle';
import MinusIcon from '@atlaskit/icon/core/minus';
import RefreshIcon from '@atlaskit/icon/core/refresh';
import UndoIcon from '@atlaskit/icon/core/undo';
import WarningIcon from '@atlaskit/icon/core/warning';
import Popup from '@atlaskit/popup';
import { token } from '@atlaskit/tokens';
import type { ReqRow, RowFlag } from '@contracts';
import { requirements, type Family, type Partial as PartialKind, type Status } from '@engine';
import { color, radius, space } from '../theme';

// ---------------------------------------------------------------------------------------------
// Shared parts
// ---------------------------------------------------------------------------------------------

export const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/** "1 point", "5 points". Numbers explain themselves (design.md, copy rules). */
export function pointsText(n: number): string {
  return n === 1 ? '1 point' : `${n} points`;
}

export type ChipTone = 'neutral' | 'outline' | 'warning' | 'danger' | 'success' | 'info' | 'new';

const TONES: Record<ChipTone, CSSProperties> = {
  neutral: { background: token('color.background.neutral'), color: color.subtle },
  outline: { background: 'transparent', color: color.subtle, borderColor: token('color.border.bold') },
  warning: { background: color.warningBg, color: color.warning },
  danger: { background: color.dangerBg, color: color.danger },
  success: { background: color.successBg, color: color.success },
  info: { background: token('color.background.information'), color: token('color.text.information') },
  new: { background: token('color.background.accent.yellow.subtler'), color: token('color.text.accent.yellow.bolder') },
};

export function chipStyle(tone: ChipTone): CSSProperties {
  return {
    display: 'inline-flex', alignItems: 'center', gap: 4, height: 20, padding: '0 6px', boxSizing: 'border-box',
    border: '1px solid transparent', borderRadius: radius, fontSize: 12, lineHeight: '16px', fontWeight: 500,
    whiteSpace: 'nowrap', fontFamily: 'inherit', ...TONES[tone],
  };
}

/** A small label. Every tone is a token pair that stays readable in light and dark. */
export function Chip({ tone = 'neutral', children }: { tone?: ChipTone; children: ReactNode }) {
  return <span data-chip={tone} style={chipStyle(tone)}>{children}</span>;
}

function setRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}

export interface PopupChipProps {
  /** 'text' looks like a quiet link instead of a chip. */
  tone?: ChipTone | 'text';
  label: ReactNode;
  /** Bold first line of the popup. */
  title?: string;
  mono?: boolean;
  children: ReactNode;
}

/** A chip that opens a small popup next to itself (rule text, evidence links, AI reasons). */
export function PopupChip({ tone = 'neutral', label, title, mono, children }: PopupChipProps) {
  const [open, setOpen] = useState(false);
  const look: CSSProperties = tone === 'text'
    ? {
      background: 'none', border: 'none', padding: 0, font: 'inherit', fontSize: 13, color: color.subtle,
      textDecoration: 'underline dotted', textUnderlineOffset: 3, whiteSpace: 'nowrap',
    }
    : chipStyle(tone);
  return (
    <Popup
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-start"
      content={() => (
        <div style={{ maxWidth: 340, padding: space.s200, fontSize: 14, lineHeight: '20px', color: color.text }}>
          {title ? <p style={{ margin: `0 0 ${space.s050}`, fontWeight: 600 }}>{title}</p> : null}
          {children}
        </div>
      )}
      trigger={(triggerProps) => (
        <button
          {...triggerProps}
          type="button"
          className="co-chip-btn"
          data-chip={tone}
          onClick={() => setOpen((v) => !v)}
          style={{ ...look, cursor: 'pointer', ...(mono ? { fontFamily: MONO, fontSize: 11.5 } : {}) }}
        >
          {label}
        </button>
      )}
    />
  );
}

/**
 * A link that leaves the app. Inside Jira the page is an iframe, so a plain link would open
 * inside the frame: the Forge bridge opens it in a new tab instead. Mock mode has no bridge.
 */
export function BridgeLink({ href, mockHref, children, style }: { href: string; mockHref?: string; children: ReactNode; style?: CSSProperties }) {
  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (__CO_MOCK__) return;
    e.preventDefault();
    import('@forge/bridge')
      .then(({ router }) => router.open(href))
      .catch((err: unknown) => console.error('[board] could not open the link', err));
  };
  return (
    <a
      href={__CO_MOCK__ ? mockHref ?? href : href}
      target="_blank"
      rel="noreferrer"
      onClick={open}
      style={{ color: token('color.link'), fontWeight: 500, whiteSpace: 'nowrap', ...style }}
    >
      {children}
    </a>
  );
}

/** A Jira work item key that opens the work item. */
export function JiraKeyLink({ jiraKey }: { jiraKey: string }) {
  return (
    <BridgeLink href={`/browse/${jiraKey}`} mockHref={`https://example.atlassian.net/browse/${jiraKey}`}>
      {jiraKey}
    </BridgeLink>
  );
}

// ---------------------------------------------------------------------------------------------
// Statuses
// ---------------------------------------------------------------------------------------------

const STATUS_LABEL: Record<Status, string> = {
  met: 'Met',
  met_enduring_exception: 'Met (enduring exception)',
  met_temporary_deficiency: 'Met (temporary deficiency)',
  na: 'Not applicable',
  not_met: 'Not met',
  not_assessed: 'Not assessed',
};

/** One plain line for the two terms a newcomer will not know (32 CFR 170.4, in our words). */
export const STATUS_HINT: Partial<Record<Status, string>> = {
  met_enduring_exception: 'Full compliance is not feasible for this system (for example test equipment or shop machines), and the security plan says so.',
  met_temporary_deficiency: 'A short lapse with a known fix under way, written down in an operational plan of action.',
};

export function statusLabel(status: Status): string {
  return STATUS_LABEL[status];
}

export function isMetStatus(status: Status): boolean {
  return status === 'met' || status === 'met_enduring_exception' || status === 'met_temporary_deficiency';
}

/** Moving up to any Met status or to Not applicable is a person's confirmation, so it asks first. */
export function needsConfirm(status: Status): boolean {
  return isMetStatus(status) || status === 'na';
}

export function isGap(row: Pick<ReqRow, 'status'>): boolean {
  return row.status === 'not_met' || row.status === 'not_assessed';
}

// 170.24(c)(2)(i)(B)(4) and (5): the only two requirements with partial credit (3 points instead of 5).
const PARTIAL_CHOICES: Record<string, { full: string; part: string; partial: PartialKind }> = {
  mfa_remote_privileged: { full: 'No multi-factor sign-in (5 pts)', part: 'Only for remote and admin access (3 pts)', partial: 'mfa_remote_privileged' },
  encryption_not_fips: { full: 'No encryption (5 pts)', part: 'Encryption, not FIPS-validated (3 pts)', partial: 'encryption_not_fips' },
};

interface Choice { status: Status; partial: PartialKind; label: string; hint?: string; group?: string }

export function statusChoices(row: Pick<ReqRow, 'partialKind'>): Choice[] {
  const up: Choice[] = (['met', 'met_enduring_exception', 'met_temporary_deficiency', 'na'] as const).map((status) => {
    const hint = STATUS_HINT[status];
    return { status, partial: 'none', label: STATUS_LABEL[status], ...(hint ? { hint } : {}) };
  });
  const two = row.partialKind ? PARTIAL_CHOICES[row.partialKind] : undefined;
  const notMet: Choice[] = two
    ? [
      { status: 'not_met', partial: 'none', label: two.full, group: 'Not met' },
      { status: 'not_met', partial: two.partial, label: two.part, group: 'Not met' },
    ]
    : [{ status: 'not_met', partial: 'none', label: STATUS_LABEL.not_met }];
  return [...up, ...notMet, { status: 'not_assessed', partial: 'none', label: STATUS_LABEL.not_assessed }];
}

/** What the status button shows. The two partial rows say how many points the gap costs. */
export function rowStatusLabel(row: Pick<ReqRow, 'status' | 'partialKind' | 'cost'>): string {
  if (row.status === 'not_met' && row.partialKind) return `Not met (${row.cost} pts)`;
  return STATUS_LABEL[row.status];
}

function StatusIcon({ status }: { status: Status }) {
  if (isMetStatus(status)) return <CheckCircleIcon label="" color={token('color.icon.success')} />;
  if (status === 'not_met') return <CrossCircleIcon label="" color={token('color.icon.danger')} />;
  if (status === 'na') return <MinusIcon label="" color={token('color.icon.subtle')} />;
  return <CheckCircleUncheckedIcon label="" color={token('color.icon.subtle')} />;
}

// ---------------------------------------------------------------------------------------------
// Status menu
// ---------------------------------------------------------------------------------------------

type PickStatus = (row: ReqRow, status: Status, partial: PartialKind, anchor: HTMLElement | null) => void;

function StatusMenu({ row, busy, onPick }: { row: ReqRow; busy: boolean; onPick: PickStatus }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  const choices = useMemo(() => statusChoices(row), [row]);
  const label = rowStatusLabel(row);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = items[(at + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length];
    next?.focus();
  };

  return (
    <Popup
      isOpen={open}
      onClose={() => setOpen(false)}
      placement="bottom-end"
      content={() => (
        <div role="menu" aria-label={`Status of ${row.id}`} onKeyDown={onKey} style={{ width: 320, padding: `${space.s050} 0` }}>
          {choices.map((c, i) => {
            const current = c.status === row.status && c.partial === row.partial;
            const prev = choices[i - 1];
            const startsDown = c.status === 'not_met' && prev?.status !== 'not_met';
            return (
              <div key={`${c.status}-${c.partial}`}>
                {startsDown ? <div role="separator" style={{ borderTop: `1px solid ${color.border}`, margin: `${space.s050} 0` }} /> : null}
                {startsDown && c.group ? (
                  <div style={{ padding: `${space.s050} ${space.s150}`, fontSize: 12, fontWeight: 600, color: color.subtle }}>{c.group}</div>
                ) : null}
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={current}
                  className="co-menu-item"
                  onClick={() => { setOpen(false); onPick(row, c.status, c.partial, button.current); }}
                  style={{
                    display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) 16px', columnGap: space.s100, alignItems: 'start',
                    width: '100%', textAlign: 'left', border: 'none', background: 'none', cursor: 'pointer',
                    padding: `6px ${space.s150}`, font: 'inherit', fontSize: 14, lineHeight: '20px', color: color.text,
                  }}
                >
                  <span style={{ display: 'inline-flex', paddingTop: 2 }}><StatusIcon status={c.status} /></span>
                  <span>
                    <span style={{ display: 'block', fontWeight: current ? 600 : 400 }}>{c.label}</span>
                    {c.hint ? <span style={{ display: 'block', fontSize: 12, lineHeight: '16px', color: color.subtle }}>{c.hint}</span> : null}
                  </span>
                  <span style={{ display: 'inline-flex', paddingTop: 2 }}>
                    {/* Decorative: aria-checked already says which choice is current, and a label here would change the item's name. */}
                    {current ? <CheckMarkIcon label="" color={token('color.icon.subtle')} /> : null}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
      trigger={({ ref, ...aria }) => (
        <button
          {...aria}
          ref={(el) => { button.current = el; setRef(ref as Ref<HTMLButtonElement>, el); }}
          type="button"
          className="co-status-btn"
          aria-label={`Status of ${row.id} ${row.shortName}: ${label}`}
          aria-busy={busy}
          onClick={() => setOpen((v) => !v)}
          style={{
            display: 'grid', gridTemplateColumns: '16px minmax(0, 1fr) 16px', columnGap: space.s100, alignItems: 'center',
            width: '100%', height: 32, padding: `0 ${space.s100}`, boxSizing: 'border-box', textAlign: 'left', cursor: 'pointer',
            border: `1px solid ${token('color.border.input')}`, borderRadius: radius, background: token('color.background.input'),
            font: 'inherit', fontSize: 14, color: color.text, opacity: busy ? 0.6 : 1,
          }}
        >
          <StatusIcon status={row.status} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
          <ChevronDownIcon label="" color={token('color.icon.subtle')} size="small" />
        </button>
      )}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------------------------

/** A short message that takes the place of a row's details: the 10 s Undo, or an action error. */
export interface RowNotice { reqId: string; kind: 'undo' | 'error'; text: string }

const FLAG_TEXT: Record<RowFlag, string> = {
  no_evidence: 'No evidence linked',
  draft: 'Evidence is a draft',
  off_topic: 'Off topic',
  partly: 'Partly',
  check_failed: 'Could not check this one.',
};
const FLAG_TONE: Record<RowFlag, ChipTone> = {
  no_evidence: 'warning', draft: 'warning', off_topic: 'danger', partly: 'warning', check_failed: 'neutral',
};

function pointsChip(row: ReqRow): string {
  if (row.partialKind) return '3 or 5 pts';
  return row.points === 1 ? '1 pt' : `${row.points} pts`;
}

const linkButton: CSSProperties = {
  background: 'none', border: 'none', padding: 0, font: 'inherit', fontSize: 13, fontWeight: 500,
  color: token('color.link'), cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
};

function FlagChip({ row, flag, onRetryCheck }: { row: ReqRow; flag: RowFlag; onRetryCheck: (row: ReqRow) => void }) {
  if (flag === 'check_failed') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: space.s100 }}>
        <Chip tone="neutral">{FLAG_TEXT[flag]}</Chip>
        <button type="button" style={linkButton} onClick={() => onRetryCheck(row)} aria-label={`Try again: check the evidence of ${row.id}`}>
          Try again
        </button>
      </span>
    );
  }
  const aiFlag = flag === 'off_topic' || flag === 'partly';
  if (aiFlag && row.reason) {
    return (
      <PopupChip tone={FLAG_TONE[flag]} label={FLAG_TEXT[flag]} title="What the AI check found">
        <p style={{ margin: 0 }}>{row.reason}</p>
        {row.quote ? (
          <p style={{ margin: `${space.s100} 0 0`, paddingLeft: space.s100, borderLeft: `2px solid ${color.border}`, color: color.subtle }}>
            From the evidence: &ldquo;{row.quote}&rdquo;
          </p>
        ) : null}
        <p style={{ margin: `${space.s100} 0 0`, fontSize: 12, lineHeight: '16px', color: color.subtle }}>
          A hint for a person to check. It never changes the score.
        </p>
      </PopupChip>
    );
  }
  return <Chip tone={FLAG_TONE[flag]}>{FLAG_TEXT[flag]}</Chip>;
}

interface RowActions {
  onStatus: PickStatus;
  onConfirm: (row: ReqRow, anchor: HTMLElement | null) => void;
  onUndo: () => void;
  onDismissNotice: () => void;
  onRetryCheck: (row: ReqRow) => void;
}
interface RowProps extends RowActions { row: ReqRow; busy: boolean; notice: RowNotice | null }

const Row = memo(function Row({ row, busy, notice, onStatus, onConfirm, onUndo, onDismissNotice, onRetryCheck }: RowProps) {
  const n = row.evidence.length;
  return (
    <div role="listitem" className={`co-row${notice ? ` co-row-${notice.kind}` : ''}`} data-req={row.id}>
      <span className="co-row-id" style={{ fontFamily: MONO, fontSize: 13, color: color.subtle, whiteSpace: 'nowrap' }}>{row.id}</span>
      <span className="co-row-name" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s100, rowGap: 2, fontSize: 14, lineHeight: '20px' }}>
        <span>{row.shortName}</span>
        <Chip>{pointsChip(row)}</Chip>
      </span>
      <div className="co-row-meta" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: space.s150, rowGap: space.s050, fontSize: 13, minWidth: 0 }}>
        {notice ? (
          <span role={notice.kind === 'error' ? 'alert' : 'status'} style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: space.s100, fontSize: 14, color: color.text }}>
            {notice.kind === 'error'
              ? <WarningIcon label="" color={token('color.icon.danger')} />
              : <UndoIcon label="" color={token('color.icon.information')} />}
            <span>{notice.text}</span>
            {notice.kind === 'undo'
              ? <Button spacing="compact" onClick={onUndo}>Undo</Button>
              : <Button spacing="compact" appearance="subtle" onClick={onDismissNotice}>Dismiss</Button>}
          </span>
        ) : (
          <>
            {row.jiraKey ? <JiraKeyLink jiraKey={row.jiraKey} /> : null}
            {n > 0 ? (
              <PopupChip tone="text" label={n === 1 ? '1 evidence link' : `${n} evidence links`} title={`Evidence for ${row.id}`}>
                <ul style={{ margin: 0, paddingLeft: space.s200 }}>
                  {row.evidence.map((e) => (
                    <li key={e.id}><BridgeLink href={e.url} style={{ whiteSpace: 'normal' }}>{e.title}</BridgeLink></li>
                  ))}
                </ul>
              </PopupChip>
            ) : null}
            {row.flags.map((f) => <FlagChip key={f} row={row} flag={f} onRetryCheck={onRetryCheck} />)}
            {row.readyToConfirm ? (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: space.s100 }}>
                <Chip tone="info">Ready to confirm</Chip>
                <Button
                  spacing="compact"
                  appearance="primary"
                  aria-label={`Confirm ${row.id}`}
                  onClick={(e) => onConfirm(row, e.currentTarget as HTMLElement)}
                >
                  Confirm
                </Button>
              </span>
            ) : null}
          </>
        )}
      </div>
      <div className="co-row-status">
        <StatusMenu row={row} busy={busy} onPick={onStatus} />
      </div>
    </div>
  );
});

// ---------------------------------------------------------------------------------------------
// The list
// ---------------------------------------------------------------------------------------------

export type ListFilter = 'all' | 'gaps' | 'ready' | 'weak';

const FILTERS: { key: ListFilter; label: string; test: (r: ReqRow) => boolean; empty: string }[] = [
  { key: 'all', label: 'All', test: () => true, empty: 'No requirements to show.' },
  { key: 'gaps', label: 'Gaps', test: isGap, empty: 'No open gaps.' },
  {
    key: 'ready', label: 'Ready to confirm', test: (r) => r.readyToConfirm,
    empty: 'Nothing is ready to confirm. When a fix work item is closed in Jira, press Recheck Jira.',
  },
  { key: 'weak', label: 'Weak evidence', test: (r) => r.flags.length > 0, empty: 'No requirement rests on weak evidence.' },
];

/**
 * The filter a board opens on: its gaps, so a reader sees the work to do before the 110-row list.
 * A board with no gaps, or with nothing marked yet (every row is a gap), opens on all rows.
 */
export function startFilter(rows: readonly Pick<ReqRow, 'status'>[]): ListFilter {
  const gaps = rows.filter(isGap).length;
  return gaps > 0 && gaps < rows.length ? 'gaps' : 'all';
}

/**
 * Which families start open in the All view: the ones with gaps. When that tells nothing apart
 * (every family has gaps, as on a board with nothing marked yet), only the first one opens, so
 * the page starts as a list of families and not as 110 open rows.
 */
export function firstOpen(groups: readonly { family: Family; rows: readonly Pick<ReqRow, 'status'>[] }[]): Partial<Record<Family, boolean>> {
  const open: Partial<Record<Family, boolean>> = {};
  const everyFamilyHasGaps = groups.length > 1 && groups.every((g) => g.rows.some(isGap));
  groups.forEach((g, i) => { open[g.family] = everyFamilyHasGaps ? i === 0 : g.rows.some(isGap); });
  return open;
}

let familyNames: Map<Family, string> | null = null;
function familyName(family: Family): string {
  familyNames ??= new Map(requirements().map((r) => [r.family, r.familyName]));
  return familyNames.get(family) ?? family;
}

/** "3 gaps, 3 points lost", or "no gaps". */
export function familySummary(rows: ReqRow[]): string {
  const gaps = rows.filter(isGap);
  if (gaps.length === 0) return 'no gaps';
  const lost = gaps.reduce((sum, r) => sum + r.cost, 0);
  return `${gaps.length === 1 ? '1 gap' : `${gaps.length} gaps`}, ${pointsText(lost)} lost`;
}

export interface RequirementListProps extends RowActions {
  rows: ReqRow[];
  filter: ListFilter;
  onFilter: (next: ListFilter) => void;
  /** The row whose change is on its way to the backend. */
  busyId: string | null;
  notice: RowNotice | null;
  rechecking: boolean;
  /** True once "Recheck Jira" has answered; the line then counts the rows ready to confirm. */
  rechecked: boolean;
  recheckError: string | null;
  onRecheck: () => void;
}

export function RequirementList(props: RequirementListProps) {
  const { rows, filter, onFilter, busyId, notice, rechecking, rechecked, recheckError, onRecheck } = props;
  // Counted from the board, not the recheck answer: Jira's own update event often marks a closed
  // work item ready before the button is pressed, and the line must match the Ready to confirm chip.
  const readyCount = rows.filter((r) => r.readyToConfirm).length;
  const { onStatus, onConfirm, onUndo, onDismissNotice, onRetryCheck } = props;

  const groups = useMemo(() => {
    const byFamily = new Map<Family, ReqRow[]>();
    for (const r of rows) {
      const list = byFamily.get(r.family) ?? [];
      list.push(r);
      byFamily.set(r.family, list);
    }
    return [...byFamily.entries()].map(([family, list]) => ({ family, rows: list }));
  }, [rows]);

  // Open or closed is decided once, from the first rows: a family must not fold shut under the
  // reader the moment its last gap is confirmed.
  const [openAll, setOpenAll] = useState<Partial<Record<Family, boolean>>>(() => firstOpen(groups));
  // With a filter on, every family that still has rows shows them, unless the reader folds it.
  const [closedFiltered, setClosedFiltered] = useState<Partial<Record<Family, boolean>>>({});

  const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0]!;
  const noticeId = notice?.reqId ?? null;
  const visible = groups
    // A row with a live Undo stays on screen even if the change took it out of the filter.
    .map((g) => ({ ...g, shown: g.rows.filter((r) => active.test(r) || r.id === noticeId) }))
    .filter((g) => g.shown.length > 0);
  const shownCount = visible.reduce((sum, g) => sum + g.shown.length, 0);

  const isOpen = (family: Family) => (filter === 'all' ? openAll[family] === true : closedFiltered[family] !== true);
  const toggle = (family: Family) => {
    if (filter === 'all') setOpenAll((m) => ({ ...m, [family]: !(m[family] === true) }));
    else setClosedFiltered((m) => ({ ...m, [family]: !(m[family] === true) }));
  };

  return (
    <section aria-label="Requirements">
      <style>{LIST_CSS}</style>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.s150, marginBottom: space.s150 }}>
        <div role="group" aria-label="Filter the requirements" style={{ display: 'flex', flexWrap: 'wrap', gap: space.s100 }}>
          {FILTERS.map((f) => {
            const on = f.key === filter;
            return (
              <button
                key={f.key}
                type="button"
                className="co-filter"
                aria-pressed={on}
                data-chip={on ? 'filter-on' : 'filter'}
                onClick={() => onFilter(f.key)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: `0 ${space.s150}`, boxSizing: 'border-box',
                  borderRadius: 16, cursor: 'pointer', font: 'inherit', fontSize: 14, fontWeight: 500,
                  border: `1px solid ${on ? token('color.border.selected') : color.border}`,
                  background: on ? token('color.background.selected') : color.surface,
                  color: on ? token('color.text.selected') : color.subtle,
                }}
              >
                <span>{f.label}</span>
                <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{rows.filter(f.test).length}</span>
              </button>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.s150 }}>
          {recheckError ? (
            <span role="alert" style={{ fontSize: 14, color: color.danger }}>{recheckError}</span>
          ) : rechecked ? (
            <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: space.s100, fontSize: 14, color: color.subtle }}>
              <span>{readyCount} ready to confirm</span>
              {readyCount > 0 && filter !== 'ready'
                ? <button type="button" style={linkButton} onClick={() => onFilter('ready')}>Show them</button>
                : null}
            </span>
          ) : null}
          <Button iconBefore={RefreshIcon} isLoading={rechecking} onClick={onRecheck}>Recheck Jira</Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <p style={{ margin: 0, padding: space.s300, textAlign: 'center', color: color.subtle, border: `1px solid ${color.border}`, borderRadius: token('radius.large') }}>
          {active.empty}
        </p>
      ) : (
        <div style={{ border: `1px solid ${color.border}`, borderRadius: token('radius.large'), overflow: 'hidden', background: color.surface }}>
          {visible.map((g, i) => {
            const open = isOpen(g.family);
            const name = familyName(g.family);
            const count = filter === 'all'
              ? (g.rows.length === 1 ? '1 requirement' : `${g.rows.length} requirements`)
              : `${g.shown.length} of ${g.rows.length} shown`;
            return (
              <div key={g.family} style={i > 0 ? { borderTop: `1px solid ${color.border}` } : undefined}>
                <button
                  type="button"
                  className="co-group-head"
                  aria-expanded={open}
                  aria-controls={`co-family-${g.family}`}
                  onClick={() => toggle(g.family)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: space.s100, width: '100%', minHeight: 40, boxSizing: 'border-box',
                    padding: `${space.s100} ${space.s150}`, border: 'none', cursor: 'pointer', textAlign: 'left',
                    background: color.sunken, font: 'inherit', fontSize: 14, color: color.text,
                  }}
                >
                  {open ? <ChevronDownIcon label="" color={token('color.icon.subtle')} /> : <ChevronRightIcon label="" color={token('color.icon.subtle')} />}
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 600 }}>{name}</span>
                    <span style={{ color: color.subtle }}>: {familySummary(g.rows)}</span>
                  </span>
                  <span style={{ fontSize: 12, color: color.subtle, whiteSpace: 'nowrap' }}>{count}</span>
                </button>
                {open ? (
                  <div role="list" id={`co-family-${g.family}`} aria-label={name}>
                    {g.shown.map((r) => (
                      <Row
                        key={r.id}
                        row={r}
                        busy={busyId === r.id}
                        notice={notice?.reqId === r.id ? notice : null}
                        onStatus={onStatus}
                        onConfirm={onConfirm}
                        onUndo={onUndo}
                        onDismissNotice={onDismissNotice}
                        onRetryCheck={onRetryCheck}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
          {filter !== 'all' ? (
            // A filtered list says so where it ends, with the way back to everything.
            <p className="co-list-foot" style={{ margin: 0, padding: `10px ${space.s150}`, borderTop: `1px solid ${color.border}`, fontSize: 13, lineHeight: '20px', color: color.subtle }}>
              Showing {shownCount} of {rows.length} requirements.{' '}
              <button type="button" style={linkButton} onClick={() => onFilter('all')}>Show all {rows.length}</button>
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

const LIST_CSS = `
.co-row {
  display: grid;
  grid-template-columns: 128px minmax(0, 1.15fr) minmax(0, 1.45fr) 248px;
  grid-template-areas: "id name meta status";
  column-gap: 16px;
  align-items: center;
  min-height: 44px;
  box-sizing: border-box;
  padding: 6px 12px 6px 36px;
  border-top: 1px solid ${color.border};
}
.co-row-id { grid-area: id; }
.co-row-name { grid-area: name; }
.co-row-meta { grid-area: meta; }
.co-row-status { grid-area: status; }
.co-row-undo { background: ${token('color.background.information')}; }
.co-row-error { background: ${color.dangerBg}; }
@media (max-width: 899px) {
  .co-row {
    grid-template-columns: minmax(0, 1fr) 248px;
    grid-template-areas: "id status" "name name" "meta meta";
    row-gap: 6px;
    padding: 10px 12px;
  }
}
/* A phone has no room for the ID beside a 248 px status box (the box covered the ID), so the row stacks. */
@media (max-width: 559px) {
  .co-row {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "id" "name" "meta" "status";
  }
  .co-row-status { margin-top: 2px; }
}
.co-group-head:hover { background: ${token('color.background.neutral.hovered')} !important; }
.co-status-btn:hover { background: ${token('color.background.input.hovered')} !important; }
.co-menu-item:hover, .co-menu-item:focus-visible { background: ${token('color.background.neutral.subtle.hovered')} !important; outline: none; }
.co-filter:hover { border-color: ${token('color.border.bold')} !important; }
.co-chip-btn:hover { text-decoration: underline; }
.co-status-btn:focus-visible, .co-filter:focus-visible, .co-group-head:focus-visible, .co-chip-btn:focus-visible {
  outline: 2px solid ${token('color.border.focused')};
  outline-offset: 2px;
}
.co-group-head:focus-visible { outline-offset: -2px; }
`;
