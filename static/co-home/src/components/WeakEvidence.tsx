// The weak evidence strip (design.md section 1): one line under the score row that says how many
// points rest on evidence a reviewer would question, with a "Show" link and the Check evidence
// button. With the AI check off, the button is hidden and only the two code flags count.
import { useState } from 'react';
import Button from '@atlaskit/button/new';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import WarningIcon from '@atlaskit/icon/core/warning';
import { token } from '@atlaskit/tokens';
import type { BoardView, ReqRow } from '@contracts';
import type { FinishedJob } from '../lib/api';
import { color, space } from '../theme';
import { JobCard } from './JobCard';
import { MONO, pointsText } from './RequirementList';

export function weakSentence(points: number): string {
  if (points === 0) return 'No points rest on weak evidence';
  return `${points === 1 ? '1 point rests' : `${points} points rest`} on weak evidence`;
}

export interface WeakEvidenceProps {
  weak: BoardView['weak'];
  /** For the short names. */
  rows: ReqRow[];
  aiOn: boolean;
  /** The running evidence check, if any. */
  jobId: string | null;
  starting: boolean;
  error: string | null;
  onCheck: () => void;
  onJobDone: (job: FinishedJob) => void;
}

export function WeakEvidence({ weak, rows, aiOn, jobId, starting, error, onCheck, onJobDone }: WeakEvidenceProps) {
  const [open, setOpen] = useState(false);
  const names = new Map(rows.map((r) => [r.id, r.shortName]));
  const some = weak.items.length > 0;

  return (
    <section
      aria-label="Weak evidence"
      style={{ border: `1px solid ${color.border}`, borderRadius: token('radius.large'), background: color.sunken, padding: `${space.s150} ${space.s200}` }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.s200, rowGap: space.s100, minHeight: 32 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.s100, fontSize: 14, lineHeight: '20px' }}>
          {some
            ? <WarningIcon label="" color={token('color.icon.warning')} />
            : <CheckCircleIcon label="" color={token('color.icon.subtle')} />}
          <span style={{ fontWeight: 600, color: color.text }}>{weakSentence(weak.points)}</span>
          {some ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls="co-weak-list"
              onClick={() => setOpen((v) => !v)}
              style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', color: token('color.link'), cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}
            >
              {open ? 'Hide' : 'Show'}
            </button>
          ) : null}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.s150, fontSize: 13, color: color.subtle }}>
          {error ? <span role="alert" style={{ color: color.danger }}>{error}</span> : null}
          {!aiOn ? (
            <span>The AI check is off, so this counts missing and draft evidence only.</span>
          ) : jobId ? (
            <div style={{ width: 280, maxWidth: '100%' }}><JobCard inline jobId={jobId} onDone={onJobDone} /></div>
          ) : (
            <Button isLoading={starting} onClick={onCheck}>Check evidence</Button>
          )}
        </div>
      </div>
      {open && some ? (
        <ul id="co-weak-list" style={{ listStyle: 'none', margin: `${space.s150} 0 0`, padding: 0, borderTop: `1px solid ${color.border}` }}>
          {weak.items.map((w) => (
            <li
              key={w.reqId}
              className="co-weak-item"
              style={{
                display: 'grid', gridTemplateColumns: '128px minmax(0, 1.4fr) 80px minmax(0, 1fr)', columnGap: space.s200, alignItems: 'baseline',
                padding: `${space.s100} 0`, fontSize: 14, lineHeight: '20px', borderBottom: `1px solid ${color.border}`,
              }}
            >
              <span style={{ fontFamily: MONO, fontSize: 13, color: color.subtle, whiteSpace: 'nowrap' }}>{w.reqId}</span>
              <span>{names.get(w.reqId) ?? ''}</span>
              <span style={{ color: color.subtle, whiteSpace: 'nowrap' }}>{pointsText(w.points)}</span>
              <span style={{ color: color.warning }}>{w.why}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
