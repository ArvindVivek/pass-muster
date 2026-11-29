// One evidence check through the kit (docs/design.md section 7): the prompt from A3a, the kit's
// strict JSON call on the fast tier, then the answer is checked in code and the quote guard runs.
// The score and the plan check never come here; this only marks evidence as weak or not.
import { getLlm } from '../kit';
import type { LlmResult } from '../kit/types';
import { applyQuoteGuard } from './quoteGuard';
import { EVIDENCE_SCHEMA, parseVerdict, type EvidenceVerdict } from './schema';
import {
  buildEvidenceUser,
  EVIDENCE_MAX_OUTPUT_TOKENS,
  EVIDENCE_SYSTEM,
  evidenceInputHash,
  type EvidenceInput,
} from './prompts/evidence';

export type { EvidenceVerdict };
export const EVIDENCE_JOB = 'co.evidence';

export async function checkEvidence(input: EvidenceInput): Promise<LlmResult<EvidenceVerdict>> {
  const result = await getLlm().generateJSON<unknown>({
    job: EVIDENCE_JOB,
    tier: 'fast',
    system: EVIDENCE_SYSTEM,
    user: buildEvidenceUser(input),
    schema: EVIDENCE_SCHEMA,
    maxOutputTokens: EVIDENCE_MAX_OUTPUT_TOKENS,
    cacheKey: evidenceInputHash(input.req.id, input.text),
  });
  if (!result.ok) return result;
  // The kit already checked the schema; this re-checks the length limits and trims the reason.
  const parsed = parseVerdict(result.data);
  if (!parsed) return { ok: false, reason: 'invalid_output' };
  return { ok: true, data: applyQuoteGuard(parsed, input.text), usage: result.usage };
}
