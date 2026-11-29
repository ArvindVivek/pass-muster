// Runs the frozen 40-pair set through the real evidence check and scores it next to the two
// baselines (docs/design.md section 10). The three rows are stored as the eval's flat metrics, so
// the Check the math tab can read them back with baselineRows().
import evalSet from '../../eval/co-evidence-40.json';
import { checkEvidence } from '../ai/checkEvidence';
import type { Verdict } from '../ai/schema';
import type { BaselineRow } from '../contracts';
import { getRequirement } from '../engine/table';
import type { ReqId } from '../engine/types';
import { runEval } from '../kit';
import type { EvalResult } from '../kit/types';
import { keywordMatch, linkExists, scoreVerdicts, type EvalItem, type VerdictScore } from './baselines';

export const EVAL_SET_ID = 'co-evidence-40';

const ITEMS = evalSet as EvalItem[];
const BASELINE_NAMES = ['link_exists', 'keyword', 'pass_muster'] as const;

function requirementOf(item: EvalItem) {
  const req = getRequirement(item.reqId as ReqId);
  if (!req) throw new Error(`eval item ${item.id}: unknown requirement ${item.reqId}`);
  return req;
}

/** The frozen set in the kit's shape. Never edited; eval/labels.sha256 guards the labels. */
export function evalItems(): { input: EvalItem; label: Verdict }[] {
  return ITEMS.map((item) => ({ input: item, label: item.label }));
}

/** Scores a baseline over the whole set, offline, with no model call. */
function baselineScore(predict: (item: EvalItem) => Verdict): VerdictScore {
  return scoreVerdicts(ITEMS.map((item) => ({ predicted: predict(item), label: item.label })));
}

const linkExistsScore = () => baselineScore((item) => linkExists(item));
const keywordScore = () => baselineScore((item) => keywordMatch(item, requirementOf(item)));

function flatten(name: (typeof BASELINE_NAMES)[number], s: VerdictScore): Record<string, number> {
  return {
    [`${name}.accuracy`]: s.accuracy,
    [`${name}.offTopicCalledOnTopic`]: s.offTopicCalledOnTopic,
    [`${name}.n`]: s.n,
  };
}

/** The scorer the kit calls with every (predicted, label) pair. Predicted is null when the check failed. */
export function scoreEvidenceEval(pairs: { predicted: Verdict | null; label: Verdict }[]): Record<string, number> {
  const ours = scoreVerdicts(pairs);
  return {
    ...flatten('link_exists', linkExistsScore()),
    ...flatten('keyword', keywordScore()),
    ...flatten('pass_muster', ours),
    'pass_muster.recall.on_topic': ours.recall.on_topic,
    'pass_muster.recall.partly': ours.recall.partly,
    'pass_muster.recall.off_topic': ours.recall.off_topic,
  };
}

export async function runEvidenceEval(): Promise<EvalResult> {
  return runEval<EvalItem, Verdict>(
    EVAL_SET_ID,
    evalItems(),
    async (item) => {
      const req = requirementOf(item);
      const result = await checkEvidence({
        req,
        title: item.evidenceTitle,
        kind: item.evidenceKind,
        text: item.evidenceText,
      });
      // A failed check throws so the kit records predicted null, which counts as wrong.
      if (!result.ok) throw new Error(`evidence check failed: ${result.reason}`);
      return result.data.verdict;
    },
    scoreEvidenceEval,
  );
}

/**
 * The rows for the Check the math tab. With a stored result, every row is read back from its flat
 * keys. Without one, the two baselines are computed offline and there is no Pass Muster row.
 */
export function baselineRows(result: EvalResult | null): BaselineRow[] {
  const offline = { link_exists: linkExistsScore(), keyword: keywordScore() };
  const rows: BaselineRow[] = [];
  for (const name of BASELINE_NAMES) {
    const m = result?.metrics;
    if (m && typeof m[`${name}.accuracy`] === 'number') {
      rows.push({
        name,
        accuracy: m[`${name}.accuracy`] as number,
        offTopicCalledOnTopic: m[`${name}.offTopicCalledOnTopic`] ?? 0,
        n: m[`${name}.n`] ?? result.n,
      });
    } else if (name !== 'pass_muster') {
      const s = offline[name];
      rows.push({ name, accuracy: s.accuracy, offTopicCalledOnTopic: s.offTopicCalledOnTopic, n: s.n });
    }
  }
  return rows;
}
