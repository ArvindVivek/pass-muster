// The score card: the largest thing on the Board (design.md section 1). "Working score", the
// number at 64 px in the accent, "of 110", a meter with the 88 mark, where the lost points went
// (the open gaps grouped by what each costs), and the last saved assessment as its own labeled line.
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

/** The same for a sentence that came with a hyphen in it ("The score is -203 of 110"). */
export function minusSigns(text: string): string {
  return text.replace(/(^|[\s(])-(?=\d)/g, '$1−');
}

/** The lowest score that allows a fix plan: 80% of 110 (32 CFR 170.21(a)(2)(i)). */
export const PLAN_MARK = 88;
const TOP = 110;

/**
 * The score as a bar from 0 to 110, with a mark at 88. It is a picture of numbers the cards
 * already say in words, so screen readers skip it. A score under 0 shows an empty bar.
 * The fill is neutral: the accent stays with the number itself.
 */
function ScoreMeter({ score }: { score: number }) {
  const fill = Math.max(0, Math.min(TOP, score)) / TOP;
  const mark = PLAN_MARK / TOP;
  return (
    <div data-testid="score-meter" style={{ marginTop: space.s150 }}>
      <div aria-hidden style={{ position: 'relative', height: 8, borderRadius: 4, background: token('color.background.neutral') }}>
        <div className="co-meter-fill" style={{ width: `${fill * 100}%`, height: '100%', borderRadius: 4, background: token('color.background.neutral.bold') }} />
        <div style={{ position: 'absolute', top: -4, bottom: -4, left: `${mark * 100}%`, width: 2, marginLeft: -1, borderRadius: 1, background: color.text }} />
      </div>
      <div style={{ position: 'relative', height: 20, marginTop: space.s050 }}>
        <span style={{ position: 'absolute', right: `${(1 - mark) * 100}%`, marginRight: -1, fontSize: 12, lineHeight: '20px', color: color.subtle, whiteSpace: 'nowrap' }}>
          {PLAN_MARK} needed for a fix plan
        </span>
      </div>
    </div>
  );
}

/** One line of the score card's list of where the points went: the gaps that cost the same. */
export interface GapGroup { cost: number; count: number; lost: number; text: string }

/**
 * The engine's open gaps, grouped by what each one costs, dearest first: "3 gaps worth 5 points
 * each", 15 lost. It only groups the engine's own numbers (ScoreResult.gaps), so the lines add
 * up to the points lost and nothing is scored here.
 */
export function gapBreakdown(gaps: ScoreResult['gaps']): GapGroup[] {
  const byCost = new Map<number, number>();
  for (const g of gaps) byCost.set(g.cost, (byCost.get(g.cost) ?? 0) + 1);
  return [...byCost.entries()]
    .filter(([cost]) => cost > 0)
    .sort((a, b) => b[0] - a[0])
    .map(([cost, count]) => ({
      cost, count, lost: cost * count,
      text: count === 1 ? `1 gap worth ${pointsText(cost)}` : `${count} gaps worth ${pointsText(cost)} each`,
    }));
}

export const UNASSESSED_LINE ='Nothing marked yet. Every requirement counts as Not met until you mark it, so the score starts at −203 and cannot be reported yet.';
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
  const breakdown = gapBreakdown(score.gaps);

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
        <>
          <ScoreMeter score={score.score} />
          <p style={{ margin: `${space.s100} 0 0`, fontSize: 14, lineHeight: '20px', color: color.text }}>
            {gaps === 0 ? 'No open gaps.' : `${gaps === 1 ? '1 open gap costs' : `${gaps} open gaps cost`} ${pointsText(score.lost)}.`}
          </p>
          {breakdown.length > 0 ? (
            // Where the points went. It fills the card down to the last line, so the card reads as one unit.
            <ul aria-label="Where the points went" style={{ listStyle: 'none', margin: `${space.s150} 0 0`, padding: 0 }}>
              {breakdown.map((b) => (
                <li
                  key={b.cost}
                  style={{
                    // margin 0: the Atlaskit reset puts 4 px between list items, and the dividers already space these.
                    display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: space.s150, margin: 0,
                    padding: `${space.s100} 0`, borderTop: `1px solid ${color.border}`, fontSize: 14, lineHeight: '20px',
                  }}
                >
                  <span style={{ minWidth: 0, color: color.subtle }}>{b.text}</span>
                  <span style={{ fontWeight: 600, color: color.text, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{signed(-b.lost)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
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

// Three cards side by side from 900 px up; one column below that. The Board and its loading
// skeleton both use it, so the skeleton has the shape of what replaces it.
export const SCORE_ROW_CSS = `
.co-score-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr) minmax(0, 1.3fr); gap: 16px; align-items: stretch; }
@media (max-width: 899px) { .co-score-row { grid-template-columns: minmax(0, 1fr); } }
`;

// The chip fades in, holds, and is gone by 2 s. With reduced motion it simply shows until the
// Board takes it away at 2 s. The meter follows the score over the same 600 ms the number counts.
const SCORE_CSS = `
@keyframes co-delta { 0% { opacity: 0; transform: translateY(4px); } 10% { opacity: 1; transform: none; } 80% { opacity: 1; } 100% { opacity: 0; } }
.co-delta { animation: co-delta 2s ease-out both; }
.co-meter-fill { transition: width 600ms ease-out; }
@media (prefers-reduced-motion: reduce) { .co-delta { animation: none; } .co-meter-fill { transition: none; } }
`;
