// The loading state of each tab, in the shape of what replaces it, so nothing jumps when the data
// lands (design.md, States). The kit's LoadingState repeats one shape (list, table, cards or
// detail); a tab here is several shapes at once (three cards, a strip, a list), so each tab has
// its own. Every one carries the role and label of the kit's, which the tests and the screens
// script wait on. Text that needs no data (the glossary line, the Check the math headings) is the
// real text, so it wraps the same way at every width.
// The sizes in SKELETON_CSS copy the real parts as measured with the sample company at 1280 px
// and 390 px wide: change them together with the parts they stand for.
import type { CSSProperties, ReactNode } from 'react';
import Skeleton from '@atlaskit/skeleton';
import { token } from '@atlaskit/tokens';
import { color, space } from '../theme';
import { Glossary } from './Glossary';
import { cardStyle, SCORE_ROW_CSS } from './ScoreHero';

function shimmering(): boolean {
  return !(typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

const RADIUS = { small: token('radius.small'), medium: token('radius.medium'), full: token('radius.full') } as const;

function Bar({ w, h = 14, r = 'small' }: { w: number | string; h?: number; r?: keyof typeof RADIUS }) {
  return <Skeleton width={w} height={h} borderRadius={RADIUS[r]} isShimmering={shimmering()} />;
}

/** A line of text: the bar sits in a box as tall as the line it stands for. */
function Line({ w, line = 20, h = 12 }: { w: number | string; line?: number; h?: number }) {
  return <div style={{ height: line, display: 'flex', alignItems: 'center' }}><Bar w={w} h={h} /></div>;
}

function Shell({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div role="status" aria-busy="true" aria-label="Loading" className="co-skel" style={style}>{children}</div>;
}

const box: CSSProperties = { border: `1px solid ${color.border}`, borderRadius: token('radius.large'), background: color.surfaceRaised, overflow: 'hidden', boxSizing: 'border-box' };
const divider = `1px solid ${color.border}`;
const stack: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: space.s200 };
const grow: CSSProperties = { flex: 1, minWidth: 0 };

/** Board: three cards, the weak evidence strip, the glossary line, the filters and ten rows. */
export function BoardSkeleton() {
  return (
    <div style={stack}>
      <style>{SCORE_ROW_CSS + SKELETON_CSS}</style>
      <Shell style={stack}>
        <div className="co-score-row">
          <div className="co-skel-card" style={cardStyle}>
            <Line w={104} />
            <div style={{ height: 72, marginTop: space.s050, display: 'flex', alignItems: 'center' }}><Bar w={150} h={52} r="medium" /></div>
            <div style={{ marginTop: space.s150 }}><Bar w="100%" h={8} /></div>
            <div style={{ marginTop: space.s050 }}><Line w="55%" /></div>
            <div style={{ marginTop: space.s100 }}><Line w="70%" /></div>
            {/* Where the points went: three lines of 36 px, each under a divider. */}
            <div style={{ marginTop: space.s150 }}>
              {['64%', '52%', '60%'].map((w) => (
                <div key={w} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: space.s150, height: 36, borderTop: divider }}>
                  <div style={grow}><Bar w={w} h={12} /></div>
                  <Bar w={24} h={12} />
                </div>
              ))}
            </div>
            <div style={{ marginTop: 'auto', paddingTop: space.s200 }}>
              <div style={{ borderTop: divider, paddingTop: space.s150 }}><Line w="60%" /></div>
            </div>
          </div>
          <div className="co-skel-card" style={cardStyle}>
            <Line w={230} />
            <Line w="88%" />
            <div style={{ height: 48, marginTop: space.s100, display: 'flex', alignItems: 'center' }}><Bar w={112} h={38} r="medium" /></div>
            <div style={{ marginTop: space.s100 }}><Line w={80} /></div>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ marginTop: space.s150, display: 'grid', gap: 2 }}>
                <Line w={i === 1 ? '92%' : '78%'} />
                <Bar w={124} h={20} />
              </div>
            ))}
          </div>
          <div className="co-skel-card" style={cardStyle}>
            <Line w={124} />
            <div style={{ marginTop: space.s100 }}><Line w="94%" /><Line w="62%" /></div>
            <div style={{ marginTop: space.s150 }}>
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: space.s150, height: 36, ...(i > 0 ? { borderTop: divider } : {}) }}>
                  <Bar w={72} h={12} />
                  <div style={grow}><Bar w={i % 2 ? '70%' : '52%'} h={12} /></div>
                  <Bar w={52} h={12} />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="co-skel-strip" style={{ padding: `${space.s150} ${space.s200}`, border: divider, borderRadius: token('radius.large'), background: color.sunken }}>
          <Bar w={240} h={12} />
          <Bar w={132} h={32} />
        </div>
      </Shell>

      {/* The glossary line needs no data, so it is the real one. The rest of the list is a picture of it. */}
      <div style={{ marginTop: space.s100 }}>
        <Glossary />
        <div aria-hidden="true" className="co-skel">
          <div className="co-skel-filters" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.s150, marginBottom: space.s150 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: space.s100 }}>
              {[84, 92, 168, 152].map((w) => <Bar key={w} w={w} h={32} r="full" />)}
            </div>
            <Bar w={140} h={32} />
          </div>
          <div style={{ ...box, background: color.surface }}>
            <div className="co-skel-listhead" style={{ display: 'flex', alignItems: 'center', gap: space.s100, padding: `0 ${space.s150}`, background: color.sunken }}>
              <Bar w={16} h={16} />
              <div style={grow}><Bar w={260} h={12} /></div>
              <Bar w={96} h={12} />
            </div>
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} data-testid="co-skeleton-row" className="co-skel-row" style={{ borderTop: divider }}>
                <Bar w={96} h={12} />
                <Bar w={['62%', '78%', '48%', '56%'][i % 4] ?? '60%'} h={12} />
                <span className="co-skel-wide"><Bar w="40%" h={12} /></span>
                <span className="co-skel-wide"><Bar w="100%" h={32} /></span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Plan: the title row with its three buttons, the date strip, and a table of ten rows. */
