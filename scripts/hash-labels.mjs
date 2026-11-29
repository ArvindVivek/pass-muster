// Hashes the frozen labels of the evidence eval set so a silent label change fails the gate.
// Canonical form: JSON.stringify of [{ id, label }] sorted by id, then SHA-256 hex.
//   node scripts/hash-labels.mjs           prints the hash
//   node scripts/hash-labels.mjs --write   writes eval/labels.sha256
//   node scripts/hash-labels.mjs --check   exits 1 on a mismatch or a missing file
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SET_URL = new URL('../eval/co-evidence-40.json', import.meta.url);
const HASH_URL = new URL('../eval/labels.sha256', import.meta.url);

function hashLabels(items) {
  const canonical = items
    .map(({ id, label }) => ({ id, label }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

const hash = hashLabels(JSON.parse(readFileSync(fileURLToPath(SET_URL), 'utf8')));
const mode = process.argv[2];

if (mode === '--write') {
  writeFileSync(fileURLToPath(HASH_URL), `${hash}\n`);
  console.log(hash);
} else if (mode === '--check') {
  const hashPath = fileURLToPath(HASH_URL);
  if (!existsSync(hashPath)) {
    console.error('eval/labels.sha256 is missing. Run: node scripts/hash-labels.mjs --write');
    process.exit(1);
  }
  const stored = readFileSync(hashPath, 'utf8').trim();
  if (stored !== hash) {
    console.error(`Label hash mismatch: stored ${stored}, computed ${hash}. The eval labels changed.`);
    process.exit(1);
  }
  console.log('OK');
} else {
  console.log(hash);
}
