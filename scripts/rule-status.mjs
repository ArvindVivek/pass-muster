// Kill-gate step 1 (docs/build-plan.md section 1): has 32 CFR part 170 changed?
// Reads the eCFR versions API and prints every amendment date. Exits 1 if any date is not
// 2024-12-16, the only version since the rule took effect. A failure stops the entry: report to Main.
// Usage: npm run rules:status   (needs network; read-only)

const URL_VERSIONS = 'https://www.ecfr.gov/api/versioner/v1/versions/title-32.json?part=170';
// The only expected amendment date: the final rule (89 FR 83092) took effect on Dec 16, 2024.
const EXPECTED = '2024-12-16';

async function main() {
  const res = await fetch(URL_VERSIONS, { headers: { 'User-Agent': 'pass-muster-killgate', Accept: 'application/json' } });
  if (!res.ok) {
    console.error(`rules:status: eCFR answered ${res.status} ${res.statusText}`);
    process.exit(2);
  }
  const body = await res.json();
  const versions = Array.isArray(body.content_versions) ? body.content_versions : [];
  const dates = [...new Set(versions.map((v) => v.amendment_date).filter(Boolean))].sort();
  const sections = new Set(versions.map((v) => v.identifier).filter(Boolean));
  console.log(`eCFR part 170: ${versions.length} section versions across ${sections.size} sections`);
  console.log(`Amendment dates: ${dates.join(', ') || '(none)'}`);
  const other = dates.filter((d) => d !== EXPECTED);
  if (dates.length === 0 || other.length > 0) {
    console.log(`FAIL: part 170 shows ${other.length ? `new amendment dates (${other.join(', ')})` : 'no versions'}. Stop and report to Main.`);
    process.exit(1);
  }
  console.log(`PASS: the only amendment date is ${EXPECTED}. Set RULES_CHECKED_ON in src/engine/rules.ts to today.`);
}

main().catch((err) => {
  console.error('rules:status failed:', err instanceof Error ? err.message : err);
  process.exit(2);
});