export function PlanSkeleton() {
  return (
    <Shell style={stack}>
      <style>{SKELETON_CSS}</style>
      <div className="co-skel-planhead" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px 24px' }}>
        <div style={{ minWidth: 0, flex: '1 1 280px' }}>
          <div style={{ height: 24, display: 'flex', alignItems: 'center' }}><Bar w={88} h={18} /></div>
          <div style={{ marginTop: space.s050 }}>
            <Line w="min(100%, 520px)" />
            <div className="co-skel-under560"><Line w="60%" /></div>
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: space.s100 }}>
          <Bar w={120} h={32} /><Bar w={78} h={32} /><Bar w={156} h={32} />
        </div>
      </div>
      <div className="co-skel-date" style={{ padding: space.s200, border: divider, borderRadius: token('radius.large'), background: color.sunken }}>
        <div>
          <Line w={160} />
          <div style={{ marginTop: space.s050 }}><Bar w="100%" h={40} /></div>
          <div style={{ marginTop: space.s050 }}><Line w="90%" line={16} h={10} /></div>
        </div>
        <div style={{ maxWidth: 560 }}>
          <Line w="72%" />
          <div style={{ height: 32, display: 'flex', alignItems: 'center' }}><Bar w={132} h={22} /></div>
          <Line w="96%" />
        </div>
      </div>
      <div className="co-skel-planbox" style={box}>
        <div className="co-skel-from700" style={{ display: 'flex', gap: space.s300, alignItems: 'center', height: 31, padding: `0 ${space.s150}`, borderBottom: `2px solid ${color.border}` }}>
          {[0, 1, 2, 3].map((c) => <div key={c} style={grow}><Bar w="45%" h={10} /></div>)}
        </div>
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} data-testid="co-skeleton-row" className="co-skel-plan-row" style={i > 0 ? { borderTop: divider } : undefined}>
            <div style={{ ...grow, display: 'grid', gap: 6 }}><Bar w="80%" h={12} /><Bar w="45%" h={10} /></div>
            <div className="co-skel-from700" style={grow}><Bar w={i % 2 ? '85%' : '70%'} h={12} /></div>
            <div className="co-skel-from700" style={grow}><Bar w="60%" h={12} /></div>
            <div className="co-skel-from700" style={grow}><Bar w="50%" h={12} /></div>
            {/* On a phone a plan item is a card of labeled lines. */}
            <div className="co-skel-under700" style={{ marginTop: space.s100 }}>
              {[0, 1, 2, 3, 4, 5].map((l) => (
                <div key={l} style={{ display: 'flex', alignItems: 'center', gap: space.s150, height: 20, marginTop: 6 }}>
                  <div style={{ flex: '0 0 104px' }}><Bar w={64} h={10} /></div>
                  <div style={grow}><Bar w={l % 2 ? '70%' : '50%'} h={12} /></div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function TableSkeleton({ rows, className, twoLines = false }: { rows: number; className: string; twoLines?: boolean }) {
  return (
    <div className={className} style={{ ...box, display: 'flex', flexDirection: 'column' }}>
      <div className="co-skel-thead" style={{ display: 'flex', flex: 'none', gap: space.s300, alignItems: 'center', height: 31, padding: `0 ${space.s150}`, borderBottom: `2px solid ${color.border}` }}>
        <div style={{ flex: 3 }}><Bar w={96} h={10} /></div>
        <div style={{ flex: 1 }}><Bar w={56} h={10} /></div>
        <div style={{ flex: 1 }}><Bar w={48} h={10} /></div>
      </div>
      {/* The rows share the height the CSS gives the table, so the box is as tall as the real one. */}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} data-testid="co-skeleton-row" style={{ display: 'flex', flex: '1 0 auto', gap: space.s300, alignItems: 'center', minHeight: 36, padding: `0 ${space.s150}`, ...(i > 0 ? { borderTop: divider } : {}) }}>
          <div style={{ flex: 3, minWidth: 0, display: 'grid', gap: 6 }}>
            <Bar w={['72%', '58%', '84%', '64%'][i % 4] ?? '70%'} h={12} />
            {twoLines ? <Bar w="50%" h={10} /> : null}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}><Bar w="70%" h={12} /></div>
          <div style={{ flex: 1, minWidth: 0 }}><Bar w="60%" h={12} /></div>
        </div>
      ))}
    </div>
  );
}

