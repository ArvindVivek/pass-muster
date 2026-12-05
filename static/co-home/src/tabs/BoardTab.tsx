// The Board tab, the hero screen (design.md section 1): the score row (working score, the plan
// answer, what to do next), the weak evidence strip, and the requirement list. Every action
// returns a whole new board, which is put in place where it stands: the score counts from the
// old number to the new one, and a new reason slides in. Nothing is redrawn from a skeleton
// after the first load.
import { useCallback, useEffect, useRef, useState } from 'react';
import Button from '@atlaskit/button/new';
import { token } from '@atlaskit/tokens';
import type { BoardView, EvidenceRef, ReqRow } from '@contracts';
import type { Partial as PartialKind, Status } from '@engine';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Glossary } from '../components/Glossary';
import { JobCard } from '../components/JobCard';
import { freshReasons, PlanVerdict, type FreshReasons } from '../components/PlanVerdict';
import {
  needsConfirm, RequirementList, rowStatusLabel, startFilter, statusLabel, type ListFilter, type RowNotice,
} from '../components/RequirementList';
import { SCORE_ROW_CSS, ScoreHero, signed, type ScoreDelta } from '../components/ScoreHero';
import { ShortestPath } from '../components/ShortestPath';
import { BoardSkeleton } from '../components/Skeletons';
import { WeakEvidence } from '../components/WeakEvidence';
import { EmptyState, ErrorState } from '@kit/ui';
import { invoke, LOAD_FAILED, type FinishedJob } from '../lib/api';
import { SEED_FIRST_STEP } from '../../../../src/seed/sampleCompany';
import { color, space } from '../theme';
import type { TabProps } from './types';

/** Why 10 s: design.md gives a down-change this long to be taken back. */
export const UNDO_MS = 10_000;
/** Why 2 s: the score-change chip and the reason highlight both show this long (design.md). */
export const HIGHLIGHT_MS = 2_000;

interface PendingConfirm { row: ReqRow; status: Status; anchorY: number | null; via: 'menu' | 'ready' }
interface UndoNotice extends RowNotice { back?: { status: Status; partial: PartialKind; note: string | null } }
interface JobState { jobId: string | null; starting: boolean; error: string | null }
const NO_JOB: JobState = { jobId: null, starting: false, error: null };

/** Where an element sits on the page, in px from the top of the document. */
function pageY(el: HTMLElement | null): number | null {
  if (!el) return null;
  const box = el.getBoundingClientRect();
  return box.top + window.scrollY + box.height / 2;
}

