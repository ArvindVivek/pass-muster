// The three-row table that answers "does the evidence check catch off-topic evidence?", with the
// proof details under it (hashes, model, run date, how the test pairs were made).
import type { BaselineRow, MathView } from '@contracts';
import { formatDate } from '@engine/dates';
import { color, radius, space } from '../theme';
import { td, th } from './RuleTestTable';

// Fixed row order and labels (design.md, Check the math tab).
const ROWS: { name: BaselineRow['name']; label: string }[] = [
  { name: 'link_exists', label: 'A link exists, so it counts' },
  { name: 'keyword', label: 'Keyword match' },
  { name: 'pass_muster', label: 'Pass Muster' },
];

const MODEL = 'Claude Haiku 5.5';
const short = (hash: string) => hash.slice(0, 12);

export function EvalTable({ baselines, lastEval }: Pick<MathView, 'baselines' | 'lastEval'>) {
  const byName = new Map(baselines.map((b) => [b.name, b]));
  const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' } as const;
  return (
    <div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th scope="col" style={th}>Method</th>
            <th scope="col" style={th}>Off topic called On topic</th>
            <th scope="col" style={th}>Accuracy</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ name, label }) => {
            const row = byName.get(name);
            const ours = name === 'pass_muster';
            const cell = { ...td, fontWeight: ours ? 700 : 400, background: ours ? color.sunken : undefined };
            return (
              <tr key={name}>
                <th scope="row" style={{ ...cell, textAlign: 'left' }}>{label}</th>
                <td style={cell}>{row ? `${row.offTopicCalledOnTopic} of ${row.n} pairs` : 'Not available'}</td>
                <td style={cell}>{row ? `${Math.round(row.accuracy * 100)}%` : 'Not available'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div style={{ marginTop: space.s100, color: color.subtlest, fontSize: 12, display: 'grid', gap: 2 }}>
        {lastEval ? (
          <span>
            Label hash <code title={lastEval.labelsHash} style={mono}>{short(lastEval.labelsHash)}</code>
            {' · '}Prompt hash <code title={lastEval.promptHash} style={mono}>{short(lastEval.promptHash)}</code>
            {' · '}Model {MODEL}
            {' · '}Run {formatDate(lastEval.ranAt.slice(0, 10))}
          </span>
        ) : (
          <span style={{ background: color.sunken, borderRadius: radius, padding: `2px ${space.s050}`, justifySelf: 'start' }}>
            Not run yet on this site.
          </span>
        )}
        <span>40 written test pairs, labeled before the prompt was tuned. Real evidence is screenshots, exports and settings.</span>
      </div>
    </div>
  );
}