/**
 * Check the math: each section's real heading and intro (they need no data), then a picture of
 * the rule test table and of the three-method table with its notes and button.
 */
export function MathSkeleton({ rulesHead, aiHead }: { rulesHead: ReactNode; aiHead: ReactNode }) {
  return (
    <div style={{ ...stack, gap: space.s400 }}>
      <style>{SKELETON_CSS}</style>
      <section aria-labelledby="co-math-rules">
        {rulesHead}
        <Shell>
          <div className="co-skel-status" style={{ marginBottom: space.s150 }}>
            <Line w="min(100%, 440px)" line={24} h={14} />
            <div className="co-skel-under560"><Line w="45%" line={24} h={14} /></div>
          </div>
          <TableSkeleton className="co-skel-table" rows={12} />
          <div style={{ marginTop: space.s100 }}><Bar w={104} h={32} /></div>
        </Shell>
      </section>
      <section aria-labelledby="co-math-ai">
        {aiHead}
        <div aria-hidden="true" className="co-skel">
          <TableSkeleton className="co-skel-table2" rows={3} twoLines />
          <div className="co-skel-notes" style={{ marginTop: space.s150 }}>
            <Line w="min(100%, 640px)" /><Line w="min(92%, 560px)" /><Line w="min(60%, 300px)" /><Line w="min(100%, 620px)" />
          </div>
          <div style={{ marginTop: space.s200 }}><Bar w={96} h={32} /></div>
        </div>
      </section>
    </div>
  );
}

/** Setup: two columns of cards from 1000 px up, one column below. */
export function SetupSkeleton() {
  const card = (n: 1 | 2 | 3 | 4, lines: number) => (
    <div className={`co-skel-setup-${n}`} style={{ ...box, padding: space.s300, display: 'grid', gap: space.s150, alignContent: 'start' }}>
      <Bar w={140} h={16} />
      {Array.from({ length: lines }, (_, i) => <Line key={i} w={['92%', '78%', '85%', '64%'][i % 4] ?? '80%'} />)}
    </div>
  );
  return (
    <Shell>
      <style>{SETUP_GRID_CSS + SKELETON_CSS}</style>
      <div className="co-setup">
        <div className="co-setup-col">{card(1, 6)}{card(2, 3)}</div>
        <div className="co-setup-col">{card(3, 8)}{card(4, 4)}</div>
      </div>
    </Shell>
  );
}

