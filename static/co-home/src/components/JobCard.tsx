// The kit's JobProgress inside a wrapper that app.css styles. The kit draws an empty bar and, for
// some jobs, an empty line until the first step is done, which reads as broken. The wrapper turns
// that moment into "Starting…" with moving stripes. `inline` drops the kit's own card, for a job
// that already sits inside a card or a strip.
import { JobProgress } from '@kit/ui';
import type { FinishedJob } from '../lib/api';

export interface JobCardProps {
  jobId: string;
  onDone: (job: FinishedJob) => void;
  inline?: boolean;
}

export function JobCard({ jobId, onDone, inline }: JobCardProps) {
  return (
    <div className={inline ? 'co-job co-job-inline' : 'co-job'}>
      <JobProgress jobId={jobId} onDone={onDone} />
    </div>
  );
}
