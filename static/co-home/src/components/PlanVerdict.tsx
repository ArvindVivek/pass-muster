// The plan card (design.md section 1): "Can these gaps wait on a fix plan?", answered No or Yes
// in large type with an icon, then one line per reason. Each reason carries a gray rule chip
// that opens the rule in plain words, and an "Our rule" chip when the rule is Pass Muster's own.
// A new reason slides in (200 ms) and is highlighted for 2 s, so the eye goes to it.
import { useState } from 'react';
import CheckCircleIcon from '@atlaskit/icon/core/check-circle';
import CrossCircleIcon from '@atlaskit/icon/core/cross-circle';
import WarningIcon from '@atlaskit/icon/core/warning';
import { token } from '@atlaskit/tokens';
import { requirements, type Finding, type FindingCode, type PlanCheck } from '@engine';
import { color, space } from '../theme';
import { Chip, PopupChip } from './RequirementList';
import { cardStyle, cardTitleStyle, minusSigns } from './ScoreHero';

/** Which reasons to point at after a change. `id` changes with every change, so the highlight starts again. */
export interface FreshReasons { codes: FindingCode[]; entered: FindingCode[]; id: number }

/**
 * A reason is fresh when its kind was not there before (it slides in), or when it now names a
 * requirement it did not name before (it is highlighted in place).
 */
export function freshReasons(prev: PlanCheck, next: PlanCheck): { codes: FindingCode[]; entered: FindingCode[] } {
  const before = new Map([...prev.reasons, ...prev.warnings].map((f) => [f.code, f]));
  const codes: FindingCode[] = [];
  const entered: FindingCode[] = [];
  for (const f of [...next.reasons, ...next.warnings]) {
    const old = before.get(f.code);
    if (!old) { codes.push(f.code); entered.push(f.code); }
    else if (f.reqIds.some((id) => !old.reqIds.includes(id))) codes.push(f.code);
  }
  return { codes, entered };
}

/** "32 CFR 170.21(a)(2)(ii)" gives "170.21(a)(2)(ii)"; "Our rule" gives null. */
export function sectionOf(ruleRef: string): string | null {
  return /170\.\d+(?:\([A-Za-z0-9]+\))*/.exec(ruleRef)?.[0] ?? null;
}

function neverOnPlanNames(): string {
  return requirements().filter((r) => r.neverOnPlan).map((r) => `${r.id} ${r.shortName}`).join('; ');
}

/** What each rule says, in plain words (the rule text itself is in 32 CFR part 170). */
function ruleText(code: FindingCode): string {
  switch (code) {
    case 'SCORE_BELOW_88':
      return 'A fix plan is allowed only when the score divided by the number of requirements is 0.8 or more. With 110 requirements, that is a score of 88.';
    case 'GAP_OVER_1_POINT':
      return 'No gap on a fix plan may be worth more than 1 point. The one exception is encryption that is in use but not FIPS-validated (SC.L2-3.13.11), which counts 3 points.';
    case 'NEVER_ON_PLAN':
      return `Six requirements may never be on a fix plan, whatever the score: ${neverOnPlanNames()}.`;
    case 'NO_PLAN_ITEM':
      return 'Every requirement that is not met needs its own fix plan item. A plan item is not a substitute for meeting the requirement.';
    case 'PLAN_ITEM_INCOMPLETE':
      return 'A fix plan item needs an owner and a due date before Pass Muster counts it.';
    case 'DUE_AFTER_DEADLINE':
      return 'Every fix plan item must be closed within 180 days of the Conditional status date. If it is not, the Conditional status expires.';
    case 'DUE_IN_LAST_14_DAYS':
      return 'The closing self-assessment and its posted score must both fall inside the 180 days.';
  }
}

/** Why Pass Muster adds a rule of its own. Shown behind the "Our rule" chip. */
function oursText(code: FindingCode): string {
  if (code === 'DUE_IN_LAST_14_DAYS') {
    return 'This warning is Pass Muster\'s own, not the regulation\'s. A due date in the last 14 days leaves little time to re-assess and post the score. The 14 days are our margin.';
  }
  return 'This check is Pass Muster\'s own, not the regulation\'s. A plan item with no owner or no due date is not yet a plan, so we do not count it.';
}

/** What a fix plan is, in one line, right under the question that first uses the term. */
export const FIX_PLAN_TEXT = 'A fix plan is a dated list of small gaps you commit to close later.';

// Why 240: a reason that lists every open gap by name would push the cards far down the page.
const LONG_TEXT = 240;

function ReasonText({ text: raw }: { text: string }) {
  const [all, setAll] = useState(false);
  // The engine writes "-203"; the page shows a real minus sign, like the score card.
  const text = minusSigns(raw);
  if (text.length <= LONG_TEXT) return <span>{text}</span>;
  const cut = text.slice(0, LONG_TEXT);
  const short = `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1))} …`;
  return (
    <span>
      {all ? text : short}{' '}
      <button
        type="button"
        onClick={() => setAll((v) => !v)}
        style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontSize: 13, color: token('color.link'), cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}
      >
        {all ? 'Show less' : 'Show all'}
      </button>
    </span>
  );
}

