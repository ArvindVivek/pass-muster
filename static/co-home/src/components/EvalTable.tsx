// The three-row table that answers "does the evidence check catch off-topic evidence?", with the
// proof details under it (fingerprints, model, run date, how the test pairs were made).
import type { BaselineRow, MathView } from '@contracts';
import { formatDate } from '@engine/dates';
import { color, space } from '../theme';
import { tableBox, td, th } from './RuleTestTable';

// Fixed row order and labels (design.md, Check the math tab). `how` says what the method does.
const ROWS: { name: BaselineRow['name']; label: string; how: string }[] = [
  { name: 'link_exists', label: 'A link exists, so it counts', how: 'Any attached link is taken as good evidence.' },
  { name: 'keyword', label: 'Keyword match', how: 'Evidence counts when it shares enough words with the requirement.' },
  { name: 'pass_muster', label: 'Pass Muster', how: 'The AI check in this app.' },
];

const MODEL = 'Claude Haiku 5.5';
const short = (hash: string) => hash.slice(0, 12);

/** What the middle column counts, in one line, right under the table that first shows it. */
export const MISS_TEXT = '"Off topic called On topic" is the mistake that costs you: evidence about something else, accepted as good. Lower is better.';
/** Why two short codes are on the page: a hash is called a fingerprint, and the line says what it is for. */
export const FINGERPRINT_TEXT = 'A fingerprint changes when the text behind it changes, so you can tell that the answer key and the instructions are the same ones as in an earlier run.';

export function EvalTable({ baselines, lastEval }: Pick<MathView, 'baselines' | 'lastEval'>) {
  const byName = new Map(baselines.map((b) => [b.name, b]));
  const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' } as const;
  const head = { ...th, whiteSpace: 'normal' } as const;
  return (
    <div>
      <div style={tableBox}>
        <table className="co-eval-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th scope="col" style={head}>Method</th>
              <th scope="col" style={{ ...head, width: '28%' }}>Off topic called On topic</th>
              <th scope="col" style={{ ...head, width: '18%' }}>Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ name, label, how }) => {
              const row = byName.get(name);
              const ours = name === 'pass_muster';
              const cell = { ...td, fontWeight: ours ? 700 : 400, background: ours ? color.sunken : undefined, fontVariantNumeric: 'tabular-nums' } as const;
              // A row with no numbers: the AI check has not run here yet, or a simple method has no result.
              const none = ours && !lastEval ? 'Not run yet' : 'Not available';
              const empty = row ? undefined : { color: color.subtle, fontWeight: 400 };
              return (
                <tr key={name}>
                  <th scope="row" style={{ ...cell, textAlign: 'left' }}>
                    <div>{label}</div>
                    <div style={{ fontSize: 12, lineHeight: '16px', fontWeight: 400, color: color.subtle }}>{how}</div>
                  </th>
                  <td style={{ ...cell, ...empty }}>{row ? `${row.offTopicCalledOnTopic} of ${row.n} pairs` : none}</td>
                  <td style={{ ...cell, ...empty }}>{row ? `${Math.round(row.accuracy * 100)}%` : none}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: space.s150, color: color.subtle, fontSize: 12, lineHeight: '16px', display: 'grid', gap: space.s050, maxWidth: 720 }}>
        {lastEval ? null : (
          <span style={{ fontSize: 14, lineHeight: '20px', color: color.text, fontWeight: 600 }}>Not run yet on this site.</span>
        )}
        <span>{MISS_TEXT}</span>
        <span>40 written test pairs, labeled before the prompt was tuned. Real evidence is screenshots, exports and settings.</span>
        {lastEval ? (
          <>
            <span>Last run {formatDate(lastEval.ranAt.slice(0, 10))} with {MODEL}.</span>
            <span>
              Answer key fingerprint <code title={lastEval.labelsHash} style={mono}>{short(lastEval.labelsHash)}</code>
              {' · '}AI instructions fingerprint <code title={lastEval.promptHash} style={mono}>{short(lastEval.promptHash)}</code>
              . {FINGERPRINT_TEXT}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}
