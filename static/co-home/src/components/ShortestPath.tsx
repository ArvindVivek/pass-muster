// The next-steps card (design.md section 1): how many points are still needed for 88, how many
// named gaps must close whatever the score, and the work items to close first.
import type { ReqRow } from '@contracts';
import type { PathResult } from '@engine';
import { color, space } from '../theme';
import { Chip, JiraKeyLink, MONO, pointsText } from './RequirementList';
import { cardStyle, cardTitleStyle } from './ScoreHero';

// Why 5: the card sits beside the score; five lines fit without making the row taller than the reasons.
export const MAX_SHOWN = 5;
/** The card answers "what now?", so its title says that. "Shortest path" stays the engine's name for the math. */
export const PATH_TITLE = 'What to do next';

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
      <h2 id="co-path-title" style={cardTitleStyle}>{PATH_TITLE}</h2>
      <p style={{ margin: `${space.s100} 0 0`, fontSize: 14, lineHeight: '20px', color: color.text }}>{pathSentence(path)}</p>
      {shown.length > 0 ? (
        // One grid for the whole list, so the "Must close" labels and the points line up in columns.
        <ol style={{ listStyle: 'none', margin: `${space.s150} 0 0`, padding: 0, display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto auto', columnGap: space.s150 }}>
          {shown.map((s, i) => (
            <li
              key={s.reqId}
              style={{
                display: 'grid', gridTemplateColumns: 'subgrid', gridColumn: '1 / -1', alignItems: 'baseline',
                padding: `${space.s100} 0`, fontSize: 14, lineHeight: '20px',
                ...(i > 0 ? { borderTop: `1px solid ${color.border}` } : {}),
              }}
            >
              {s.jiraKey ? (
                <>
                  <JiraKeyLink jiraKey={s.jiraKey} />
                  <span style={{ minWidth: 0 }}>{names.get(s.reqId) ?? s.reqId}</span>
                </>
              ) : (
                // No Jira work item yet. A requirement ID is wider than a work item key and left the
                // name a sliver, so the name takes both columns and the ID sits under it.
                <span data-testid="co-path-unlinked" style={{ gridColumn: '1 / 3', minWidth: 0 }}>
                  {names.get(s.reqId) ?? s.reqId}
                  <span style={{ display: 'block', fontFamily: MONO, fontSize: 12, lineHeight: '16px', color: color.subtle }}>{s.reqId}</span>
                </span>
              )}
              <span>{path.mustClose.includes(s.reqId) ? <Chip tone="outline">Must close</Chip> : null}</span>
              <span style={{ color: color.subtle, whiteSpace: 'nowrap', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{pointsText(s.points)}</span>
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
