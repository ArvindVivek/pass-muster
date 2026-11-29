import { describe, expect, it } from 'vitest';
import rows from '../../src/engine/data/requirements.json';
import sources from '../../src/engine/data/sources.json';
import type { Requirement } from '../../src/engine/types';

const table = rows as Requirement[];
const ids = table.map((r) => r.id);
const byId = new Map(table.map((r) => [r.id, r]));
const FAMILY_ORDER = ['AC', 'AT', 'AU', 'CM', 'IA', 'IR', 'MA', 'MP', 'PS', 'PE', 'RA', 'CA', 'SC', 'SI'];

// 32 CFR 170.24(c)(2)(i)(B)(1): the 5-point rows (basic, then derived), as the regulation lists them.
const FIVE = [
  'AC.L2-3.1.1', 'AC.L2-3.1.2', 'AC.L2-3.1.12', 'AC.L2-3.1.13', 'AC.L2-3.1.16', 'AC.L2-3.1.17', 'AC.L2-3.1.18',
  'AT.L2-3.2.1', 'AT.L2-3.2.2', 'AU.L2-3.3.1', 'AU.L2-3.3.5',
  'CM.L2-3.4.1', 'CM.L2-3.4.2', 'CM.L2-3.4.5', 'CM.L2-3.4.6', 'CM.L2-3.4.7', 'CM.L2-3.4.8',
  'IA.L2-3.5.1', 'IA.L2-3.5.2', 'IA.L2-3.5.10', 'IR.L2-3.6.1', 'IR.L2-3.6.2', 'MA.L2-3.7.2', 'MA.L2-3.7.5',
  'MP.L2-3.8.3', 'MP.L2-3.8.7', 'PS.L2-3.9.2', 'PE.L2-3.10.1', 'PE.L2-3.10.2', 'RA.L2-3.11.2',
  'CA.L2-3.12.1', 'CA.L2-3.12.3', 'SC.L2-3.13.1', 'SC.L2-3.13.2', 'SC.L2-3.13.5', 'SC.L2-3.13.6', 'SC.L2-3.13.15',
  'SI.L2-3.14.1', 'SI.L2-3.14.2', 'SI.L2-3.14.3', 'SI.L2-3.14.4', 'SI.L2-3.14.6',
];
// 32 CFR 170.24(c)(2)(i)(B)(2): the 3-point rows.
const THREE = [
  'AC.L2-3.1.5', 'AC.L2-3.1.19', 'AU.L2-3.3.2', 'MA.L2-3.7.1', 'MA.L2-3.7.4', 'MP.L2-3.8.1', 'MP.L2-3.8.2',
  'MP.L2-3.8.8', 'PS.L2-3.9.1', 'RA.L2-3.11.1', 'CA.L2-3.12.2', 'SC.L2-3.13.8', 'SI.L2-3.14.5', 'SI.L2-3.14.7',
];
// 32 CFR 170.21(a)(2)(iii): never on a plan of action.
const NEVER_ON_PLAN = ['AC.L2-3.1.20', 'AC.L2-3.1.22', 'CA.L2-3.12.4', 'PE.L2-3.10.3', 'PE.L2-3.10.4', 'PE.L2-3.10.5'];

const num = (id: string) => id.slice(id.indexOf('-') + 1).split('.').map(Number);
const sorted = (xs: string[]) => [...xs].sort();

