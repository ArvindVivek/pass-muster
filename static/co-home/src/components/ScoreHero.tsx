// The score card: the largest thing on the Board (design.md section 1). "Working score", the
// number at 64 px in the accent, "of 110", and the last saved assessment as its own labeled line.
// The number counts from the old value to the new one; a small "+10" or "−5" chip shows for 2 s.
import type { CSSProperties, ReactNode } from 'react';
import WarningIcon from '@atlaskit/icon/core/warning';
import { token } from '@atlaskit/tokens';
import type { BoardView } from '@contracts';
import { formatDate } from '@engine/dates';
import type { ScoreResult } from '@engine';
import { ACCENT, color, space } from '../theme';
import { pointsText } from './RequirementList';
import { useTicker } from './useTicker';

/** Shared by the three cards of the score row. */
export const cardStyle: CSSProperties = {
  display: 'flex', flexDirection: 'column', minWidth: 0, boxSizing: 'border-box',
  padding: `20px ${space.s300} ${space.s300}`,
  background: color.surfaceRaised, border: `1px solid ${color.border}`, borderRadius: token('radius.large'),
  boxShadow: token('elevation.shadow.raised'),
};
export const cardTitleStyle: CSSProperties = { margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600, color: color.subtle };

/** The score-change chip. `id` changes with every new change, so the fade starts again. */
export interface ScoreDelta { value: number; id: number }

/** −203, not -203: a real minus sign, so the number reads as a number. */
export function signed(n: number, plus = false): string {
  if (n < 0) return `−${Math.abs(n)}`;
  return plus ? `+${n}` : String(n);
}

export const UNASSESSED_LINE = 'Nothing marked yet. Every requirement counts as Not met until you mark it, so the score starts at −203 and cannot be reported yet.';
// Shown if the engine sends no text of its own (ScoreResult.reportBlock).
const REPORT_BLOCK_FALLBACK = 'Score cannot be reported until the system security plan is in place.';

export interface ScoreHeroProps {
  score: ScoreResult;
  lastAssessment: BoardView['lastAssessment'];
  delta: ScoreDelta | null;
  /** True when no requirement has been marked yet. */
  unassessed: boolean;
  /** The "Load sample company" button (or its progress) for the unassessed board. */
  sample?: ReactNode;
}

export function ScoreHero({ score, lastAssessment, delta, unassessed, sample }: ScoreHeroProps) {
  const shown = useTicker(score.score);
  const gaps = score.gaps.length;

  return (
    <section aria-labelledby="co-score-title" style={cardStyle}>
      <style>{SCORE_CSS}</style>
      <h2 id="co-score-title" style={cardTitleStyle}>Working score</h2>
      {/* Screen readers get the settled number once, not every frame of the count. */}
      <span role="status" style={srOnly}>Working score: {signed(score.score)} of 110</span>
      <div aria-hidden style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.s100, marginTop: space.s050 }}>
        <span
          data-testid="score-number"
          style={{ fontSize: 64, lineHeight: '72px', fontWeight: 700, letterSpacing: '-0.02em', color: ACCENT, fontVariantNumeric: 'tabular-nums' }}
        >
          {signed(shown)}
        </span>
        <span style={{ fontSize: 20, lineHeight: '28px', fontWeight: 500, color: color.subtle, whiteSpace: 'nowrap' }}>of 110</span>
        {delta ? (
          <span
            key={delta.id}
            className="co-delta"
            data-chip={delta.value > 0 ? 'delta-up' : 'delta-down'}
            style={{
              alignSelf: 'center', marginLeft: space.s050, padding: '2px 8px', borderRadius: 12,
              fontSize: 14, lineHeight: '20px', fontWeight: 700, fontVariantNumeric: 'tabular-nums',
              background: delta.value > 0 ? color.successBg : color.dangerBg,
              color: delta.value > 0 ? color.success : color.danger,
            }}
          >
            {signed(delta.value, true)}
          </span>
        ) : null}
      </div>

      {unassessed ? (
        <div style={{ marginTop: space.s100, display: 'grid', gap: space.s150, justifyItems: 'start' }}>
          <p style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: color.text }}>{UNASSESSED_LINE}</p>
          {sample}
        </div>
      ) : (
        <p style={{ margin: `${space.s050} 0 0`, fontSize: 14, lineHeight: '20px', color: color.subtle }}>
          {gaps === 0 ? 'No open gaps.' : `${gaps === 1 ? '1 open gap costs' : `${gaps} open gaps cost`} ${pointsText(score.lost)}.`}
        </p>
      )}

      {!score.reportable && !unassessed ? (
        <div
          role="note"
          style={{
            display: 'flex', alignItems: 'flex-start', gap: space.s100, marginTop: space.s200, padding: space.s150,
            background: color.warningBg, borderRadius: token('radius.medium'), fontSize: 14, lineHeight: '20px', color: color.text,
          }}
        >
          <span style={{ display: 'inline-flex', flex: 'none', paddingTop: 2 }}><WarningIcon label="Warning" color={token('color.icon.warning')} /></span>
          <span>{score.reportBlock ?? REPORT_BLOCK_FALLBACK}</span>
        </div>
      ) : null}

      <p style={{ margin: 0, marginTop: 'auto', paddingTop: space.s200, fontSize: 13, lineHeight: '20px', color: color.subtle }}>
        <span style={{ display: 'block', borderTop: `1px solid ${color.border}`, paddingTop: space.s150 }}>
          Last saved assessment:{' '}
          <span style={{ color: color.text, fontWeight: 500 }}>
            {lastAssessment ? `${signed(lastAssessment.score)} on ${formatDate(lastAssessment.savedAt.slice(0, 10))}` : 'none yet'}
          </span>
        </span>
      </p>
    </section>
  );
}

export const srOnly: CSSProperties = {
  position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
};

// The chip fades in, holds, and is gone by 2 s. With reduced motion it simply shows until the
// Board takes it away at 2 s.
const SCORE_CSS = `
@keyframes co-delta { 0% { opacity: 0; transform: translateY(4px); } 10% { opacity: 1; transform: none; } 80% { opacity: 1; } 100% { opacity: 0; } }
.co-delta { animation: co-delta 2s ease-out both; }
@media (prefers-reduced-motion: reduce) { .co-delta { animation: none; } }
`;
