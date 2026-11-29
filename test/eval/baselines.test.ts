import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  KEYWORD_ON_TOPIC_SHARE,
  KEYWORD_PARTLY_SHARE,
  keyTerms,
  keywordMatch,
  keywordShare,
  linkExists,
  scoreVerdicts,
  type EvalItem,
} from '../../src/eval/baselines';
import { getRequirement } from '../../src/engine/table';
import type { Verdict } from '../../src/ai/schema';

const set40 = JSON.parse(
  readFileSync(new URL('../../eval/co-evidence-40.json', import.meta.url), 'utf8'),
) as EvalItem[];
const reqOf = (item: EvalItem) => {
  const req = getRequirement(item.reqId);
  if (!req) throw new Error(item.reqId);
  return req;
};

describe('link exists baseline', () => {
  it('[ours] always says on_topic', () => {
    expect(linkExists(set40[0]!)).toBe('on_topic');
  });

  it('[design 10] is 40% accurate (16 of 40) and calls all 12 off-topic pairs on topic', () => {
    const score = scoreVerdicts(set40.map((i) => ({ predicted: linkExists(i), label: i.label })));
    expect(score.n).toBe(40);
    expect(score.accuracy).toBe(16 / 40);
    expect(score.offTopicCalledOnTopic).toBe(12);
    expect(score.recall).toEqual({ on_topic: 1, partly: 0, off_topic: 0 });
  });
});

describe('keyword baseline', () => {
  const req = { shortName: 'Escort Visitors', statement: 'Escort visitors and monitor visitor activity.' };

  it('[ours] key terms drop stopwords and words under 4 letters, and repeat once', () => {
    const terms = keyTerms({ shortName: 'The Visitors', statement: 'Visitors and the log of all use, with audit' });
    expect(terms.sort()).toEqual(['audit', 'visitors']);
  });

  it('[design 10] cut-offs are fixed at 0.5 and 0.25', () => {
    expect(KEYWORD_ON_TOPIC_SHARE).toBe(0.5);
    expect(KEYWORD_PARTLY_SHARE).toBe(0.25);
  });

  // Four key terms: alpha, bravo, charlie, delta. The evidence names 0 to 4 of them.
  const four = { shortName: 'alpha bravo', statement: 'charlie delta' };
  const withTerms = (n: number) => ({
    evidenceTitle: '',
    evidenceText: ['alpha', 'bravo', 'charlie', 'delta'].slice(0, n).join(' ') + ' other',
  });

  it('[design 10] a share of exactly 0.5 is on_topic and just under is partly', () => {
    expect(keywordShare(withTerms(2), four)).toBe(0.5);
    expect(keywordMatch(withTerms(2), four)).toBe('on_topic');
    const five = { shortName: 'alpha bravo', statement: 'charlie delta echos' };
    expect(keywordMatch(withTerms(2), five)).toBe('partly');
  });

  it('[design 10] a share of exactly 0.25 is partly and just under is off_topic', () => {
    expect(keywordShare(withTerms(1), four)).toBe(0.25);
    expect(keywordMatch(withTerms(1), four)).toBe('partly');
    const five = { shortName: 'alpha bravo', statement: 'charlie delta echos' };
    expect(keywordMatch(withTerms(1), five)).toBe('off_topic');
    expect(keywordMatch(withTerms(0), four)).toBe('off_topic');
  });

  it('[ours] matches whole words only, ignoring case, and also reads the title', () => {
    expect(keywordMatch({ evidenceTitle: 'VISITORS escort', evidenceText: 'monitor visitor activity' }, req)).toBe('on_topic');
    expect(keywordMatch({ evidenceTitle: '', evidenceText: 'escorting visitors' }, req)).not.toBe('on_topic');
  });

  it('[design 10] pinned result on the 40-set', () => {
    const score = scoreVerdicts(set40.map((i) => ({ predicted: keywordMatch(i, reqOf(i)), label: i.label })));
    // Computed once with the cut-offs fixed in advance: 11 of 40 right (27.5%), 3 off-topic pairs
    // called on topic. Real pages rarely repeat the regulation's exact words, so most on-topic
    // pairs fall under 0.5. If this changes, the key-term rules changed; update it knowingly.
    expect(score.accuracy).toBe(11 / 40);
    expect(score.offTopicCalledOnTopic).toBe(3);
    expect(score.recall).toEqual({ on_topic: 1 / 16, partly: 5 / 12, off_topic: 5 / 12 });
  });
});

describe('scoreVerdicts', () => {
  const pairs = (rows: [Verdict | null, Verdict][]) => rows.map(([predicted, label]) => ({ predicted, label }));

  it('[ours] counts a null prediction as wrong, and not as on_topic', () => {
    const s = scoreVerdicts(pairs([[null, 'on_topic'], [null, 'off_topic'], ['partly', 'partly']]));
    expect(s.accuracy).toBeCloseTo(1 / 3);
    expect(s.offTopicCalledOnTopic).toBe(0);
    expect(s.recall).toEqual({ on_topic: 0, partly: 1, off_topic: 0 });
  });

  it('[ours] counts only off_topic labels called on_topic as the headline', () => {
    const s = scoreVerdicts(
      pairs([['on_topic', 'off_topic'], ['on_topic', 'partly'], ['partly', 'off_topic'], ['on_topic', 'on_topic']]),
    );
    expect(s.offTopicCalledOnTopic).toBe(1);
    expect(s.accuracy).toBe(0.25);
    expect(s.n).toBe(4);
  });

  it('[ours] an empty list scores zero without dividing by zero', () => {
    expect(scoreVerdicts([])).toEqual({
      accuracy: 0,
      offTopicCalledOnTopic: 0,
      n: 0,
      recall: { on_topic: 0, partly: 0, off_topic: 0 },
    });
  });
});
