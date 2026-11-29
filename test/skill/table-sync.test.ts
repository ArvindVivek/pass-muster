// The skill's requirements.json is written only by scripts/sync-skill-table.mjs from the engine
// table, so the two cannot drift. This test fails if they differ.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { requirements } from '../../src/engine';
import { NEVER_ON_PLAN } from '../../src/engine/rules';

const root = (p: string): string => fileURLToPath(new URL(`../../${p}`, import.meta.url));

interface SkillRow { id: string; family: string; shortName: string; plainName: string; points: number; partialKind?: string; neverOnPlan: boolean }
const rows = JSON.parse(readFileSync(root('skill/pass-muster/requirements.json'), 'utf8')) as SkillRow[];

describe('the skill requirement table', () => {
  it('[ours] matches what the sync script would write (--check exits 0)', () => {
    const r = spawnSync(process.execPath, [root('scripts/sync-skill-table.mjs'), '--check'], { encoding: 'utf8' });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  it('[170.24(c)(2)] has 110 rows that agree with the engine on ID, points and partial credit', () => {
    expect(rows).toHaveLength(110);
    const engine = requirements();
    expect(rows.map((r) => [r.id, r.points, r.partialKind ?? null])).toEqual(engine.map((r) => [r.id, r.points, r.partialKind ?? null]));
  });

  it('[170.21(a)(2)(iii)] flags exactly the six never-on-plan IDs', () => {
    expect(rows.filter((r) => r.neverOnPlan).map((r) => r.id).sort()).toEqual([...NEVER_ON_PLAN].sort());
  });

  it('[ours] SKILL.md is under 500 lines and carries the front-matter name', () => {
    const md = readFileSync(root('skill/pass-muster/SKILL.md'), 'utf8');
    expect(md.split('\n').length).toBeLessThan(500);
    expect(md.startsWith('---\nname: pass-muster-800-171\n')).toBe(true);
  });

  it('[170.24(c)(2)] every "ID (points)" in SKILL.md matches the engine table, and the change table has 20 rows', () => {
    const md = readFileSync(root('skill/pass-muster/SKILL.md'), 'utf8');
    const points = new Map(requirements().map((r) => [r.id, r.points]));
    const cited = [...md.matchAll(/([A-Z]{2}\.L2-3\.\d+\.\d+) \((\d)\)/g)];
    expect(cited.length).toBeGreaterThan(40);
    for (const [, id, n] of cited) expect(points.get(id!), id).toBe(Number(n));
    const changeRows = md.split('## 5.')[1]!.split('## 6.')[0]!.split('\n').filter((l) => /^\| \d+ \|/.test(l));
    expect(changeRows).toHaveLength(20);
    for (const id of ['IA.L2-3.5.3', 'AU.L2-3.3.1', 'AU.L2-3.3.4', 'SC.L2-3.13.11', 'SC.L2-3.13.8', 'SC.L2-3.13.1', 'SC.L2-3.13.6']) {
      expect(changeRows.some((l) => l.includes(id)), id).toBe(true);
    }
  });

  it('[ours] SKILL.md names the what-if tool fallback and the limits line', () => {
    const md = readFileSync(root('skill/pass-muster/SKILL.md'), 'utf8');
    expect(md).toContain('If the Pass Muster app is installed, call its what-if tool instead of computing by hand.');
    expect(md).toContain('A working aid, not legal advice. The Affirming Official decides.');
  });
});