function ReasonLine({ finding, kind, fresh }: { finding: Finding; kind: 'reason' | 'warning'; fresh: FreshReasons | null }) {
  const isFresh = fresh?.codes.includes(finding.code) === true;
  const entered = fresh?.entered.includes(finding.code) === true;
  const section = sectionOf(finding.ruleRef);
  return (
    <li className={entered ? 'co-reason co-reason-in' : 'co-reason'} data-code={finding.code} data-fresh={isFresh ? (entered ? 'new' : 'updated') : undefined}>
      {/* The key restarts the highlight when the same reason changes twice in a row. */}
      <div key={isFresh ? fresh?.id : 'still'} className={isFresh ? 'co-reason-body co-reason-flash' : 'co-reason-body'}>
        <span style={{ display: 'inline-flex', paddingTop: 2 }}>
          {kind === 'warning'
            ? <WarningIcon label="Warning" color={token('color.icon.warning')} />
            : <span aria-hidden style={{ width: 6, height: 6, margin: '5px 5px 0', borderRadius: 3, background: token('color.icon.subtle') }} />}
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 14, lineHeight: '20px', color: kind === 'warning' ? color.warning : color.text }}>
            <ReasonText text={finding.text} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: space.s050 }}>
            {section ? (
              <PopupChip tone="neutral" mono label={section} title={`32 CFR ${section}, in plain words`}>
                <p style={{ margin: 0 }}>{ruleText(finding.code)}</p>
              </PopupChip>
            ) : null}
            {finding.ours ? (
              <PopupChip tone="outline" label="Our rule" title="Our rule">
                {section ? null : <p style={{ margin: `0 0 ${space.s100}` }}>{ruleText(finding.code)}</p>}
                <p style={{ margin: 0 }}>{oursText(finding.code)}</p>
              </PopupChip>
            ) : null}
            {isFresh ? <Chip tone="new">{entered ? 'New' : 'Updated'}</Chip> : null}
          </div>
        </div>
      </div>
    </li>
  );
}

export interface PlanVerdictProps {
  plan: PlanCheck;
  /** Open gaps right now, so a Yes can say what it rests on. */
  gapCount: number;
  fresh: FreshReasons | null;
}

export function PlanVerdict({ plan, gapCount, fresh }: PlanVerdictProps) {
  const yes = plan.allowed;
  const tone = yes ? color.success : color.danger;
  const Icon = yes ? CheckCircleIcon : CrossCircleIcon;
  const n = plan.reasons.length;

  return (
    <section aria-labelledby="co-plan-title" style={cardStyle}>
      <style>{PLAN_CSS}</style>
      <h2 id="co-plan-title" style={cardTitleStyle}>Can these gaps wait on a fix plan?</h2>
      <p style={{ margin: 0, fontSize: 13, lineHeight: '20px', color: color.subtle }}>{FIX_PLAN_TEXT}</p>
      <p
        data-testid="plan-answer"
        style={{ display: 'flex', alignItems: 'center', gap: space.s150, margin: `${space.s100} 0 0`, color: tone }}
      >
        {/* Atlaskit icons are 16 px; the answer needs one that matches 40 px type. */}
        <span aria-hidden style={{ display: 'inline-flex', width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ display: 'inline-flex', transform: 'scale(2.25)' }}>
            <Icon label="" color={token(yes ? 'color.icon.success' : 'color.icon.danger')} />
          </span>
        </span>
        <span style={{ fontSize: 40, lineHeight: '48px', fontWeight: 700, letterSpacing: '-0.01em' }}>{yes ? 'Yes' : 'No'}</span>
      </p>

      {yes ? (
        <p style={{ margin: `${space.s100} 0 0`, fontSize: 14, lineHeight: '20px', color: color.text }}>
          {gapCount === 0
            ? 'There are no open gaps, so nothing has to wait.'
            : 'The score is 88 or above, every open gap is one the rules let wait, and each has a fix plan item with an owner and a due date.'}
        </p>
      ) : (
        <p style={{ margin: `${space.s100} 0 0`, fontSize: 14, lineHeight: '20px', color: color.subtle }}>
          {n === 1 ? '1 reason:' : `${n} reasons:`}
        </p>
      )}

      {n > 0 ? (
        <ul aria-label="Reasons" style={{ listStyle: 'none', margin: `${space.s100} 0 0`, padding: 0, display: 'grid', gap: space.s050 }}>
          {plan.reasons.map((f) => <ReasonLine key={f.code} finding={f} kind="reason" fresh={fresh} />)}
        </ul>
      ) : null}
      {plan.warnings.length > 0 ? (
        <ul aria-label="Warnings" style={{ listStyle: 'none', margin: `${space.s150} 0 0`, padding: 0, display: 'grid', gap: space.s050 }}>
          {plan.warnings.map((f) => <ReasonLine key={f.code} finding={f} kind="warning" fresh={fresh} />)}
        </ul>
      ) : null}
    </section>
  );
}

// The slide opens the line's height over 200 ms; the highlight fades over 2 s. With reduced
// motion there is no slide and no fade: the highlight shows, then the Board removes it at 2 s.
const PLAN_CSS = `
.co-reason { display: grid; grid-template-rows: 1fr; }
.co-reason-body {
  display: grid; grid-template-columns: 16px minmax(0, 1fr); column-gap: 8px; align-items: start;
  min-height: 0; overflow: hidden; padding: 6px 8px; margin: 0 -8px; border-radius: 6px;
}
@keyframes co-reason-in { from { grid-template-rows: 0fr; opacity: 0; transform: translateY(-6px); } to { grid-template-rows: 1fr; opacity: 1; transform: none; } }
@keyframes co-reason-flash {
  0%, 60% { background: ${token('color.background.accent.yellow.subtlest')}; box-shadow: inset 3px 0 0 ${token('color.border.warning')}; }
  100% { background: transparent; box-shadow: inset 3px 0 0 transparent; }
}
.co-reason-in { animation: co-reason-in 200ms ease-out both; }
.co-reason-flash { animation: co-reason-flash 2s ease-out both; }
@media (prefers-reduced-motion: reduce) {
  .co-reason-in { animation: none; }
  .co-reason-flash { animation: none; background: ${token('color.background.accent.yellow.subtlest')}; box-shadow: inset 3px 0 0 ${token('color.border.warning')}; }
}
`;
