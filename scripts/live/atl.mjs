// Live-check helper: one REST call to the build site as the owner, for counting what the app
// wrote (work items, pages) and for moving a work item, the way a person would in Jira.
// Usage: node scripts/live/atl.mjs <METHOD> <path> [json-body]
// Credentials come from the hackathon kit's .env and are never printed.
import { readFileSync } from 'node:fs';

// PM_SITE=https://<other>.atlassian.net sends the call to another site.
const SITE = process.env.PM_SITE ?? 'https://cg26-build.atlassian.net';
const ENV_FILE = '/Users/arvind/Documents/Hackathons/hackathon-kit/.env';

function readEnv() {
  const out = {};
  for (const line of readFileSync(ENV_FILE, 'utf8').split('\n')) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
  return out;
}

const [method = 'GET', path = '/rest/api/3/myself', body] = process.argv.slice(2);
const env = readEnv();
const auth = Buffer.from(`${env.FORGE_EMAIL}:${env.FORGE_API_TOKEN}`).toString('base64');
const res = await fetch(SITE + path, {
  method,
  headers: { Authorization: `Basic ${auth}`, Accept: 'application/json', 'Content-Type': 'application/json' },
  body,
});
const text = await res.text();
console.log(`HTTP ${res.status}`);
console.log(text.slice(0, 20000));
