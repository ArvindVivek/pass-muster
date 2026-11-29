// Build step: runs the rule tests (test/engine, test/skill) and writes
// src/generated/rule-tests.json, which the "Check the math" tab shows as is.
// The section in each test name's leading brackets becomes its ruleRef:
// "[170.21(a)(2)(i)] blocks a plan below 88" -> ruleRef "32 CFR 170.21(a)(2)(i)", "[ours] ..." -> "Our rule".
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const outDir = join(root, 'src', 'generated');
const rawPath = join(outDir, 'vitest-raw.json');
const outPath = join(outDir, 'rule-tests.json');
const dirs = ['test/engine', 'test/skill'].filter((d) => existsSync(join(root, d)));

mkdirSync(outDir, { recursive: true });

let results = [];
if (dirs.length > 0) {
  try {
    execFileSync(process.execPath, [join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--project', 'core',
      '--reporter=json', `--outputFile=${rawPath}`, '--passWithNoTests', ...dirs], { cwd: root, stdio: 'ignore' });
  } catch {
    // A failing rule test still writes the JSON; the report shows it as failed and the gate's own
    // `npm run test` step is what fails the build.
  }
  const raw = JSON.parse(readFileSync(rawPath, 'utf8'));
  rmSync(rawPath, { force: true });
  results = raw.testResults.flatMap((file) => file.assertionResults);
}

export function ruleRefOf(name) {
  const m = /^\[([^\]]+)\]/.exec(name);
  if (!m) return 'Unlabeled';
  const tag = m[1].trim();
  if (tag === 'ours') return 'Our rule';
  if (/^\d{3}\.\d/.test(tag)) return `32 CFR ${tag}`;
  return tag;
}

const tests = results.map((r) => {
  const name = r.title;
  return { name, ruleRef: ruleRefOf(name), passed: r.status === 'passed' };
});
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const report = {
  builtAt: new Date().toISOString(),
  version: pkg.version,
  passed: tests.filter((t) => t.passed).length,
  total: tests.length,
  tests,
};
writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
console.log(`rule-test-report: ${report.passed}/${report.total} rule tests passed -> src/generated/rule-tests.json`);
