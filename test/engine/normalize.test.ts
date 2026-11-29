import { describe, expect, it } from 'vitest';
import { normalizeReqId } from '../../src/engine';

describe('normalizeReqId', () => {
  it('[ours] the canonical ID passes through', () => {
    expect(normalizeReqId('AC.L2-3.1.1')).toBe('AC.L2-3.1.1');
    expect(normalizeReqId('SC.L2-3.13.11')).toBe('SC.L2-3.13.11');
  });

  it('[ours] the eCFR hyphen spelling and lower case are normalized', () => {
    expect(normalizeReqId('IA-L2-3.5.1')).toBe('IA.L2-3.5.1');
    expect(normalizeReqId('ia-l2-3.5.2')).toBe('IA.L2-3.5.2');
    expect(normalizeReqId('  ac.l2-3.1.20 ')).toBe('AC.L2-3.1.20');
  });

  it('[ours] the short and bare NIST forms resolve to the canonical ID', () => {
    expect(normalizeReqId('3.5.3')).toBe('IA.L2-3.5.3');
    expect(normalizeReqId('AC.3.1.8')).toBe('AC.L2-3.1.8');
    expect(normalizeReqId('3.13.11')).toBe('SC.L2-3.13.11');
  });

  it('[ours] a family that does not own the number is rejected, not guessed', () => {
    expect(normalizeReqId('AC.L2-3.5.3')).toBeNull();
  });

  it('[ours] unknown numbers and junk return null', () => {
    expect(normalizeReqId('3.1.23')).toBeNull();
    expect(normalizeReqId('3.15.1')).toBeNull();
    expect(normalizeReqId('')).toBeNull();
    expect(normalizeReqId('multi-factor')).toBeNull();
  });
});
