// Kill-gate step 2 (docs/build-plan.md section 1): is anyone else in Codegeist 2026 building a
// government scoring method or plan-eligibility rule? Runs one GitHub repository search per term
// through the `gh` CLI and prints the counts and every hit. It never fails: a person reads the hits.
// Usage: npm run crowding   (needs `gh auth login`; read-only)
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const BASE = 'codegeist 2026 in:name,description,readme created:>2026-10-01';
const TERMS = ['cmmc', 'poam', 'sprs', '800-171', '"defense contractor"', '"self-assessment"', 'fedramp', 'dfars', 'nist', 'defense'];
// The search API allows about 10 unauthenticated or 30 authenticated calls a minute; 8 s keeps
// ten calls well under either limit.
const PAUSE_MS = 8000;

function search(term) {
  const q = `${BASE} ${term}`;
  const out = execFileSync('gh', ['api', '-X', 'GET', 'search/repositories', '-f', `q=${q}`, '-f', 'per_page=100'], { encoding: 'utf8' });
  const body = JSON.parse(out);
  return { total: body.total_count ?? 0, names: (body.items ?? []).map((i) => i.full_name) };
}

async function main() {
  const all = new Set();
  const rows = [];
  for (const [i, term] of TERMS.entries()) {
    if (i > 0) await sleep(PAUSE_MS);
    try {
      const r = search(term);
      r.names.forEach((n) => all.add(n));
      rows.push({ term, total: r.total, names: r.names });
      console.log(`${term.padEnd(20)} ${String(r.total).padStart(4)}  ${r.names.join(', ')}`);
    } catch (err) {
      rows.push({ term, total: null, names: [] });
      console.log(`${term.padEnd(20)} error: ${err instanceof Error ? err.message.split('\n')[0] : err}`);
    }
  }
  console.log(`\nUnique repos across all terms: ${all.size}`);
  for (const name of [...all].sort()) console.log(`  https://github.com/${name}`);
  console.log('\nRead every hit by hand. Pass: none uses a government scoring method or plan-eligibility rule.');
}

main();
