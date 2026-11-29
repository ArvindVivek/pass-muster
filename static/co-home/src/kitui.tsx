// Seam (main session). Stand-ins for the kit UI parts (design.md section 14, contract C14), with
// the kit's exact names and props, so the tabs import from here today and from '@kit/ui' after
// the Dec 5 kit sync with a one-line change. Waiting on the kit: the sync, and React 18 support
// (the kit is on React 19). LimitsLine is Closeout's own line: the kit's text has no rule date.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Button from '@atlaskit/button/new';
import Skeleton from '@atlaskit/skeleton';
import { RULES_CHECKED_ON } from '@engine';
import { formatDate } from '@engine/dates';
import { invoke } from './lib/api';
import { ACCENT, color, radius, space } from './theme';

export interface AppShellProps { accent: string; title: string; actions?: ReactNode; children?: ReactNode }
export function AppShell({ accent, title, actions, children }: AppShellProps) {
  return (
    <div style={{ background: color.surface, color: color.text, minHeight: '100vh', padding: `${space.s300} ${space.s300} ${space.s400}` }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space.s200, marginBottom: space.s200 }}>
        <h1 style={{ margin: 0, fontSize: 24, lineHeight: '28px', fontWeight: 653 }}>
          <span aria-hidden style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: accent, marginRight: space.s100 }} />
          {title}
        </h1>
        {actions ? <div>{actions}</div> : null}
      </header>
      <main>{children}</main>
    </div>
  );
}

export type ListLayout = 'list' | 'table' | 'cards' | 'detail';
export interface LoadingStateProps { layout: ListLayout; rows: number }
/** A skeleton in the final layout, so nothing jumps when the data lands. */
export function LoadingState({ layout, rows }: LoadingStateProps) {
  const rowEls = Array.from({ length: rows }, (_, i) => (
    <Skeleton key={i} width="100%" height={layout === 'table' ? 32 : 40} borderRadius={radius} />
  ));
  return (
    <div role="status" aria-label="Loading" style={{ display: 'grid', gap: space.s100 }}>
      {layout === 'cards' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: space.s200, marginBottom: space.s200 }}>
          {[0, 1, 2].map((i) => <Skeleton key={i} width="100%" height={180} borderRadius={radius} />)}
        </div>
      ) : null}
      {rowEls}
    </div>
  );
}

export interface EmptyStateProps { title: string; body: string; action?: ReactNode }
export function EmptyState({ title, body, action }: EmptyStateProps) {
  return (
    <section style={{ textAlign: 'center', padding: `${space.s400} ${space.s200}`, maxWidth: 560, margin: '0 auto' }}>
      <h2 style={{ fontSize: 20, margin: `0 0 ${space.s100}` }}>{title}</h2>
      <p style={{ color: color.subtle, margin: `0 0 ${space.s200}` }}>{body}</p>
      {action}
    </section>
  );
}

export interface ErrorStateProps { title?: string; onRetry: () => void }
export function ErrorState({ title, onRetry }: ErrorStateProps) {
  return (
    <EmptyState
      title={title ?? 'Closeout could not load this. Try again.'}
      body="If it keeps happening, reload the page."
      action={<Button onClick={onRetry}>Try again</Button>}
    />
  );
}

export function SampleLimitReached() {
  return (
    <p role="status" style={{ background: color.warningBg, color: color.text, padding: space.s150, borderRadius: radius, margin: 0 }}>
      The AI check has reached today&apos;s limit for this site. Every number and the code flags still work. It resets tomorrow.
    </p>
  );
}

/** The line every tab ends with (CLAUDE.md conventions). The date is one constant in the engine. */
export function LimitsLine() {
  return (
    <p style={{ color: color.subtlest, fontSize: 12, marginTop: space.s400 }}>
      A working aid. The Affirming Official decides. Nothing is sent to the government. Rules as in 32 CFR part 170,
      unchanged since Dec 16, 2024. Checked on {formatDate(RULES_CHECKED_ON)}.
    </p>
  );
}

export interface JobProgressProps { jobId: string; onDone: (status: 'done' | 'failed') => void }
// Why 1000 ms: a job step takes seconds; polling faster only spends resolver calls.
const POLL_MS = 1000;
export function JobProgress({ jobId, onDone }: JobProgressProps) {
  const [view, setView] = useState<{ step: number; total: number; message: string }>({ step: 0, total: 1, message: 'Starting' });
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const res = await invoke('getJob', { jobId });
      if (!alive) return;
      if (!res.ok) { done.current('failed'); return; }
      setView(res.data);
      if (res.data.status === 'done' || res.data.status === 'failed') { done.current(res.data.status); return; }
      setTimeout(() => void tick(), POLL_MS);
    };
    void tick();
    return () => { alive = false; };
  }, [jobId]);
  const pct = view.total > 0 ? Math.round((view.step / view.total) * 100) : 0;
  return (
    <div role="status" aria-live="polite" style={{ display: 'grid', gap: space.s050 }}>
      <span style={{ fontSize: 14 }}>{view.message}</span>
      <div style={{ height: 6, background: color.sunken, borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: ACCENT, transition: 'width 300ms ease-out' }} />
      </div>
    </div>
  );
}
