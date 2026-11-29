// Check the math (design.md section 1): the rule tests first, then the AI numbers, then a
// gated "Run again". App renders the LimitsLine after this tab.
import { useCallback, useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import type { MathView } from '@contracts';
import { invoke, LOAD_FAILED } from '../lib/api';
import { EVAL_LIMIT_TEXT } from '../../../../src/ai/budget';
import { ErrorState } from '@kit/ui';
import { EvalTable } from '../components/EvalTable';
import { JobCard } from '../components/JobCard';
import { RuleTestTable } from '../components/RuleTestTable';
import { MathSkeleton } from '../components/Skeletons';
import { color, space } from '../theme';
import type { TabProps } from './types';

const heading = { margin: 0, fontSize: 20, lineHeight: '24px', fontWeight: 653 } as const;
const intro = { margin: `${space.s050} 0 ${space.s200}`, maxWidth: 720, fontSize: 14, lineHeight: '20px', color: color.subtle } as const;

/** One line under each heading: what the section proves, in plain words. */
export const RULES_INTRO = 'The score and the fix-plan answer come from fixed rules, not from AI. These tests run every time the app is built. "Section" is the part of the federal rule (32 CFR part 170) each test comes from.';
export const AI_INTRO = 'The AI check reads a piece of evidence and says whether it is about the requirement it is attached to. Here it is measured on 40 written test pairs, beside two simple methods.';

export function MathTab(_props: TabProps) {
  const [view, setView] = useState<MathView | null>(null);
  const [failed, setFailed] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await invoke('getMath', {});
    if (res.ok) {
      setView(res.data);
      setFailed(false);
    } else {
      console.error('[MathTab] getMath failed', res.error);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async () => {
    setRunError(null);
    const res = await invoke('startEval', {});
    if (res.ok) {
      setJobId(res.data.jobId);
    } else {
      console.error('[MathTab] startEval failed', res.error);
      setRunError('Pass Muster could not start the check. Try again later.');
      await load();
    }
  };

  const retry = () => {
    setFailed(false);
    void load();
  };

  // The headings and intros need no data, so the loading state shows the real ones.
  const rulesHead = (
    <>
      <h2 id="co-math-rules" style={heading}>The rules, tested</h2>
      <p style={intro}>{RULES_INTRO}</p>
    </>
  );
  const aiHead = (
    <>
      <h2 id="co-math-ai" style={heading}>Does the evidence check catch off-topic evidence?</h2>
      <p style={intro}>{AI_INTRO}</p>
    </>
  );

  if (failed && !view) return <ErrorState title={LOAD_FAILED} onRetry={retry} />;
  if (!view) return <MathSkeleton rulesHead={rulesHead} aiHead={aiHead} />;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: space.s400 }}>
      <style>{MATH_CSS}</style>
      <section aria-labelledby="co-math-rules">
        {rulesHead}
        <RuleTestTable report={view.ruleTests} />
      </section>
      <section aria-labelledby="co-math-ai">
        {aiHead}
        <EvalTable baselines={view.baselines} lastEval={view.lastEval} />
        <div style={{ marginTop: space.s200, display: 'flex', alignItems: 'center', gap: space.s150, flexWrap: 'wrap' }}>
          {jobId ? (
            <div style={{ width: 440, maxWidth: '100%' }}>
              <JobCard
                jobId={jobId}
                onDone={(job) => {
                  setJobId(null);
                  if (job.status === 'failed') setRunError('The check did not finish. Try again later.');
                  void load();
                }}
              />
            </div>
          ) : (
            <>
              <Button appearance="primary" isDisabled={!view.canRerun} onClick={() => void run()}>Run again</Button>
              {!view.canRerun ? <span style={{ color: color.subtle, fontSize: 14 }}>{EVAL_LIMIT_TEXT}</span> : null}
            </>
          )}
          {runError ? <span role="alert" style={{ color: color.danger, fontSize: 14 }}>{runError}</span> : null}
        </div>
      </section>
    </div>
  );
}

// Under 700 px (a phone) a three-column table leaves the name a sliver. Each rule test becomes
// two lines: the name, then its section and result. Nothing is hidden.
const MATH_CSS = `
.co-math-table tbody tr:last-child td, .co-eval-table tbody tr:last-child > * { border-bottom: 0 !important; }
@media (max-width: 699px) {
  .co-math-table, .co-math-table tbody { display: block; }
  .co-math-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  .co-math-table tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 12px; border-bottom: 1px solid ${color.border}; }
  .co-math-table tr:last-child { border-bottom: 0; }
  .co-math-table td { display: block; padding: 0 !important; border: 0 !important; }
  .co-math-table td:first-child { grid-column: 1 / -1; }
}
`;
