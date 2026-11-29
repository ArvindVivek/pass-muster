// Parses the what-if `changes` string (Rovo action inputs can only be scalars, so it is one
// string). Grammar in docs/design.md section 3. Errors are never a guess and never a silent drop.
import { normalizeReqId } from './normalize';
import { getRequirement } from './table';
import { MAX_CHANGES } from './rules';
import type { Change, EngineError, Partial, Status } from './types';

const STATUSES: Record<string, Status> = {
  met: 'met',
  not_met: 'not_met',
  na: 'na',
  not_assessed: 'not_assessed',
  met_enduring_exception: 'met_enduring_exception',
  met_temporary_deficiency: 'met_temporary_deficiency',
  'not met': 'not_met',
  'n/a': 'na',
};
const PARTIALS: Record<string, Exclude<Partial, 'none'>> = {
  mfa_remote_privileged: 'mfa_remote_privileged',
  encryption_not_fips: 'encryption_not_fips',
  remote_privileged: 'mfa_remote_privileged',
  not_fips: 'encryption_not_fips',
};

type Parsed = { ok: true; changes: Change[] } | { ok: false; error: EngineError };

export function parseChanges(input: string): Parsed {
  const parts = input.split(/[,;]/).map((p) => p.trim()).filter((p) => p.length > 0);
  if (parts.length === 0) return { ok: false, error: { code: 'EMPTY_CHANGES' } };
  if (parts.length > MAX_CHANGES) return { ok: false, error: { code: 'TOO_MANY_CHANGES', max: MAX_CHANGES } };

  const changes: Change[] = [];
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq < 0) return { ok: false, error: { code: 'BAD_STATUS', input: part } };
    const reqRef = part.slice(0, eq).trim();
    const rhs = part.slice(eq + 1);
    const reqId = normalizeReqId(reqRef);
    if (!reqId) return { ok: false, error: { code: 'UNKNOWN_REQUIREMENT', input: reqRef } };

    const colon = rhs.indexOf(':');
    const rawStatus = (colon < 0 ? rhs : rhs.slice(0, colon)).trim().toLowerCase().replace(/\s+/g, ' ');
    const rawPartial = colon < 0 ? null : rhs.slice(colon + 1).trim().toLowerCase();

    const partlyMet = rawStatus === 'partly_met' || rawStatus === 'partly met';
    const status: Status | undefined = partlyMet ? 'not_met' : STATUSES[rawStatus];
    if (!status) return { ok: false, error: { code: 'BAD_STATUS', input: rhs.trim() } };

    let partial: Partial = 'none';
    if (rawPartial !== null) {
      const p = PARTIALS[rawPartial];
      if (!p) return { ok: false, error: { code: 'BAD_PARTIAL', input: part, reason: `"${rawPartial}" is not a partial. Use mfa_remote_privileged or encryption_not_fips.` } };
      const req = getRequirement(reqId)!;
      if (req.partialKind !== p) {
        const owner = p === 'mfa_remote_privileged' ? 'IA.L2-3.5.3' : 'SC.L2-3.13.11';
        return { ok: false, error: { code: 'BAD_PARTIAL', input: part, reason: `${p} applies only to ${owner}, not ${reqId}.` } };
      }
      if (status !== 'not_met') {
        return { ok: false, error: { code: 'BAD_PARTIAL', input: part, reason: 'A partial applies only when the status is not_met.' } };
      }
      partial = p;
    } else if (partlyMet) {
      return { ok: false, error: { code: 'BAD_PARTIAL', input: part, reason: 'partly_met needs a partial: mfa_remote_privileged or encryption_not_fips.' } };
    }
    changes.push({ reqId, status, partial });
  }
  return { ok: true, changes };
}
