// Check the math (design.md section 1): the rule tests first, then the AI numbers, then a
// gated "Run again". App renders the LimitsLine after this tab.
import { useCallback, useEffect, useState } from 'react';
import Button from '@atlaskit/button/new';
import type { MathView } from '@contracts';
import { invoke, LOAD_FAILED } from '../lib/api';
import { EVAL_LIMIT_TEXT } from '../../../../src/ai/budget';
import { ErrorState, JobProgress, LoadingState } from '@kit/ui';
import { EvalTable } from '../components/EvalTable';
import { RuleTestTable } from '../components/RuleTestTable';
import { color, space } from '../theme';
import type { TabProps } from './types';

const heading = { margin: `0 0 ${space.s150}`, fontSize: 20, lineHeight: '24px', fontWeight: 653 } as const;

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

  if (failed && !view) return <ErrorState title={LOAD_FAILED} onRetry={retry} />;
  if (!view) return <LoadingState layout="table" rows={10} />;

  return (
    <div style={{ display: 'grid', gap: space.s400 }}>
      <section aria-labelledby="co-math-rules">
        <h2 id="co-math-rules" style={heading}>The rules, tested</h2>
        <RuleTestTable report={view.ruleTests} />
      </section>
      <section aria-labelledby="co-math-ai">
        <h2 id="co-math-ai" style={heading}>Does the evidence check catch off-topic evidence?</h2>
        <EvalTable baselines={view.baselines} lastEval={view.lastEval} />
        <div style={{ marginTop: space.s200, display: 'flex', alignItems: 'center', gap: space.s150, flexWrap: 'wrap' }}>
          {jobId ? (
            <div style={{ minWidth: 280 }}>
              <JobProgress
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
