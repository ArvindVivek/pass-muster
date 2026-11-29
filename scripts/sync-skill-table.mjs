// Writes skill/pass-muster/requirements.json from the engine table, so the skill's copy can never
// drift from src/engine/data/requirements.json. `--check` writes nothing and exits 1 if the file
// on disk differs from what this script would write. No dependencies.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SOURCE = fileURLToPath(new URL('../src/engine/data/requirements.json', import.meta.url));
const TARGET = fileURLToPath(new URL('../skill/pass-muster/requirements.json', import.meta.url));

/** 32 CFR 170.21(a)(2)(iii): used only if a source row lacks its own neverOnPlan flag. */
const NEVER_ON_PLAN = ['AC.L2-3.1.20', 'AC.L2-3.1.22', 'CA.L2-3.12.4', 'PE.L2-3.10.3', 'PE.L2-3.10.4', 'PE.L2-3.10.5'];

/** The skill's row: the fields an agent needs to score, with the long statement left out. */
export function toSkillRow(row) {
  const out = { id: row.id, family: row.family, shortName: row.shortName, plainName: row.plainName, points: row.points };
  if (row.partialKind) out.partialKind = row.partialKind;
  out.neverOnPlan = typeof row.neverOnPlan === 'boolean' ? row.neverOnPlan : NEVER_ON_PLAN.includes(row.id);
  return out;
}

export function renderSkillTable(sourceRows) {
  return `${JSON.stringify(sourceRows.map(toSkillRow), null, 2)}\n`;
}

const expected = renderSkillTable(JSON.parse(readFileSync(SOURCE, 'utf8')));

if (process.argv.includes('--check')) {
  let actual = null;
  try {
    actual = readFileSync(TARGET, 'utf8');
  } catch {
    actual = null;
  }
  if (actual !== expected) {
    console.error('skill/pass-muster/requirements.json is out of date. Run: npm run sync-skill-table');
    process.exit(1);
  }
  console.log('skill/pass-muster/requirements.json matches the engine table.');
} else {
  writeFileSync(TARGET, expected);
  console.log('Wrote skill/pass-muster/requirements.json.');
}
