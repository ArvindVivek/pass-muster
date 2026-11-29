// The next-steps card (design.md section 1): how many points are still needed for 88, how many
// named gaps must close whatever the score, and the work items to close first.
import type { ReqRow } from '@contracts';
import type { PathResult } from '@engine';
import { color, space } from '../theme';
import { Chip, JiraKeyLink, MONO, pointsText } from './RequirementList';
import { cardStyle, cardTitleStyle } from './ScoreHero';

// Why 5: the card sits beside the score; five lines fit without making the row taller than the reasons.
export const MAX_SHOWN = 5;

/** The card's one sentence. Every case reads as plain words, with no bare zeros. */
export function pathSentence(path: PathResult): string {
  const need = path.pointsNeeded;
  const must = path.mustClose.length;
  const hasList = path.suggested.length > 0;
  const points = need === 1 ? '1 more point' : `${need} more points`;
  const named = must === 1 ? '1 named gap must close' : `${must} named gaps must close`;
  if (need > 0 && must > 0) return `You need ${points}, and ${named} before a plan is allowed. Close these first:`;
  if (need > 0) return `You need ${points}. No named gap blocks a plan.${hasList ? ' Close these first:' : ''}`;
  if (must > 0) return `You are at or above 88 of 110. ${must === 1 ? '1 named gap must still close' : `${must} named gaps must still close`} before a plan is allowed. Close these first:`;
  if (hasList) return 'You are at or above 88 of 110, and no named gap blocks a plan. Still open:';
  return 'You are at or above 88 of 110, and there are no open gaps.';
}

export interface ShortestPathProps {
  path: PathResult;
  /** For the plain names. */
  rows: ReqRow[];
  /** All open gaps, to say how many more are in the list below. */
  gapCount: number;
}

export function ShortestPath({ path, rows, gapCount }: ShortestPathProps) {
  const names = new Map(rows.map((r) => [r.id, r.plainName]));
  const shown = path.suggested.slice(0, MAX_SHOWN);
  const more = gapCount - shown.length;

  return (
    <section aria-labelledby="co-path-title" style={cardStyle}>
      <h2 id="co-path-title" style={cardTitleStyle}>Shortest path</h2>
      <p style={{ margin: `${space.s100} 0 0`, fontSize: 14, lineHeight: '20px', color: color.text }}>{pathSentence(path)}</p>
      {shown.length > 0 ? (
        <ol style={{ listStyle: 'none', margin: `${space.s150} 0 0`, padding: 0 }}>
          {shown.map((s, i) => (
            <li
              key={s.reqId}
              style={{
                display: 'grid', gridTemplateColumns: 'minmax(84px, auto) minmax(0, 1fr) auto', columnGap: space.s150, alignItems: 'baseline',
                padding: `${space.s100} 0`, fontSize: 14, lineHeight: '20px',
                ...(i > 0 ? { borderTop: `1px solid ${color.border}` } : {}),
              }}
            >
              {s.jiraKey
                ? <JiraKeyLink jiraKey={s.jiraKey} />
                : <span style={{ fontFamily: MONO, fontSize: 13, color: color.subtle, whiteSpace: 'nowrap' }}>{s.reqId}</span>}
              <span style={{ minWidth: 0 }}>
                <span>{names.get(s.reqId) ?? s.reqId}</span>
                {path.mustClose.includes(s.reqId) ? <span style={{ marginLeft: space.s100 }}><Chip tone="outline">Must close</Chip></span> : null}
              </span>
              <span style={{ color: color.subtle, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{pointsText(s.points)}</span>
            </li>
          ))}
        </ol>
      ) : null}
      {more > 0 ? (
        <p style={{ margin: 0, marginTop: 'auto', paddingTop: space.s150, fontSize: 13, lineHeight: '20px', color: color.subtle }}>
          {more === 1 ? '1 more open gap is' : `${more} more open gaps are`} in the list below.
        </p>
      ) : null}
    </section>
  );
}
