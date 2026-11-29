// Rovo and MCP action input parsing (docs/design.md section 8). Rovo action inputs are only
// string, integer, number or boolean, so every input is checked here before the engine sees it.
// Errors come back as plain answers the agent may quote as is.
import { parseChanges } from '../engine';
import { MAX_CHANGES } from '../engine/rules';
import type { Change, EngineError } from '../engine';
import type { ActionKey } from '../contracts';

export const ACTION_KEYS: readonly ActionKey[] = ['get-score', 'check-plan', 'list-gaps', 'shortest-path', 'what-if'];

export type GapKind = 'gaps' | 'weak' | 'ready';
const GAP_KINDS: readonly GapKind[] = ['gaps', 'weak', 'ready'];

export type Parsed<T> = { ok: true; value: T } | { ok: false; answer: string };

const EXAMPLE_ID = 'IA.L2-3.5.3';

/** `kind` for list-gaps: gaps (the default, also when empty), weak or ready. */
export function parseKind(input: unknown): Parsed<GapKind> {
  if (input === undefined || input === null) return { ok: true, value: 'gaps' };
  if (typeof input !== 'string') return { ok: false, answer: 'Use kind gaps, weak or ready.' };
  const kind = input.trim().toLowerCase();
  if (kind === '') return { ok: true, value: 'gaps' };
  const hit = GAP_KINDS.find((k) => k === kind);
  if (!hit) return { ok: false, answer: `I do not know the kind "${input.trim()}". Use gaps, weak or ready.` };
  return { ok: true, value: hit };
}

/** The plain answer for each parser error. The two design.md section 8 errors are exact. */
export function engineErrorAnswer(error: EngineError): string {
  switch (error.code) {
    case 'UNKNOWN_REQUIREMENT':
      return `I do not know requirement ${error.input}. Use an ID like ${EXAMPLE_ID}.`;
    case 'BAD_STATUS':
      return `I do not understand "${error.input}". Write each change as REQ=STATUS, where STATUS is met, not_met, na or not_assessed.`;
    case 'BAD_PARTIAL': {
      // The parser says "<partial> applies only to <owner>, not <reqId>."; the answer keeps the
      // first clause only, as in the design.
      const wrongOwner = /^(mfa_remote_privileged|encryption_not_fips) applies only to (\S+?), not /.exec(error.reason);
      return wrongOwner ? `${wrongOwner[1]} applies only to ${wrongOwner[2]}.` : error.reason;
    }
    case 'TOO_MANY_CHANGES':
      return `Give at most ${error.max} changes at a time.`;
    case 'EMPTY_CHANGES':
      return `Give at least one change, like ${EXAMPLE_ID}=not_met.`;
  }
}

/** `changes` for what-if: one string, grammar in design.md section 3. */
export function parseWhatIfChanges(input: unknown): Parsed<Change[]> {
  if (typeof input !== 'string') {
    return { ok: false, answer: `Give the changes as one string, like ${EXAMPLE_ID}=not_met. Up to ${MAX_CHANGES}, separated by commas.` };
  }
  const parsed = parseChanges(input);
  return parsed.ok ? { ok: true, value: parsed.changes } : { ok: false, answer: engineErrorAnswer(parsed.error) };
}

function field(obj: unknown, key: string): unknown {
  return obj !== null && typeof obj === 'object' ? (obj as Record<string, unknown>)[key] : undefined;
}

/**
 * The caller's account ID, from the Forge invocation context only (CLAUDE.md: identity never comes
 * from action inputs). Rovo puts the inputs in the payload, so the payload is never read here.
 */
export function accountIdOf(context: unknown): string | null {
  const id = field(field(context, 'principal'), 'accountId') ?? field(context, 'accountId');
  return typeof id === 'string' && id.length > 0 ? id : null;
}