/** Shared by the Setup tab and its skeleton. */
export const SETUP_GRID_CSS = `
.co-setup { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; }
.co-setup-col { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; min-width: 0; }
@media (max-width: 999px) { .co-setup { grid-template-columns: minmax(0, 1fr); max-width: 820px; } }
`;

// Every height here is the height of the real part with the sample company, at 1280 px (first)
// and at 390 px (the phone blocks). A part that differs from these by a line or two moves what is
// below it by that much and no more.
// Board: the three cards are 422 px in a row and stack on a phone; the list row copies .co-row
// (RequirementList): four columns from 900 px, two lines below, four lines on a phone.
// Plan: the date strip, a table row of two lines (62 px), and a phone card of labeled lines.
// Check the math: twelve rule tests, three methods of two lines each, the notes under them.
// Setup: the four cards.
const SKELETON_CSS = `
.co-skel div { max-width: 100%; }
.co-skel-under560, .co-skel-under700 { display: none; }
@media (max-width: 559px) { .co-skel-under560 { display: block; } }
@media (max-width: 699px) { .co-skel-under700 { display: block; } .co-skel-from700 { display: none !important; } }

@media (min-width: 900px) { .co-skel-card { min-height: 402px; } }
.co-skel-strip {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;
  min-height: 58px; box-sizing: border-box;
}
.co-skel-listhead { min-height: 40px; }
.co-skel-row {
  display: grid; grid-template-columns: 128px minmax(0, 1.15fr) minmax(0, 1.45fr) 248px; column-gap: 16px; align-items: center;
  min-height: 44px; box-sizing: border-box; padding: 6px 12px 6px 36px;
}
@media (max-width: 899px) {
  .co-skel-row { grid-template-columns: 96px minmax(0, 1fr); padding: 10px 12px; }
  .co-skel-wide { display: none; }
}
@media (max-width: 559px) {
  .co-skel-card:nth-child(2) { min-height: 482px; }
  .co-skel-card:nth-child(3) { min-height: 479px; }
  .co-skel-strip { min-height: 86px; }
  .co-skel-listhead { min-height: 56px; }
  .co-skel-row { grid-template-columns: minmax(0, 1fr); row-gap: 10px; align-content: center; min-height: 133px; }
  .co-skel-row .co-skel-wide { display: block; }
}

.co-skel-date {
  display: grid; grid-template-columns: minmax(0, 320px) minmax(0, 1fr); gap: 12px 32px; align-items: start;
  min-height: 134px; box-sizing: border-box;
}
.co-skel-plan-row { display: flex; gap: 24px; align-items: center; height: 61px; padding: 0 12px; }
@media (max-width: 699px) {
  .co-skel-date { grid-template-columns: minmax(0, 1fr); min-height: 226px; }
  .co-skel-plan-row { display: block; height: auto; min-height: 235px; box-sizing: border-box; padding: 12px 16px; }
}

.co-skel-table { min-height: 493px; }
.co-skel-table2 { min-height: 196px; }
.co-skel-notes { min-height: 92px; }
@media (max-width: 699px) {
  .co-skel-table { min-height: 951px; }
  .co-skel-table .co-skel-thead { display: none !important; }
  .co-skel-table2 { min-height: 300px; }
  .co-skel-notes { min-height: 152px; }
}

.co-skel-setup-1 { min-height: 351px; }
.co-skel-setup-2 { min-height: 166px; }
.co-skel-setup-3 { min-height: 366px; }
.co-skel-setup-4 { min-height: 276px; }
@media (max-width: 559px) {
  .co-skel-setup-1 { min-height: 391px; }
  .co-skel-setup-2 { min-height: 254px; }
  .co-skel-setup-3 { min-height: 506px; }
  .co-skel-setup-4 { min-height: 388px; }
}
`;
