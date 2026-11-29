import { describe, expect, it } from 'vitest';
import { parseChanges } from '../../src/engine';

describe('parseChanges', () => {
  it('[ours] one change in canonical form', () => {
    expect(parseChanges('AC.L2-3.1.1=not_met')).toEqual({ ok: true, changes: [{ reqId: 'AC.L2-3.1.1', status: 'not_met', partial: 'none' }] });
  });

  it('[ours] commas and semicolons both separate changes, and spaces are ignored', () => {
    const r = parseChanges(' 3.1.8 = met ; AU.L2-3.3.1=not met, ia-l2-3.5.1 = n/a ');
    expect(r).toEqual({ ok: true, changes: [
      { reqId: 'AC.L2-3.1.8', status: 'met', partial: 'none' },
      { reqId: 'AU.L2-3.3.1', status: 'not_met', partial: 'none' },
      { reqId: 'IA.L2-3.5.1', status: 'na', partial: 'none' },
    ] });
  });

  it('[170.24(c)(2)(i)(B)] a partial and its short alias parse for the right requirement', () => {
    expect(parseChanges('IA.L2-3.5.3=not_met:mfa_remote_privileged')).toEqual({ ok: true, changes: [{ reqId: 'IA.L2-3.5.3', status: 'not_met', partial: 'mfa_remote_privileged' }] });
    expect(parseChanges('3.13.11=partly_met:not_fips')).toEqual({ ok: true, changes: [{ reqId: 'SC.L2-3.13.11', status: 'not_met', partial: 'encryption_not_fips' }] });
  });

  it('[ours] an unknown requirement is an error, never a guess', () => {
    expect(parseChanges('AC.L2-3.1.99=met')).toEqual({ ok: false, error: { code: 'UNKNOWN_REQUIREMENT', input: 'AC.L2-3.1.99' } });
    expect(parseChanges('AC.L2-3.5.3=met')).toMatchObject({ ok: false, error: { code: 'UNKNOWN_REQUIREMENT' } });
  });

  it('[ours] an unknown status or a missing "=" is BAD_STATUS', () => {
    expect(parseChanges('AC.L2-3.1.1=done')).toEqual({ ok: false, error: { code: 'BAD_STATUS', input: 'done' } });
    expect(parseChanges('AC.L2-3.1.1')).toMatchObject({ ok: false, error: { code: 'BAD_STATUS' } });
  });

  it('[170.24(c)(2)(i)(B)] a partial on the wrong requirement is BAD_PARTIAL with a reason', () => {
    const r = parseChanges('IA.L2-3.5.3=not_met:encryption_not_fips');
    expect(r).toEqual({ ok: false, error: { code: 'BAD_PARTIAL', input: 'IA.L2-3.5.3=not_met:encryption_not_fips', reason: 'encryption_not_fips applies only to SC.L2-3.13.11, not IA.L2-3.5.3.' } });
    expect(parseChanges('AC.L2-3.1.1=not_met:not_fips')).toMatchObject({ ok: false, error: { code: 'BAD_PARTIAL' } });
  });

  it('[170.24(c)(2)(i)(B)] a partial with a status other than not_met, an unknown partial, or partly_met alone is BAD_PARTIAL', () => {
    expect(parseChanges('IA.L2-3.5.3=met:mfa_remote_privileged')).toMatchObject({ ok: false, error: { code: 'BAD_PARTIAL' } });
    expect(parseChanges('IA.L2-3.5.3=not_met:half')).toMatchObject({ ok: false, error: { code: 'BAD_PARTIAL' } });
    expect(parseChanges('IA.L2-3.5.3=partly_met')).toMatchObject({ ok: false, error: { code: 'BAD_PARTIAL' } });
  });

  it('[ours] more than 20 changes is TOO_MANY_CHANGES, and 20 is fine', () => {
    const twenty = Array.from({ length: 20 }, () => 'AC.L2-3.1.1=met').join(',');
    expect(parseChanges(twenty).ok).toBe(true);
    expect(parseChanges(`${twenty},AC.L2-3.1.2=met`)).toEqual({ ok: false, error: { code: 'TOO_MANY_CHANGES', max: 20 } });
  });

  it('[ours] an empty string, or only separators, is EMPTY_CHANGES', () => {
    expect(parseChanges('')).toEqual({ ok: false, error: { code: 'EMPTY_CHANGES' } });
    expect(parseChanges(' ,; ')).toEqual({ ok: false, error: { code: 'EMPTY_CHANGES' } });
  });
});
