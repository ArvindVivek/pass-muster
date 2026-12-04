import { describe, expect, it } from 'vitest';
import { applyQuoteGuard, NO_QUOTE_REASON, normalizeText, quoteIsIn } from '../../src/ai/quoteGuard';
import { parseVerdict, QUOTE_MAX, REASON_MAX } from '../../src/ai/schema';

const TEXT = 'Every laptop uses BitLocker.\n\n  The IT lead, Dana Ortiz, checks “recovery keys” each   quarter.';

describe('quote guard', () => {
  it('[ours] curly quotes match straight quotes', () => {
    expect(quoteIsIn('checks "recovery keys" each quarter', TEXT)).toBe(true);
    expect(normalizeText('‘a’ “b”')).toBe(`'a' "b"`);
  });

  it('[ours] runs of whitespace and line breaks collapse to one space', () => {
    expect(quoteIsIn('BitLocker. The IT lead, Dana Ortiz,', TEXT)).toBe(true);
    expect(normalizeText('  a \n\t b  ')).toBe('a b');
  });

  it('[ours] NFKC folds compatibility characters, so full-width letters and ligatures match', () => {
    expect(normalizeText('ＢｉｔＬｏｃｋｅｒ')).toBe('BitLocker');
    expect(quoteIsIn('the ﬁle server', 'Backups of the file server run nightly.')).toBe(true);
  });

  it('[ours] a clause lifted from mid-sentence matches whatever its letter case', () => {
    const text = 'Every flow is on the approved flow list: drawings move only between the CAD vault and the file server.';
    const quote = 'Drawings move only between the CAD vault and the file server.';
    expect(quoteIsIn(quote, text)).toBe(true);
    expect(applyQuoteGuard({ verdict: 'on_topic', quote, reason: 'Flows are limited.' }, text).verdict).toBe('on_topic');
    expect(quoteIsIn('Drawings move freely between the CAD vault and the file server.', text)).toBe(false);
  });

  it('[ours] an On topic quote that is not in the text becomes Off topic with the fixed reason', () => {
    const out = applyQuoteGuard({ verdict: 'on_topic', quote: 'All laptops use FileVault.', reason: 'Disk encryption is in place.' }, TEXT);
    expect(out).toEqual({ verdict: 'off_topic', quote: '', reason: NO_QUOTE_REASON });
    expect(NO_QUOTE_REASON).toBe('No matching quote in the evidence.');
  });

  it('[ours] a Partly verdict needs a real quote too', () => {
    const out = applyQuoteGuard({ verdict: 'partly', quote: 'Keys are rotated.', reason: 'Only part is covered.' }, TEXT);
    expect(out.verdict).toBe('off_topic');
    const kept = applyQuoteGuard({ verdict: 'partly', quote: 'Every laptop uses BitLocker.', reason: 'Only laptops are covered.' }, TEXT);
    expect(kept.verdict).toBe('partly');
  });

  it('[ours] an empty quote is allowed only for Off topic', () => {
    const off = { verdict: 'off_topic' as const, quote: '', reason: 'This page is about parking.' };
    expect(applyQuoteGuard(off, TEXT)).toEqual(off);
    const on = applyQuoteGuard({ verdict: 'on_topic', quote: '  ', reason: 'Encryption is described.' }, TEXT);
    expect(on).toEqual({ verdict: 'off_topic', quote: '', reason: NO_QUOTE_REASON });
  });

  it('[ours] an Off topic quote that is not in the text is blanked, and the verdict and reason stay', () => {
    const out = applyQuoteGuard({ verdict: 'off_topic', quote: 'Made-up words.', reason: 'This page is about parking.' }, TEXT);
    expect(out).toEqual({ verdict: 'off_topic', quote: '', reason: 'This page is about parking.' });
  });
});

describe('answer check in code', () => {
  it('[ours] a well-formed answer passes, with the reason trimmed', () => {
    expect(parseVerdict({ verdict: 'partly', quote: 'x', reason: ' Only laptops. ' })).toEqual({ verdict: 'partly', quote: 'x', reason: 'Only laptops.' });
  });

  it('[ours] unknown verdicts, extra or missing fields and over-long text are rejected', () => {
    expect(parseVerdict({ verdict: 'yes', quote: '', reason: 'r' })).toBeNull();
    expect(parseVerdict({ verdict: 'partly', quote: '', reason: 'r', extra: 1 })).toBeNull();
    expect(parseVerdict({ verdict: 'partly', reason: 'r' })).toBeNull();
    expect(parseVerdict({ verdict: 'partly', quote: 'q'.repeat(QUOTE_MAX + 1), reason: 'r' })).toBeNull();
    expect(parseVerdict({ verdict: 'partly', quote: 'q', reason: 'r'.repeat(REASON_MAX + 1) })).toBeNull();
    expect(parseVerdict({ verdict: 'partly', quote: 'q', reason: '  ' })).toBeNull();
    expect(parseVerdict(null)).toBeNull();
    expect(parseVerdict(['on_topic'])).toBeNull();
  });
});
