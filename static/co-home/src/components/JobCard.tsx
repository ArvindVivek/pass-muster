// The kit's JobProgress inside a wrapper that app.css styles. The kit draws an empty bar and, for
// some jobs, an empty line until the first step is done, which reads as broken. The wrapper turns
// that moment into "Starting…" with moving stripes. `inline` drops the kit's own card, for a job
// that already sits inside a card or a strip. `firstStep` names the job's first step, shown in
// place of "Starting…" (the kit does not report the running step's name, only finished ones).
import type { CSSProperties } from 'react';
import { JobProgress } from '@kit/ui';
import type { FinishedJob } from '../lib/api';

export interface JobCardProps {
  jobId: string;
  onDone: (job: FinishedJob) => void;
  inline?: boolean;
  firstStep?: string;
}

export function JobCard({ jobId, onDone, inline, firstStep }: JobCardProps) {
  // app.css reads this as the empty line's text; JSON.stringify makes it a quoted CSS string.
  const style = firstStep ? ({ '--co-first-step': JSON.stringify(`${firstStep}…`) } as CSSProperties) : undefined;
  return (
    <div className={inline ? 'co-job co-job-inline' : 'co-job'} style={style} data-first-step={firstStep}>
      <JobProgress jobId={jobId} onDone={onDone} />
    </div>
  );
}