export function BoardTab({ go }: TabProps) {
  const [board, setBoard] = useState<BoardView | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [delta, setDelta] = useState<ScoreDelta | null>(null);
  const [fresh, setFresh] = useState<FreshReasons | null>(null);
  // The list opens on the gaps (startFilter). `listRound` restarts the list when its data is replaced.
  const [filter, setFilter] = useState<ListFilter>('all');
  const [listRound, setListRound] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<UndoNotice | null>(null);
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [recheck, setRecheck] = useState<{ busy: boolean; done: boolean; error: string | null }>({ busy: false, done: false, error: null });
  const [check, setCheck] = useState<JobState>(NO_JOB);
  const [seed, setSeed] = useState<JobState>(NO_JOB);

  const current = useRef<BoardView | null>(null);
  const busy = useRef(false);
  const seq = useRef(0);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  /** Puts a new board in place. `announce` shows what changed: the chip and the fresh reasons. */
  const show = useCallback((next: BoardView, announce: boolean) => {
    const prev = current.current;
    current.current = next;
    setBoard(next);
    if (!prev || !announce) return;
    const change = next.score.score - prev.score.score;
    if (change !== 0) setDelta({ value: change, id: ++seq.current });
    const f = freshReasons(prev.plan, next.plan);
    if (f.codes.length > 0) setFresh({ ...f, id: ++seq.current });
  }, []);

  /** `restart` is for a board whose data was replaced (the sample just loaded): the list starts over. */
  const load = useCallback(async (announce: boolean, restart = false) => {
    setLoadFailed(false);
    const res = await invoke('getBoard', {});
    if (!alive.current) return;
    if (res.ok) {
      // A first board opens on its gaps, and so does a restarted one. A refresh keeps the reader's filter.
      if (current.current === null || restart) {
        setFilter(startFilter(res.data.rows));
        setListRound((n) => n + 1);
      }
      // After a reload, a check or sample load that is still going gets its progress bar back.
      if (current.current === null) {
        const { check: checkJob, seed: seedJob } = res.data.running;
        if (checkJob) setCheck((c) => (c.jobId || c.starting ? c : { jobId: checkJob, starting: false, error: null }));
        if (seedJob) setSeed((s) => (s.jobId || s.starting ? s : { jobId: seedJob, starting: false, error: null }));
      }
      show(res.data, announce);
      return;
    }
    console.error('[board] getBoard failed', res.error);
    // A failed refresh keeps the board that is already on screen; only a failed first load shows the error page.
    if (current.current === null) setLoadFailed(true);
  }, [show]);

  useEffect(() => { void load(false); }, [load]);

  useEffect(() => {
    if (!delta) return undefined;
    const t = setTimeout(() => setDelta(null), HIGHLIGHT_MS);
    return () => clearTimeout(t);
  }, [delta]);
  useEffect(() => {
    if (!fresh) return undefined;
    const t = setTimeout(() => setFresh(null), HIGHLIGHT_MS);
    return () => clearTimeout(t);
  }, [fresh]);
  useEffect(() => {
    if (notice?.kind !== 'undo') return undefined;
    const t = setTimeout(() => setNotice(null), UNDO_MS);
    return () => clearTimeout(t);
  }, [notice]);

  /** One change at a time: each answer is a whole board, so two in flight could land out of order. */
  const run = async (reqId: string, call: () => ReturnType<typeof invoke<'setStatus'>>) => {
    if (busy.current) return null;
    busy.current = true;
    setBusyId(reqId);
    const res = await call();
    busy.current = false;
    if (!alive.current) return null;
    setBusyId(null);
    return res;
  };

  // The handlers below are read through a ref, so the list rows get the same functions on every
  // render and only the rows that changed draw again.
  const handlers = {
    status: async (row: ReqRow, status: Status, partial: PartialKind, anchor: HTMLElement | null) => {
      if (status === row.status && partial === row.partial) return;
      if (needsConfirm(status)) {
        setDialogError(null);
        setPending({ row, status, anchorY: pageY(anchor), via: 'menu' });
        return;
      }
      // Down to Not met or Not assessed: it applies at once, with 10 s to take it back.
      const res = await run(row.id, () => invoke('setStatus', { reqId: row.id, status, partial }));
      if (!res) return;
      if (!res.ok) {
        console.error('[board] setStatus failed', res.error);
        setNotice({ reqId: row.id, kind: 'error', text: res.error.message });
        return;
      }
      show(res.data, true);
      const now = res.data.rows.find((r) => r.id === row.id);
      setNotice({
        reqId: row.id, kind: 'undo',
        text: `Set to ${now ? rowStatusLabel(now) : statusLabel(status)}. Score is now ${signed(res.data.score.score)} of 110.`,
        back: { status: row.status, partial: row.partial, note: row.note },
      });
    },
    undo: async () => {
      const n = notice;
      if (!n?.back) return;
      const { status, partial, note } = n.back;
      const res = await run(n.reqId, () => invoke('setStatus', { reqId: n.reqId, status, partial, ...(note ? { note } : {}) }));
      if (!res) return;
      if (!res.ok) {
        console.error('[board] undo failed', res.error);
        setNotice({ reqId: n.reqId, kind: 'error', text: res.error.message });
        return;
      }
      setNotice(null);
      show(res.data, true);
    },
    confirm: (row: ReqRow, anchor: HTMLElement | null) => {
      setDialogError(null);
      setPending({ row, status: 'met', anchorY: pageY(anchor), via: 'ready' });
    },
    submitConfirm: async (value: { note?: string; evidence?: EvidenceRef }) => {
      const p = pending;
      if (!p) return;
      setDialogError(null);
      const res = await run(p.row.id, () => (p.via === 'ready'
        ? invoke('confirmReady', { reqId: p.row.id, ...value })
        : invoke('setStatus', { reqId: p.row.id, status: p.status, partial: 'none', ...value })));
      if (!res) return;
      if (!res.ok) {
        console.error('[board] confirm failed', res.error);
        setDialogError(res.error.message);
        return;
      }
      setPending(null);
      setNotice(null);
      show(res.data, true);
    },
    recheck: async () => {
      if (recheck.busy) return;
      setRecheck((r) => ({ ...r, busy: true, error: null }));
      const res = await invoke('recheck', {});
      if (!alive.current) return;
      if (!res.ok) {
        console.error('[board] recheck failed', res.error);
        setRecheck({ busy: false, done: false, error: res.error.message });
        return;
      }
      // res.data.ready counts only rows this press newly marked; Jira's own update event often marks
      // them first, so the line counts the board's ready rows instead (RequirementList).
      setRecheck({ busy: false, done: true, error: null });
      show(res.data.board, true);
    },
    startCheck: async (reqId?: string) => {
      if (check.starting || check.jobId) return;
      setCheck({ jobId: null, starting: true, error: null });
      const res = await invoke('startEvidenceCheck', reqId ? { reqId } : {});
      if (!alive.current) return;
      if (!res.ok) {
        console.error('[board] startEvidenceCheck failed', res.error);
        setCheck({ jobId: null, starting: false, error: res.error.message });
        return;
      }
      setCheck({ jobId: res.data.jobId, starting: false, error: null });
    },
    checkDone: (job: FinishedJob) => {
      setCheck({ jobId: null, starting: false, error: job.status === 'failed' ? 'The evidence check did not finish. Try again.' : null });
      void load(true);
    },
    loadSample: async () => {
      if (seed.starting || seed.jobId) return;
      setSeed({ jobId: null, starting: true, error: null });
      const res = await invoke('seedSample', {});
      if (!alive.current) return;
      if (!res.ok) {
        console.error('[board] seedSample failed', res.error);
        setSeed({ jobId: null, starting: false, error: res.error.message });
        return;
      }
      setSeed({ jobId: res.data.jobId, starting: false, error: null });
    },
    sampleDone: (job: FinishedJob) => {
      // A failure is read back with the board (seedFailed), so it also shows after a reload.
      if (job.status === 'failed') console.error('[board] the sample company did not load', job.message);
      setSeed(NO_JOB);
      void load(false, true);
    },
  };
  const h = useRef(handlers);
  h.current = handlers;
  const onStatus = useCallback((row: ReqRow, status: Status, partial: PartialKind, anchor: HTMLElement | null) => { void h.current.status(row, status, partial, anchor); }, []);
  const onConfirm = useCallback((row: ReqRow, anchor: HTMLElement | null) => h.current.confirm(row, anchor), []);
  const onUndo = useCallback(() => { void h.current.undo(); }, []);
  const onDismissNotice = useCallback(() => setNotice(null), []);
  const onRetryCheck = useCallback((row: ReqRow) => { void h.current.startCheck(row.id); }, []);
  const onRecheck = useCallback(() => { void h.current.recheck(); }, []);

  if (loadFailed) return <ErrorState title={LOAD_FAILED} onRetry={() => void load(false)} />;
  if (!board) return <BoardSkeleton />;

  const sampleControl = seed.jobId ? (
    <div style={{ width: '100%', maxWidth: 360, textAlign: 'left' }}>
      <JobCard jobId={seed.jobId} onDone={handlers.sampleDone} firstStep={SEED_FIRST_STEP} />
    </div>
  ) : null;
  const seedProblem = seed.error ?? (seed.starting ? null : board.seedFailed);
  const sampleError = seedProblem ? <p role="alert" style={{ margin: 0, fontSize: 14, color: color.danger, maxWidth: 480 }}>{seedProblem}</p> : null;
  const loadLabel = seedProblem ? 'Try again' : 'Load sample company';

  // A sample load is running (just started, or reattached after a reload): the screen is about
  // that load, not about picking a project, which the load is about to do.
  // The kit's EmptyState is not used: its inbox icon says "nothing here", and this screen is busy.
  // The layout copies EmptyState's spacing so nothing moves when the empty state turns into this.
  if (board.projectKey === null && sampleControl) {
    return (
      <div
        data-testid="co-sample-loading"
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: space.s150, padding: `${space.s400} ${space.s300}`, color: color.text }}
      >
        <h2 style={{ margin: 0, font: token('font.heading.small', '600 16px/20px sans-serif'), color: color.text }}>Loading the sample company</h2>
        <p style={{ margin: 0, maxWidth: 420, font: token('font.body', '400 14px/20px sans-serif'), color: color.subtle }}>
          Pass Muster is making a sample Jira project with its fix work and evidence. It takes a minute or two and keeps going if you leave this page.
        </p>
        <div style={{ marginTop: space.s100, display: 'flex', justifyContent: 'center', width: '100%' }}>{sampleControl}</div>
      </div>
    );
  }

  if (board.projectKey === null) {
    return (
      <EmptyState
        title="No Jira project picked yet"
        body="Pick the Jira project that holds your security fix work, or load the sample company to try Pass Muster."
        action={(
          <div style={{ display: 'grid', gap: space.s150, justifyItems: 'center' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: space.s100 }}>
              <Button appearance="primary" isLoading={seed.starting} onClick={() => void handlers.loadSample()}>{loadLabel}</Button>
              <Button onClick={() => go('setup')}>Open Setup</Button>
            </div>
            {sampleError}
          </div>
        )}
      />
    );
  }

  const unassessed = board.rows.length > 0 && board.rows.every((r) => r.status === 'not_assessed');
  const gapCount = board.score.gaps.length;

  return (
    <div style={{ display: 'grid', gap: space.s200 }}>
      <style>{SCORE_ROW_CSS}</style>
      <div className="co-score-row">
        <ScoreHero
          score={board.score}
          lastAssessment={board.lastAssessment}
          delta={delta}
          unassessed={unassessed}
          sample={unassessed ? (
            sampleControl ?? (
              <>
                <Button isLoading={seed.starting} onClick={() => void handlers.loadSample()}>{loadLabel}</Button>
                {sampleError}
              </>
            )
          ) : undefined}
        />
        <PlanVerdict plan={board.plan} gapCount={gapCount} fresh={fresh} />
        <ShortestPath path={board.path} rows={board.rows} gapCount={gapCount} />
      </div>

      <WeakEvidence
        weak={board.weak}
        rows={board.rows}
        aiOn={board.aiOn}
        jobId={check.jobId}
        starting={check.starting}
        error={check.error}
        onCheck={() => void handlers.startCheck()}
        onJobDone={handlers.checkDone}
      />

      <div style={{ marginTop: space.s100 }}>
        <Glossary />
        <RequirementList
          key={listRound}
          rows={board.rows}
          filter={filter}
          onFilter={setFilter}
          busyId={busyId}
          notice={notice}
          rechecking={recheck.busy}
          rechecked={recheck.done}
          recheckError={recheck.error}
          onRecheck={onRecheck}
          onStatus={onStatus}
          onConfirm={onConfirm}
          onUndo={onUndo}
          onDismissNotice={onDismissNotice}
          onRetryCheck={onRetryCheck}
        />
      </div>

      {pending ? (
        <ConfirmDialog
          key={`${pending.row.id}-${pending.status}`}
          reqId={pending.row.id}
          shortName={pending.row.shortName}
          status={pending.status}
          anchorY={pending.anchorY}
          busy={busyId === pending.row.id}
          error={dialogError}
          onConfirm={(value) => void handlers.submitConfirm(value)}
          onCancel={() => { if (!busy.current) setPending(null); }}
        />
      ) : null}
    </div>
  );
}
