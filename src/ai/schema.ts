// The evidence check answer: its shape, the schema sent to the model, and the check in code.
// The score and the plan check never use AI; this answer only marks evidence as weak or not.

export type Verdict = 'on_topic' | 'partly' | 'off_topic';
export interface EvidenceVerdict { verdict: Verdict; quote: string; reason: string }

export const VERDICTS: readonly Verdict[] = ['on_topic', 'partly', 'off_topic'];

// Why 600: one sentence of a policy page fits easily; anything longer is the model copying a
// paragraph, which is not a quote a compliance lead can check at a glance.
export const QUOTE_MAX = 600;
// Why 240: the reason is "one plain sentence under 25 words"; 240 characters leaves room for
// long words and requirement names without letting an essay through.
export const REASON_MAX = 240;

// The schema handed to the kit (docs/design.md section 7). Structured outputs reject string
// length limits, so the kit's adapter strips maxLength before the call and checks it after;
// parseVerdict checks it again here, and the paper test strips it the same way (wireSchema).
export const EVIDENCE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'quote', 'reason'],
  properties: {
    verdict: { type: 'string', enum: [...VERDICTS] },
    quote: { type: 'string', maxLength: QUOTE_MAX },
    reason: { type: 'string', maxLength: REASON_MAX },
  },
} as const;

/** The schema as the Messages API accepts it: the same, without the length limits. */
export function wireSchema(): Record<string, unknown> {
  const { verdict, quote, reason } = EVIDENCE_SCHEMA.properties;
  return {
    type: EVIDENCE_SCHEMA.type,
    additionalProperties: false,
    required: [...EVIDENCE_SCHEMA.required],
    properties: { verdict: { type: verdict.type, enum: [...verdict.enum] }, quote: { type: quote.type }, reason: { type: reason.type } },
  };
}

/** Checks a raw model answer in code. Returns null when it does not fit the contract. */
export function parseVerdict(raw: unknown): EvidenceVerdict | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const keys = Object.keys(o).sort().join(',');
  if (keys !== 'quote,reason,verdict') return null;
  const { verdict, quote, reason } = o;
  if (typeof verdict !== 'string' || !(VERDICTS as readonly string[]).includes(verdict)) return null;
  if (typeof quote !== 'string' || quote.length > QUOTE_MAX) return null;
  if (typeof reason !== 'string' || reason.trim() === '' || reason.length > REASON_MAX) return null;
  return { verdict: verdict as Verdict, quote, reason: reason.trim() };
}
