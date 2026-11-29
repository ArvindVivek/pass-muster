import { describe, expect, it } from 'vitest';
import report from '../../../../src/generated/rule-tests.json';
import { CODE_WORD, PLAIN_TEST_NAMES, shownTestName, stripRuleTag } from './ruleTestNames';

const titles = (report as { tests: { name: string }[] }).tests.map((t) => t.name);

describe('[ours] plain names for the rule tests', () => {
  it('[ours] the build recorded rule tests to name', () => {
    expect(titles.length).toBeGreaterThan(100);
  });

  it('[ours] no shown name carries a code word', () => {
    const bad = titles.map(shownTestName).filter((shown) => CODE_WORD.test(shown));
    expect(bad).toEqual([]);
  });

  it('[ours] the code-word check itself catches the words it is for', () => {
    for (const word of ['warnFrom is the deadline', 'is BAD_PARTIAL', 'other than not_met', 'returns null', 'SKILL.md is short', '(--check exits 0)', 'no @forge package', 'the eCFR hyphen', 'the canonical ID', 'matches the engine']) {
      expect(CODE_WORD.test(word), word).toBe(true);
    }
    for (const plain of ['Not met when the score is below 88', 'A plan item due on the deadline day warns but does not block', 'IA.L2-3.5.3 at 3 points may not be on a plan']) {
      expect(CODE_WORD.test(plain), plain).toBe(false);
    }
  });

  it('[ours] every plain name stands for a test the build still has', () => {
    const known = new Set(titles.map(stripRuleTag));
    const stale = Object.keys(PLAIN_TEST_NAMES).filter((id) => !known.has(id));
    expect(stale).toEqual([]);
  });

  it('[ours] every shown name starts with a capital letter or a number, and has no "[section]" tag', () => {
    for (const shown of titles.map(shownTestName)) {
      expect(shown, shown).toMatch(/^[A-Z0-9"]/);
      expect(shown.startsWith('['), shown).toBe(false);
    }
  });

  it('[ours] no two tests share a shown name within a section', () => {
    const seen = new Set<string>();
    const twice: string[] = [];
    for (const t of (report as { tests: { name: string; ruleRef: string }[] }).tests) {
      const key = `${t.ruleRef} | ${shownTestName(t.name)}`;
      if (seen.has(key)) twice.push(key);
      seen.add(key);
    }
    expect(twice).toEqual([]);
  });

  it('[ours] a title with no entry is shown as it is, without its tag', () => {
    expect(shownTestName('[170.21(a)(3)] Rule test number 30')).toBe('Rule test number 30');
    expect(shownTestName('[ours] blocks a plan below 88')).toBe('Blocks a plan below 88');
  });

  it('[ours] a mapped title shows its plain name, and the id stays out of the page', () => {
    const shown = shownTestName('[ours] an unknown status or a missing "=" is BAD_STATUS');
    expect(shown).toBe('An unknown status, or a missing "=", is refused');
    expect(shown).not.toContain('BAD_STATUS');
  });

  it('[ours] a negative number gets a real minus sign', () => {
    expect(shownTestName('[170.24(c)(2)] all not met gives the floor of -203')).toBe('All not met gives the lowest score, −203');
    expect(shownTestName('[ours] IA.L2-3.5.3 stays as written')).toBe('IA.L2-3.5.3 stays as written');
  });
});
