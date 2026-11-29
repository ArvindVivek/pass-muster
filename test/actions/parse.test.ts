// Action input parsing: list-gaps kind, what-if changes and their plain errors, the action keys
// and the caller's identity (Forge context only).
import { describe, expect, it } from 'vitest';
import { ACTION_KEYS, accountIdOf, engineErrorAnswer, parseKind, parseWhatIfChanges } from '../../src/actions/parse';

describe('parseKind', () => {
  it('[design 8] list-gaps defaults to gaps when kind is missing or empty', () => {
    expect(parseKind(undefined)).toEqual({ ok: true, value: 'gaps' });
    expect(parseKind(null)).toEqual({ ok: true, value: 'gaps' });
    expect(parseKind('  ')).toEqual({ ok: true, value: 'gaps' });
  });

  it('[design 8] accepts gaps, weak and ready in any case', () => {
    expect(parseKind('weak')).toEqual({ ok: true, value: 'weak' });
    expect(parseKind(' Ready ')).toEqual({ ok: true, value: 'ready' });
    expect(parseKind('GAPS')).toEqual({ ok: true, value: 'gaps' });
  });

  it('[ours] an unknown kind gets a plain answer, never a guess', () => {
    expect(parseKind('closed')).toEqual({ ok: false, answer: 'I do not know the kind "closed". Use gaps, weak or ready.' });
    expect(parseKind(3)).toEqual({ ok: false, answer: 'Use kind gaps, weak or ready.' });
  });
});

describe('parseWhatIfChanges', () => {
  it('[design 8] parses the manifest example', () => {
    expect(parseWhatIfChanges('IA.L2-3.5.3=not_met:mfa_remote_privileged')).toEqual({
      ok: true, value: [{ reqId: 'IA.L2-3.5.3', status: 'not_met', partial: 'mfa_remote_privileged' }],
    });
  });

  it('[design 8] an unknown requirement gives the exact design answer', () => {
    expect(parseWhatIfChanges('3.5.33=not_met')).toEqual({ ok: false, answer: 'I do not know requirement 3.5.33. Use an ID like IA.L2-3.5.3.' });
  });

  it('[design 8] a partial on the wrong requirement gives the exact design answer', () => {
    expect(parseWhatIfChanges('IA.L2-3.5.3=not_met:encryption_not_fips')).toEqual({ ok: false, answer: 'encryption_not_fips applies only to SC.L2-3.13.11.' });
    expect(parseWhatIfChanges('SC.L2-3.13.11=not_met:mfa_remote_privileged')).toEqual({ ok: false, answer: 'mfa_remote_privileged applies only to IA.L2-3.5.3.' });
  });

  it('[ours] every other parser error has a plain answer', () => {
    expect(parseWhatIfChanges('')).toEqual({ ok: false, answer: 'Give at least one change, like IA.L2-3.5.3=not_met.' });
    expect(parseWhatIfChanges('IA.L2-3.5.3=broken')).toEqual({
      ok: false, answer: 'I do not understand "broken". Write each change as REQ=STATUS, where STATUS is met, not_met, na or not_assessed.',
    });
    expect(parseWhatIfChanges(Array.from({ length: 21 }, () => 'IA.L2-3.5.3=met').join(','))).toEqual({ ok: false, answer: 'Give at most 20 changes at a time.' });
    expect(parseWhatIfChanges('IA.L2-3.5.3=met:mfa_remote_privileged')).toEqual({ ok: false, answer: 'A partial applies only when the status is not_met.' });
    expect(parseWhatIfChanges(42)).toEqual({
      ok: false, answer: 'Give the changes as one string, like IA.L2-3.5.3=not_met. Up to 20, separated by commas.',
    });
  });

  it('[ours] engineErrorAnswer passes other partial reasons through unchanged', () => {
    expect(engineErrorAnswer({ code: 'BAD_PARTIAL', input: 'x', reason: '"foo" is not a partial. Use mfa_remote_privileged or encryption_not_fips.' }))
      .toBe('"foo" is not a partial. Use mfa_remote_privileged or encryption_not_fips.');
  });
});

describe('ACTION_KEYS', () => {
  it('[design 8] the five keys match the manifest actions', () => {
    expect(ACTION_KEYS).toEqual(['get-score', 'check-plan', 'list-gaps', 'shortest-path', 'what-if']);
  });
});

describe('accountIdOf', () => {
  it('[design 8] reads the account from the Forge context', () => {
    expect(accountIdOf({ principal: { accountId: 'acct-1' } })).toBe('acct-1');
    expect(accountIdOf({ accountId: 'acct-2' })).toBe('acct-2');
  });

  it('[design 8] has no way to read the payload, and an empty context has no identity', () => {
    expect(accountIdOf.length).toBe(1);
    expect(accountIdOf({})).toBeNull();
    expect(accountIdOf(undefined)).toBeNull();
    expect(accountIdOf({ principal: { accountId: '' } })).toBeNull();
  });
});
