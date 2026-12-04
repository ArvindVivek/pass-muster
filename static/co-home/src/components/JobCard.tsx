// The kit's JobProgress inside a wrapper that app.css styles. Once a job runs, the kit draws an
// empty bar until the first step is done, which reads as stuck; the wrapper gives that bar moving
// stripes. Every app job reports a line as its first step starts, so the message is never blank
// (src/seed/seedJob.ts, src/jobs/evidenceJob.ts, src/eval/evalJob.ts). `inline` drops the kit's own card, for a job
// that already sits inside a card or a strip. `firstStep` names the job's first step: the kit
// (v0.3.3) shows it while the job waits to start, in place of "Waiting to start…".
import { JobProgress } from '@kit/ui';
import type { FinishedJob } from '../lib/api';

export interface JobCardProps {
  jobId: string;
  onDone: (job: FinishedJob) => void;
  inline?: boolean;
  firstStep?: string;
}

export function JobCard({ jobId, onDone, inline, firstStep }: JobCardProps) {
  return (
    <div className={inline ? 'co-job co-job-inline' : 'co-job'}>
      <JobProgress jobId={jobId} onDone={onDone} waitingLabel={firstStep ? `${firstStep}…` : undefined} />
    </div>
  );
}
