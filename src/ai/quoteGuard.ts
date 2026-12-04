// The quote guard: an On topic or Partly verdict must quote the evidence word for word.
// If the model cannot point at a real sentence, code overrules it (docs/design.md section 7).
import type { EvidenceVerdict } from './schema';

export const NO_QUOTE_REASON = 'No matching quote in the evidence.';

/** NFKC, curly quotes to straight, every run of whitespace to one space, trimmed. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Letter case is ignored: the model capitalizes a clause it lifts from mid-sentence ("...flow list:
 * drawings move only..." came back as "Drawings move only..." in 3 of 8 live calls on Dec 4), and
 * a case-sensitive check turned those correct verdicts into Off topic. The words must still match.
 */
export function quoteIsIn(quote: string, text: string): boolean {
  const q = normalizeText(quote).toLowerCase();
  return q !== '' && normalizeText(text).toLowerCase().includes(q);
}

export function applyQuoteGuard(v: EvidenceVerdict, evidenceText: string): EvidenceVerdict {
  if (v.verdict === 'off_topic') {
    // An Off topic quote may be empty; a quote that is not in the text is blanked.
    return quoteIsIn(v.quote, evidenceText) ? v : { ...v, quote: '' };
  }
  if (quoteIsIn(v.quote, evidenceText)) return v;
  return { verdict: 'off_topic', quote: '', reason: NO_QUOTE_REASON };
}