describe('requirement table', () => {
  it('[170.14(c)(4)] has 110 rows with unique, well-formed IDs', () => {
    expect(table).toHaveLength(110);
    expect(new Set(ids).size).toBe(110);
    for (const id of ids) expect(id).toMatch(/^(AC|AT|AU|CM|IA|IR|MA|MP|PS|PE|RA|CA|SC|SI)\.L2-3\.\d+\.\d+$/);
  });

  it('[ours] normalizes the eCFR hyphen spelling of IA-L2-3.5.1 and IA-L2-3.5.2 to dot form', () => {
    expect(ids.some((id) => /^[A-Z]{2}-L2/.test(id))).toBe(false);
    expect(byId.has('IA.L2-3.5.1')).toBe(true);
    expect(byId.has('IA.L2-3.5.2')).toBe(true);
  });

  it('[170.24(c)(2)(i)(B)(1)] has exactly the 42 five-point rows', () => {
    const got = table.filter((r) => r.points === 5 && !r.partialKind).map((r) => r.id);
    expect(got).toHaveLength(42);
    expect(sorted(got)).toEqual(sorted(FIVE));
  });

  it('[170.24(c)(2)(i)(B)(2)] has exactly the 14 three-point rows', () => {
    const got = table.filter((r) => r.points === 3).map((r) => r.id);
    expect(got).toHaveLength(14);
    expect(sorted(got)).toEqual(sorted(THREE));
  });

  it('[170.24(c)(2)(i)(B)(4)] has exactly two partial-credit rows, stored at 5 points', () => {
    const got = table.filter((r) => r.partialKind).map((r) => [r.id, r.partialKind, r.points]);
    expect(got).toEqual([
      ['IA.L2-3.5.3', 'mfa_remote_privileged', 5],
      ['SC.L2-3.13.11', 'encryption_not_fips', 5],
    ]);
  });

  it('[170.24(c)(2)(i)(B)(5)] the system security plan is the only gate and carries no points', () => {
    const gates = table.filter((r) => r.gate);
    expect(gates.map((r) => [r.id, r.gate, r.points])).toEqual([['CA.L2-3.12.4', 'ssp', 0]]);
  });

  it('[170.24(c)(2)(i)(B)(3)] every other row is worth 1 point', () => {
    const ones = table.filter((r) => r.points === 1);
    expect(ones).toHaveLength(51);
    expect(table.every((r) => [0, 1, 3, 5].includes(r.points))).toBe(true);
  });

  it('[170.24(c)(2)] the sum of the maximum costs is 313', () => {
    expect(table.reduce((s, r) => s + r.points, 0)).toBe(313);
  });

  it('[170.21(a)(2)(iii)] exactly six rows can never be on a fix plan', () => {
    expect(sorted(table.filter((r) => r.neverOnPlan).map((r) => r.id))).toEqual(sorted(NEVER_ON_PLAN));
    expect(table.every((r) => typeof r.neverOnPlan === 'boolean')).toBe(true);
  });

  it('[ours] partialKind and gate keys appear only on their rows, never as null', () => {
    for (const r of table) {
      if (!['IA.L2-3.5.3', 'SC.L2-3.13.11'].includes(r.id)) expect('partialKind' in r).toBe(false);
      if (r.id !== 'CA.L2-3.12.4') expect('gate' in r).toBe(false);
    }
  });

  it('[ours] families appear in the fixed order, rows sorted by number within a family', () => {
    const famSeq = table.map((r) => r.family).filter((f, i, a) => i === 0 || a[i - 1] !== f);
    expect(famSeq).toEqual(FAMILY_ORDER);
    const key = (id: string) => { const [, c = 0, n = 0] = num(id); return c * 1000 + n; };
    table.forEach((r, i) => {
      const prev = table[i - 1];
      if (prev && prev.family === r.family) expect(key(prev.id)).toBeLessThan(key(r.id));
    });
  });

  it('[ours] the ID prefix equals the family, and each family has one family name', () => {
    const names = new Map<string, Set<string>>();
    for (const r of table) {
      expect(r.id.slice(0, 2)).toBe(r.family);
      names.set(r.family, (names.get(r.family) ?? new Set()).add(r.familyName));
    }
    for (const set of names.values()) expect(set.size).toBe(1);
    expect([...names.get('PE')!]).toEqual(['Physical Protection']);
    expect([...names.get('CA')!]).toEqual(['Security Assessment']);
  });

  it('[ours] statements and short names are non-empty single-spaced text with no footnote markers', () => {
    for (const r of table) {
      for (const s of [r.statement, r.shortName]) {
        expect(s.trim().length).toBeGreaterThan(0);
        expect(s).not.toMatch(/\s{2,}|\n/);
        expect(s).not.toMatch(/\[\d+\]/);
      }
      expect(r.shortName).not.toMatch(/CUI Data/);
    }
    expect(byId.get('PE.L2-3.10.3')!.shortName).toBe('Escort Visitors');
    expect(byId.get('PE.L2-3.10.3')!.statement).toBe('Escort visitors and monitor visitor activity.');
  });

  it('[ours] plain names are sentence case, short, with no trailing period or banned words', () => {
    for (const r of table) {
      expect(r.plainName).toMatch(/^[A-Z]/);
      expect(r.plainName).not.toMatch(/\.$/);
      expect(r.plainName.split(' ').length).toBeLessThanOrEqual(7);
      expect(r.plainName).not.toMatch(/CMMC|POA&M/);
    }
    expect(byId.get('IA.L2-3.5.3')!.plainName).toBe('Multi-factor sign-in');
    expect(byId.get('PE.L2-3.10.3')!.plainName).toBe('Escort visitors');
  });

  it('[ours] the sample company plain names match the design table', () => {
    const expected: Record<string, string> = {
      'AU.L2-3.3.1': 'Audit records',
      'IR.L2-3.6.1': 'Incident handling',
      'SC.L2-3.13.11': 'FIPS-validated encryption',
      'AC.L2-3.1.8': 'Limit failed sign-in attempts',
      'AC.L2-3.1.9': 'Privacy and security notices',
      'AC.L2-3.1.10': 'Session lock',
      'AU.L2-3.3.4': 'Alert on audit logging failure',
      'CM.L2-3.4.9': 'User-installed software',
      'IA.L2-3.5.6': 'Disable inactive accounts',
      'MP.L2-3.8.4': 'Mark media',
      'AC.L2-3.1.1': 'Limit system access to authorized users',
    };
    for (const [id, name] of Object.entries(expected)) expect(byId.get(id)!.plainName).toBe(name);
  });

  it('[ours] the citation record cites every source with a hash and has no cross-check mismatches', () => {
    expect(sources.sources.map((s) => s.id)).toEqual(
      expect.arrayContaining(['ecfr-170.24', 'ecfr-170.21', 'nist-sp800-171r2', 'dod-assessment-methodology']),
    );
    for (const s of sources.sources) {
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
    for (const c of sources.crossChecks) expect(c.mismatches).toEqual([]);
  });
});
