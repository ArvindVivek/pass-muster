// The two baselines and the scorer for the 40-pair evidence eval (docs/design.md section 10).
// "Link exists" and "keyword match" are the simple checks Pass Muster is compared against on the
// Check the math tab. Pure functions, no Forge imports.
import type { Requirement } from '../engine/types';
import type { Verdict } from '../ai/schema';

/** One pair in eval/co-evidence-40.json. */
export interface EvalItem {
  id: string;
  reqId: string;
  evidenceTitle: string;
  evidenceKind: 'confluence' | 'jira' | 'attachment';
  evidenceText: string;
  label: Verdict;
  why: string;
  adversarial?: true;
}

export const VERDICT_CLASSES: readonly Verdict[] = ['on_topic', 'partly', 'off_topic'];

/** Baseline 1: a link is attached, so it counts as good evidence. */
export function linkExists(_item: Pick<EvalItem, 'evidenceText'>): Verdict {
  return 'on_topic';
}

// The cut-offs below were fixed before the first run (design section 10) and are not tuned to the
// set. Moving them after seeing the numbers would make the baseline look better than it is.
export const KEYWORD_ON_TOPIC_SHARE = 0.5;
export const KEYWORD_PARTLY_SHARE = 0.25;
const MIN_WORD_LENGTH = 4;

// Common English words that would match any page. Words under 4 letters are dropped anyway.
const STOPWORDS = new Set([
  'about', 'above', 'after', 'again', 'also', 'among', 'been', 'before', 'being', 'between', 'both',
  'could', 'does', 'during', 'each', 'either', 'from', 'have', 'having', 'here', 'into', 'more',
  'most', 'must', 'only', 'other', 'over', 'same', 'shall', 'should', 'some', 'such', 'than', 'that',
  'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'under', 'upon',
  'were', 'what', 'when', 'where', 'which', 'while', 'will', 'with', 'within', 'without', 'would',
  'your',
]);

function words(s: string): string[] {
  return s.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

/** The requirement's key terms: short name plus statement, lowercased, stopwords and short words out. */
export function keyTerms(req: Pick<Requirement, 'shortName' | 'statement'>): string[] {
  const out = new Set<string>();
  for (const w of words(`${req.shortName} ${req.statement}`)) {
    if (w.length >= MIN_WORD_LENGTH && !STOPWORDS.has(w)) out.add(w);
  }
  return [...out];
}

/** The fraction of the requirement's key terms that appear in the evidence (title and text). */
export function keywordShare(
  item: Pick<EvalItem, 'evidenceTitle' | 'evidenceText'>,
  req: Pick<Requirement, 'shortName' | 'statement'>,
): number {
  const terms = keyTerms(req);
  if (terms.length === 0) return 0;
  const seen = new Set(words(`${item.evidenceTitle} ${item.evidenceText}`));
  return terms.filter((t) => seen.has(t)).length / terms.length;
}

/** Baseline 2: count shared words. */
export function keywordMatch(
  item: Pick<EvalItem, 'evidenceTitle' | 'evidenceText'>,
  req: Pick<Requirement, 'shortName' | 'statement'>,
): Verdict {
  const share = keywordShare(item, req);
  if (share >= KEYWORD_ON_TOPIC_SHARE) return 'on_topic';
  if (share >= KEYWORD_PARTLY_SHARE) return 'partly';
  return 'off_topic';
}

/** Per-class recall: of the items with this label, the fraction called right (0 when none). */
export type RecallByClass = Record<Verdict, number>;

export interface VerdictScore {
  accuracy: number;
  /** Items labeled off_topic that were called on_topic. The headline number. */
  offTopicCalledOnTopic: number;
  n: number;
  recall: RecallByClass;
}

/** A null prediction (the run failed) counts as wrong and never as on_topic. */
export function scoreVerdicts(pairs: { predicted: Verdict | null; label: Verdict }[]): VerdictScore {
  const n = pairs.length;
  const right = pairs.filter((p) => p.predicted === p.label).length;
  const offTopicCalledOnTopic = pairs.filter(
    (p) => p.label === 'off_topic' && p.predicted === 'on_topic',
  ).length;
  const recall = { on_topic: 0, partly: 0, off_topic: 0 } as RecallByClass;
  for (const cls of VERDICT_CLASSES) {
    const ofClass = pairs.filter((p) => p.label === cls);
    recall[cls] = ofClass.length === 0 ? 0 : ofClass.filter((p) => p.predicted === cls).length / ofClass.length;
  }
  return { accuracy: n === 0 ? 0 : right / n, offTopicCalledOnTopic, n, recall };
}
