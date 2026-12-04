# Pass Muster: build plan

**This file is the source of truth.** If it disagrees with [design.md](design.md), [CLAUDE.md](../CLAUDE.md) or an agent brief, this file wins; fix the other file in the same change. Contracts are in design.md and are pasted into briefs, never paraphrased.

- **Dates:** all in 2026 unless noted.
  - Today is Nov 28.
  - The deadline is **Dec 22, 12:00 pm PT**.
  - Judging runs Jan 5 to Feb 3, 2027.
- **Criteria:** five, at 20% each. Ties break in this order: Technological implementation, Design, Potential impact, Innovation, Presentation.
- **Portfolio slot:** Pass Muster is rank 3 of the must-ship three. If Day Zero slips, Pass Muster loses days first, and it follows the cut list in section 10.

---

## 1. Milestones

| Date | Milestone | Done when | Kill gate or spike |
| --- | --- | --- | --- |
| Nov 29–30 | **W0: seams and scaffold** | `npm run gate:local` passes on an empty engine stub (0 tests is a failure; one smoke test must run) | |
| **Dec 1** | **Kill gate, build day, owner unlock** | Steps 1 and 2 re-run with `npm run rules:status` and `npm run crowding`, results written into the README. The primary Revision 3 deviation memo is read and its result recorded beside KG1. The owner unlock (U0 to U6, the portfolio's shared date) is done, and spikes Q3 and C3 are answered on the demo site | **KG1, KG2, Q3, C3. If step 1 fails (part 170 amended), stop and report to Main. If the unlock is not done by Dec 1 18:00, Q3 and C3 move to the first unlock day and every later spike date moves with them** |
| Dec 1–2 | **W1: engine and eval set** | Acceptance check 2 green; the 40-pair set frozen with its hash | |
| Dec 2–4 | **W1b: skill and offline AI, plus three small spikes** | Check 3 green; paper test run. C1 on Dec 2, C2 on Dec 3, C4 on Dec 4 (throwaway spike apps; they do not need the kit) | **KG3, the paper test (needs the Claude key, owner unlock U7). C1, C2, C4** |
| Dec 4 | **Storyboard check** | Fable advisor reads `video-script.md` against Day Zero's script; README updated | **KG4 on the real scripts** |
| Dec 5 | **Kit sync** | `npm run sync-kit` pulls the tagged kit; `npm run kit:check` and the gate pass with kit tests | Stop if the kit tag is not ready: see risk R9 |
| Dec 6 | **W2: store and seeder** | Check 5 on the dev site | |
| Dec 7–9 | **W3: app core** | Checks 6, 7, 8, 9, 10 and 14 on the dev site | |
| Dec 10 | **FT run 1: first fresh-site test** | Section 6 on two brand-new sites, with and without Confluence. Checks 15 and 16, plus every check already built. Results in `docs/fresh-site-test.md` | |
| Dec 10–11 | **W4: bonus surface and proof page** | Checks 11, 12 and 13 | |
| **Dec 11** | **Checkpoint** | All 16 checks listed with status, including the FT run 1 result. Fable advisor review of the live Board (screenshots, light and dark). Go or cut decision using section 10 | |
| Dec 12 | **W5: fixes from FT run 1, then polish** | FT run 1 fix list empty; P starts | |
| Dec 13 | **FT run 2: second fresh-site test** | Section 6 again on two more brand-new sites, now with W4 in (checks 11 to 13 on a fresh site). The eval run for the video and the submission | |
| Dec 14 | **Buffer** | Fix list from FT run 2 empty. **KG1 re-run.** A failure drops the entry. Video voice chosen | **KG1 re-run** |
| Dec 15–19 | **Video** | Recorded on a site seeded that day. Fallback clips of `what_if` from Rovo and from an outside MCP client | |
| Dec 20–21 | **Submit** | Devpost form filled from `submission-form.md`. Skill repo public. Install link tested from a logged-out browser | |
| Dec 22 | **Deadline 12:00 pm PT** | Submitted by Dec 21. Dec 22 is not a work day | |

### Kill gate (four steps, results in the README)
1. **Rule status.**
   - `npm run rules:status` reads `https://www.ecfr.gov/api/versioner/v1/versions/title-32.json?part=170` and prints every amendment date. Pass: the only date is 2024-12-16.
   - Also search for any public task force report or a new class deviation: a web search for `"32 CFR part 170" amendment` and `"CMMC" "class deviation" 2026`, read-only.
   - **On Dec 1, read the primary Revision 3 memo** (class deviation 2026-O0025, Revision 3, Sept 3, 2026) with this step, not later. Start at the DPAP class deviations index on `acq.osd.mil` (`/dpap/dars/classdev/`). On Nov 28 the guessed Rev 3 PDF paths there returned 404; Rev 1 is at `.../DFARS_RFO/Part-240/2026-O0025_Rev_1_TAB_A_Deviation_Memo_Part_240.pdf`, and a signed Rev 2 copy is posted by thecgp.org. Pass: the primary text keeps the pause on outside assessments and leaves the 800-171 duty and the 252.204-7021(d)(5) closeout duty in place. Record the URL and the quoted sentence in the README beside KG1, and drop "reported by" from every doc. If the primary text is not public on Dec 1, record that, keep "reported by", and look again on Dec 14 with the KG1 re-run.
   - Then set `RULES_CHECKED_ON` in `src/engine/rules.ts` to the run date, and record the result in the README.
2. **Crowding.**
   - `npm run crowding` runs a GitHub search of Codegeist 2026 repos (`codegeist 2026` in name, description or readme, created since Oct 1) for the terms `cmmc`, `poam`, `sprs`, `800-171`, `"defense contractor"`, `"self-assessment"`, `fedramp`, `dfars`, `nist` and `defense`.
   - Pass: no repo uses a government scoring method or plan-eligibility rule. Any hit is read by hand.
3. **Paper test.** Run `npx tsx scripts/paper-test.ts` on `eval/paper-test-10.json`. Pass: at most 1 wrong of 10, and 0 Off topic called On topic.
   - Fail once: fix the prompt and run again.
   - Fail twice: cut Partly and run the 2-class test.
   - Fail on 2 classes: ship the code flags only, and say so in the submission.
4. **Storyboard.** Pass Muster's first 40 seconds, layout and closing line differ from Day Zero's in each of the 4 rows of design.md section 13 (opener, surface, proof page, closing beat).

### Spikes (Dec 1 to 4, on the demo site, in `spikes/`, never shipped)
Q3 and C3 run on the first unlock day (Dec 1), because Q3 decides the MCP bonus and C3 decides `propose-evidence`. C1 runs on Dec 2, C2 on Dec 3 and C4 on Dec 4. All five are throwaway apps with no kit import, so none waits for the Dec 5 kit sync.


| # | Question | How | Pass | If no |
| --- | --- | --- | --- | --- |
| Q3 | Can an admin turn on outside `rovo:mcp` access unaided, and does an outside client connect? | Deploy `spikes/mcp-hello` (one GET action, one `rovo:mcp`). Turn it on in Connected apps. Connect Claude Code with `claude mcp add --transport http pass-muster-spike https://mcp.atlassian.com/forge/<APP_ID>`. Time each step | Connected and tool listed in under 10 minutes, with no support ticket | MCP is a recorded demo plus setup steps. The Rovo agent carries the live `what_if` |
| C1 | Does `avi:jira:updated:issue` carry the status change? | `spikes/event-probe` logs `event.changelog` and `event.issue.fields.status` on a move to Done | `changelog.items` has `field: 'status'` | The trigger fetches the issue `asApp()`. Recheck stays the demo path either way |
| C2 | Which draft signal is real? | Create a Confluence draft, a published page titled "DRAFT ...", and a page with the label `draft`. Read each with `GET /wiki/api/v2/pages/{id}?body-format=storage` using the declared scopes | One rule for Confluence and one for Jira, written in `spikes/RESULTS.md` | The flag is "title starts with DRAFT", stated as such in the UI |
| C3 | Does a `CREATE` action work through `rovo:mcp`? | Add one `actionVerb: CREATE` action to `mcp-hello`, then call it from the outside client and from Rovo | It runs, and the client shows a confirm step | Do not build `propose-evidence` |
| C4 | Can the Custom UI iframe print and download? | In `spikes/print-probe`, a button calls `window.print()`, and another makes a Blob CSV with `<a download>` | Both work in Chrome and Safari | Print: use `@forge/bridge` `router.open` to a print view, or say "Use your browser's print". CSV: a read-only text box with **Copy** |

Every spike result goes in `spikes/RESULTS.md` with the date, what was tried and the answer. F0 updates design.md the same day.

---

## 2. Waves and agents

| Wave | Dates | Packages (in parallel) | Gate after the wave |
| --- | --- | --- | --- |
| W0 | Nov 29–30 | F0 (main session), A0 | `gate:local` |
| W1 | Dec 1–2 | E1, then E2 (E2 starts once E1's table is in), V1, KG; SP (Q3 and C3 on Dec 1, C1 on Dec 2) | `gate:local`; check 2; Q3 and C3 recorded |
| W1b | Dec 2–4 | S1, A3a; SP continues (C2 on Dec 3, C4 on Dec 4) | `gate:local`; check 3; KG3; all five spikes recorded |
| Kit | Dec 5 | F0 runs `sync-kit` | `gate:local` (includes `kit:check`) |
| W2 | Dec 6 | A1, A5 | `gate`; check 5 |
| W3 | Dec 7–9 | A2, A3b, U1, U2 | `gate`; checks 6–10, 14 |
| FT1 | Dec 10 | FT (run 1, beside W4) | checks 15–16 on fresh sites; result ready for the Dec 11 checkpoint |
| W4 | Dec 10–11 | A4, A6, U3 | `gate`; checks 11–13 |
| W5 | Dec 12–13 | Fixes from FT run 1, P, then FT (run 2, Dec 13) | `gate`; checks 11–16 on fresh sites |

**Model tiers.**
- **Fable** is used sparingly and only where taste decides:
  - the main session (F0, integration and reviews);
  - U2, the Board hero;
  - P, the final polish;
  - two advisor reviews (Dec 4 storyboard, Dec 11 live Board).
- **Opus 5.5 at high effort** does hard logic: E2, SP, A1, A2, A3a, A3b, A4.
- **Sonnet** does routine work: E1, S1, V1, A5, A6, U1, U3, FT.
- **Haiku** does mechanical work: A0, KG.

**Rules for every wave.**
- The main session freezes contracts in W0, before any agent starts.
- Agents own disjoint files. An agent that needs a file it does not own reports the need and does not edit it.
- The main session wires the seams: `manifest.yml`, `src/index.ts`, `src/jobs/register.ts`, `src/contracts.ts`, `static/co-home/src/lib/api.ts`, `static/co-home/src/theme.ts`.
- The full gate runs after each wave, with real numbers, before the next wave starts.
- If an agent is cut off, read its partial work and reconcile before starting anything new.

### Brief template (every agent brief uses it)
```
GOAL: <one sentence>
YOU OWN (create or edit only these): <exact paths>
READ ONLY: <exact paths, with line ranges>
CONTRACTS (pasted, frozen; do not change): <the type blocks from design.md sections named below>
DO NOT: edit any other file; edit src/kit/; invent a type or name not in the contract; call AI outside getLlm.
ACCEPTANCE: <exact command(s)> must exit 0; report the real counts (e.g. "47/47 tests").
REPLY: at most 150 words: files written, commands run with their real output counts, anything you needed but did not own.
SHELL RULES:
- Never rm a variable or glob path; use a literal absolute path, or "${D:?}"/...
- No $VAR, $(...) or unquoted globs in the target of rm, mv, cp or a > redirect. Spell the absolute path out.
- No `cd "<dir>" && ...` chains. Use absolute paths, git -C, npm --prefix. One simple command per Bash call.
- Create and edit files only with the Write and Edit tools. No heredoc python, no sed -i, no cat >.
- Never git commit, forge login, forge deploy, forge install, or touch any cloud site unless this brief says the owner unlocked it.
- Node 22 only. `nvm use` does not carry between Bash calls, so call node and npm by the absolute Node 22 path the main session pastes here (for example ~/.nvm/versions/node/v22.<x>/bin/npm).
REPO: /Users/arvind/Documents/Hackathons/Codegeist 2026/pass-muster
```

---

## 3. Work packages

Each package lists: **goal**, **files** (owned), **inputs and contracts**, **tier**, **acceptance**, **depends on**.

### F0: seams and frozen contracts (main session, Fable)
- **Goal:** freeze every shared contract so agents never invent one.
- **Files:**
  - `src/engine/types.ts`, copied exactly from design.md section 3.
  - `src/contracts.ts`, from design.md section 5.
  - `manifest.yml`, from design.md section 2. The `app.rovo` block comes from the Forge docs on the day, then `forge lint` once the CLI is installed.
  - `src/index.ts`, which exports `resolver`, `trigger`, `jobs`, `reaper` and `actions`. Each is a stub that returns "not built" until its package lands.
  - `src/jobs/register.ts`, which names `co.seed`, `co.unseed`, `co.evidence` and `co.eval`.
  - `static/co-home/src/lib/api.ts`: a typed `invoke` wrapper per design.md section 5.
  - `static/co-home/src/theme.ts`: the accent tokens `#3B4CCA` and `#8C9EFF`, plus `view.theme.enable()`.
  - `test/smoke.test.ts`: imports types and asserts one constant.
- **Tier:** main session.
- **Acceptance:** `npm run gate:local` exits 0 with at least 1 test.
- **Depends on:** A0 (runs beside it; F0 merges last).

### A0: scaffold (haiku)
- **Goal:** a repo that builds and tests with no app code.
- **Files:** `package.json`, `tsconfig.json`, `static/co-home/tsconfig.json`, `eslint.config.js`, `vitest.config.ts`, `.gitignore`, `.nvmrc` (contents `22`).
- **Inputs:**
  - **Scripts:**
    - `test`: `vitest run`
    - `typecheck`: `tsc --noEmit -p tsconfig.json && tsc --noEmit -p static/co-home/tsconfig.json`
    - `lint`: `eslint src static/co-home/src test scripts --ignore-pattern src/kit/**`
    - `build`: `npm --prefix static/co-home run build && node scripts/rule-test-report.mjs`. Until A6 lands, the second step is guarded by a file-exists check.
    - `forge:lint`: `forge lint`
    - `gate:local`: `npm run test && npm run typecheck && npm run lint && npm run build`, plus `&& npm run kit:check` once the Dec 5 sync has run (before that, `src/kit/` is empty and the check is left out)
    - `gate`: `npm run gate:local && npm run forge:lint`
    - `sync-kit`: `node ../forge-agent-kit/scripts/sync-kit.mjs --from ../forge-agent-kit --tag v0.1.0`
    - `kit:check`: `node ../forge-agent-kit/scripts/sync-kit.mjs --check`
    - `eval:hash`: `node scripts/hash-labels.mjs --check`
    - `rules:status`: `node scripts/rule-status.mjs`
    - `crowding`: `node scripts/crowding-check.mjs`
  - **Dev dependencies:** `typescript`, `vitest`, `eslint@9`, `typescript-eslint`, `tsx`, `@types/node@22`.
  - **Dependencies:** `@forge/api`, `@forge/resolver`, `@forge/sql`, `@forge/kvs`, `@forge/events`.
  - **UI** (`static/co-home/package.json`): `react@18`, `react-dom@18`, `@forge/bridge`, `@atlaskit/tokens`, `@atlaskit/button`, `@atlaskit/dynamic-table`, `@atlaskit/select`, `@atlaskit/modal-dialog`, `@atlaskit/tabs`, `@atlaskit/lozenge`, `@atlaskit/icon`, `@atlaskit/datetime-picker`, `@atlaskit/popup`, `@atlaskit/flag`, `vite`, `@vitejs/plugin-react`.
  - **No app sync script.** The kit owns the one sync script (`../forge-agent-kit/scripts/sync-kit.mjs`). Pass Muster calls it and never writes its own. It copies the kit's `src/` at tag `v0.1.0` into `src/kit/`, leaving out tests, and writes `src/kit/KIT_VERSION` (the tag, the commit and a hash of each file). `--check` fails if any vendored file differs from its recorded hash. There is no `kit.lock`: the pinned tag lives in the `sync-kit` script line and in `KIT_VERSION`.
  - **Versions:** pin exact versions. Write the dependency lists into `package.json` from `npm view <pkg> version`, run with the Node 22 binary.
- **Tier:** haiku.
- **Acceptance:** `npm install` then `npm run gate:local` (with F0's smoke test) exits 0.
- **Depends on:** none.

### KG: kill-gate scripts (haiku)
- **Goal:** steps 1 and 2 as repeatable scripts.
- **Files:** `scripts/rule-status.mjs`, `scripts/crowding-check.mjs`.
- **Inputs:**
  - **`rule-status.mjs`:**
    - Fetches the eCFR versions URL in section 1, with a generic `User-Agent: pass-muster-killgate`.
    - Prints the unique `amendment_date` values.
    - Exits 1 if any date is not `2024-12-16`.
  - **`crowding-check.mjs`:**
    - Uses `gh api search/repositories` with the query `codegeist 2026 in:name,description,readme created:>2026-10-01` and `<term>`. It sleeps 8 s between calls, because the search API rate-limits.
    - Prints the total, a count per term, and every hit's `full_name`. It never exits 1: a person reads the hits.
- **Tier:** haiku.
- **Acceptance:** both scripts run and print. The output is pasted into the README kill-gate table by the main session.
- **Depends on:** A0.

### E1: requirement table (sonnet)
- **Goal:** the 110 rows, sourced and pinned.
- **Files:** `src/engine/data/requirements.json`, `test/engine/requirements.test.ts`.
- **Inputs:**
  - The `Requirement` type (design.md section 3).
  - The point lists and the never-on-plan list (design.md section 3, "Requirement table").
  - **Sources to fetch, read-only:**
    - The regulation: `https://www.ecfr.gov/current/title-32/subtitle-A/chapter-I/subchapter-G/part-170/subpart-D/section-170.24`.
    - Short names: the DoD CMMC Assessment Guide Level 2 PDF, from `https://dodcio.defense.gov/CMMC/Documentation/`.
    - Statements: NIST SP 800-171 Rev 2, `https://csrc.nist.gov/pubs/sp/800/171/r2/upd1/final`.
  - Never write a name or statement from memory. `plainName` is ours, in sentence case. Use "Multi-factor sign-in" for IA.L2-3.5.3, and keep "Escort visitors" for PE.L2-3.10.3.
- **The test pins:**
  - 110 rows with unique IDs;
  - after normalizing, no ID contains `-L2-` preceded by a hyphenated family (`IA-L2` becomes `IA.L2`);
  - 42 rows at 5 points, 14 at 3, 2 partial, 1 gate and 51 at 1;
  - the sum of maximum costs is 313;
  - exactly the 6 never-on-plan IDs;
  - the 14 families in order.
- **Tier:** sonnet.
- **Acceptance:** `npx vitest run test/engine/requirements.test.ts` passes.
- **Depends on:** F0.

### E2: engine (opus, high effort)
- **Goal:** the pure rule engine.
- **Files:**
  - Source: `src/engine/rules.ts`, `score.ts`, `plan.ts`, `dates.ts`, `path.ts`, `whatIf.ts`, `normalize.ts`, `parseChanges.ts`, `index.ts`.
  - Tests: `test/engine/score.test.ts`, `plan.test.ts`, `dates.test.ts`, `path.test.ts`, `whatIf.test.ts`, `parseChanges.test.ts`, `seeded.test.ts`.
- **Inputs:**
  - design.md section 3 in full: types, functions, the rules table, text templates, the dates and the grammar.
  - The seeded gap table from design.md section 9.
  - No Forge import is allowed in `src/engine/`. A lint rule (`no-restricted-imports` for `@forge/*` in `src/engine/**`) is added to `eslint.config.js` by the main session.
- **Tests** (every name starts with its section in brackets, or `[ours]`). At minimum:
  - **Score:**
    - all met gives 110; all not_met gives −203, labeled as the floor;
    - not_assessed counts as not met;
    - both Met sub-statuses and na count as met;
    - IA at 3 and at 5; SC at 3 and at 5;
    - a partial on a wrong ID is ignored in state;
    - CA.L2-3.12.4 not met costs 0 and sets `reportable: false`.
  - **Plan:**
    - score 87 is not allowed and 88 is (with only 1-point gaps planned);
    - each of the 6 never-on-plan IDs blocks;
    - SC at 3 is allowed and SC at 5 is blocked;
    - IA at 3 is blocked;
    - a gap with no plan item blocks; a plan item with no owner blocks (`ours`);
    - due on the deadline is allowed and warns; deadline + 1 blocks; deadline − 14 does not warn; deadline − 13 warns.
  - **Dates:** across a leap day (`2027-12-15 + 180`), and `daysLeft` is negative once past.
  - **Seeded:** 84 with exactly 3 reasons, then 94 with 2 (text pinned), then 100 allowed; whatIf gives 97, −3, not allowed; shortestPath at 84 gives 4 needed and the 4 mustClose IDs in blocker order.
  - **`parseChanges`:** every alias, every error code, 20 allowed and 21 refused, and `3.5.3` normalized.
  - **Hero edit:** from 84, AC.L2-3.1.1 to not_met gives 79, plus a new `NO_PLAN_ITEM` naming that requirement.
- **Tier:** opus, high effort.
- **Acceptance:** `npx vitest run test/engine` passes with at least 52 tests; `npm run typecheck` and `npm run lint` pass.
- **Depends on:** E1.

### V1: eval set (sonnet, a different model from A3)
- **Goal:** labels frozen before any prompt tuning.
- **Files:** `eval/scenarios.json`, `eval/co-evidence-40.json`, `eval/paper-test-10.json`, `eval/labels.sha256`, `scripts/hash-labels.mjs`, `test/eval/set.test.ts`.
- **Inputs:**
  - The item shape and the mix from design.md section 10 (16 on topic, 12 partly, 12 off topic; 8 adversarial keyword pairs).
  - The paper set from design.md section 7 (4, 3 and 3; 2 adversarial). The paper set uses different requirements from the 40-set where possible, and never repeats an evidence text.
  - Evidence texts are 80 to 300 words, written as a small machine shop would write them. They are fictional, and none mentions Brightline Precision, so the eval does not overlap the seeder.
  - `requirements.json` from E1, which supplies the statements.
  - **`hash-labels.mjs`:** SHA-256 of the canonical JSON of `[{id, label}]` sorted by id. `--write` writes the file; `--check` exits 1 on a mismatch.
- **The test pins:** the counts per label, 40 unique ids, every `reqId` in the table, and the hash matching.
- **Tier:** sonnet.
- **Acceptance:** `npm run eval:hash` exits 0, and `npx vitest run test/eval/set.test.ts` passes.
- **Depends on:** E1.
- **After this package, `eval/*.json` labels are read-only to every agent.**

### S1: standalone skill (sonnet)
- **Goal:** a `SKILL.md` that scores correctly with no app installed.
- **Files:**
  - `skill/pass-muster/SKILL.md`, `skill/pass-muster/requirements.json`, `skill/pass-muster/examples.json`, `skill/pass-muster/LICENSE` (MIT, copyright 2026 Arvind Vivekanandan), `skill/pass-muster/README.md` (install, three lines);
  - `scripts/sync-skill-table.mjs`;
  - `test/skill/examples.test.ts`, `test/skill/table-sync.test.ts`.
- **Inputs:**
  - design.md section 8, "Standalone skill", and the rules table in section 3.
  - The engine public API, which is `src/engine/index.ts` only.
  - The 20-row change-to-requirement table, including: turning off multi-factor sign-in (IA.L2-3.5.3); disabling audit logging (AU.L2-3.3.1, AU.L2-3.3.4); changing TLS or disk encryption (SC.L2-3.13.11, SC.L2-3.13.8); and opening a firewall port (SC.L2-3.13.1, SC.L2-3.13.6).
- **Tier:** sonnet.
- **Acceptance:**
  - `npx vitest run test/skill` passes. The examples test imports only `src/engine` and asserts that no `@forge` module is loaded (`Object.keys(require.cache)` or the Vitest module graph).
  - `SKILL.md` is under 500 lines (`wc -l`).
- **Depends on:** E2.

### A3a: evidence prompt and guard, offline (opus)
- **Goal:** the prompt, the schema, the quote guard and the paper test, all before any site exists.
- **Files:** `src/ai/prompts/evidence.ts`, `src/ai/schema.ts`, `src/ai/quoteGuard.ts`, `scripts/paper-test.ts`, `test/ai/quoteGuard.test.ts`, `test/ai/prompt.test.ts`.
- **Inputs:**
  - From design.md section 7: the prompt sketch, `EVIDENCE_SCHEMA`, the quote-guard rules and the `input_hash` formula.
  - **`paper-test.ts`:**
    - It reads `ANTHROPIC_API_KEY` from the environment only and never prints it.
    - It calls `https://api.anthropic.com/v1/messages` directly with the same shape as the kit adapter: structured outputs through `output_config.format` with the JSON schema, `output_config.effort: 'low'`, and model `claude-haiku-5-5`. Load the `claude-api` skill and check these field names before writing; never use a forced `tool_choice`.
    - It applies the quote guard and prints a 10-row table, the wrong count, and the off-topic-called-on-topic count.
  - **The guard test pins:** curly quotes, collapsed whitespace, NFKC, a quote not in the text becoming off_topic with "No matching quote in the evidence.", and an empty quote allowed only for off_topic.
  - **The prompt test pins:** `promptHash` is stable, and the user block contains `<evidence` and never the account ID.
- **Tier:** opus.
- **Acceptance:** `npx vitest run test/ai` passes. The paper test runs once the owner gives the key (U7), and its output goes in the README.
- **Depends on:** V1 (`paper-test-10.json`).
- **The prompt may be tuned after the paper test, but never against the 40-set.**

### SP: spikes (opus; needs owner unlock U0–U6 on Dec 1)
- **Goal:** answer Q3, C1, C2, C3 and C4 (section 1), in this order: Q3 and C3 on Dec 1 (the first unlock day), C1 on Dec 2, C2 on Dec 3, C4 on Dec 4.
- **Files:** `spikes/mcp-hello/**`, `spikes/event-probe/**`, `spikes/print-probe/**`, `spikes/RESULTS.md`.
- **Inputs:** the spike table in section 1, and the manifest shapes in design.md section 2. The spike apps import nothing from the kit, so they do not wait for the Dec 5 sync.
- **Tier:** opus.
- **Acceptance:** `spikes/RESULTS.md` has five dated answers. The main session then updates design.md (the C2 draft rule and the C4 fallback) and the manifest (`propose-evidence` in or out) on the day each answer lands.
- **Depends on:** the owner unlock (U0 to U6, Dec 1).

### A1: store (opus)
- **Goal:** SQL schema, repository, KVS settings and the state loader.
- **Files:** `src/store/schema.ts`, `src/store/repo.ts`, `src/store/settings.ts`, `src/store/state.ts`, `src/handlers/reaper.ts`, `test/store/repo.test.ts`, `test/store/state.test.ts`, `test/fakes/sql.ts`, `test/fakes/kvs.ts`.
- **Inputs:**
  - The DDL and KVS keys from design.md section 4.
  - `EngineState` from section 3.
  - The kit `reap()` from section 14.
  - **`state.ts`:** `loadEngineState(): Promise<EngineState>` reads `co_req_status` and the open and done `co_plan_item` rows. It is one query per table.
  - **`repo.ts`:**
    - `upsertStatus`, `listStatuses`, `upsertPlanItem` (keyed by `jira_key` when present);
    - `listPlanItems`, `addEvidence`, `removeEvidence`, `listEvidence`;
    - `upsertCheck` (on `uq_check`), `listChecks`;
    - `insertAssessment`, `lastAssessment`;
    - `deleteBySeedTag`.
  - Every SQL statement is parameterized (`sql.prepare(...).bindParams(...)`) and never built by string.
  - The fakes implement only what the repo calls, in memory.
- **Tier:** opus.
- **Acceptance:** `npx vitest run test/store` passes. On the dev site, `forge tunnel` and the migration create all 5 tables (owner-unlocked).
- **Depends on:** F0, the kit sync.

### A5: seeder (sonnet)
- **Goal:** Load and remove the sample company in one click, with the exact numbers.
- **Files:** `src/seed/sampleCompany.ts` (data only), `src/seed/seedJob.ts`, `src/seed/evidenceTexts.ts`, `test/seed/sampleCompany.test.ts`, `test/seed/seedJob.test.ts`.
- **Inputs:**
  - design.md section 9 in full.
  - The kit `ensureProject`, `ensureIssue`, `ensurePage` and `removeAll` (section 14).
  - The repo functions from A1.
  - The job steps from design.md section 2, "Events and jobs".
  - Due dates are relative to the seed day. The Conditional date is **not** set by the seeder; the judge sets it, or the video does.
- **The data test pins:**
  - the engine on the seeded state gives 84 with 3 reasons;
  - the weak points are 9 with AI and 6 without;
  - 96 AI pairs;
  - a full sample check is at most 116,100 tokens and leaves room for two eval runs under the daily cap (`src/ai/budget.ts`; `test/ai/budget.test.ts` recomputes it pair by pair from the page texts);
  - every evidence text is 120 to 250 words;
  - every gap has a plan item with an owner placeholder and a due date.
- **The job test** (with fakes): running twice makes no duplicates, and remove deletes only seed-tagged rows.
- **Tier:** sonnet.
- **Acceptance:** `npx vitest run test/seed` passes. Check 5 on the dev site.
- **Depends on:** A1, E2, the kit.

### A2: resolver, trigger and flows (opus)
- **Goal:** every resolver call in design.md section 5, plus the trigger and Recheck.
- **Files:**
  - `src/handlers/resolver.ts`, `src/handlers/trigger.ts`;
  - `src/services/board.ts`, `confirm.ts`, `jira.ts`, `confluence.ts`, `assessment.ts`, `csv.ts`, `access.ts`, `plan.ts`, `setup.ts`;
  - `test/services/*.test.ts`.
- **Inputs:**
  - design.md sections 4, 5 and 6, and the trigger row of section 2.
  - The C1 and C2 results.
  - The engine API, and the repo API from A1.
  - Evidence weak-list data comes from A3b's `src/services/evidence.ts` (`weakEvidence(state, checks, links)`; signature in A3b). A2 imports it and does not write it.
- **Rules:**
  - Raising a status always goes through `confirm.ts`, which records `context.accountId` and the time.
  - Lowering a status applies at once.
  - `ready_to_confirm` never changes a status.
  - CSV has the injection guard.
  - `access.ts` caches for 60 s.
- **Tests:** permission matrix rows; confirm flow; the trigger with and without a changelog; Recheck with 200 keys; the CSV guard (`=SUM(A1)` becomes `'=SUM(A1)`); save assessment with the snapshot frozen.
- **Tier:** opus.
- **Acceptance:** `npx vitest run test/services` passes. Checks 6, 7 and 14 on the dev site.
- **Depends on:** A1, E2.

### A3b: evidence service and job (opus)
- **Goal:** Check evidence end to end.
- **Files:** `src/ai/checkEvidence.ts`, `src/services/evidence.ts`, `src/jobs/evidenceJob.ts`, `test/ai/checkEvidence.test.ts`, `test/services/evidence.test.ts`.
- **Inputs:**
  - design.md sections 4 ("Weak evidence") and 7.
  - The kit `getLlm`, `defineJob` and `LlmResult`.
  - A3a's prompt and guard. A2's `confluence.ts` and `jira.ts` text fetchers, which A3b imports and does not write: `getPageText(id): Promise<{ title; status; labels; text }>` and `getIssueText(key)`.
- **Exports:** `export function weakEvidence(rows: { req: Requirement; status: Status }[], links: EvidenceLink[], checks: EvidenceCheck[]): { points: number; items: { reqId: string; points: number; why: string }[] }`.
- **The job:** lists the pairs, applies the code flags, runs 4 in parallel with 12 per step, and upserts the checks. `MAX_PAIRS_PER_RUN = 120`, with a comment saying why.
- **Tests** (with a fake `LlmProvider`):
  - the cache hit makes no call;
  - `cap_reached` keeps the flags;
  - `refused` sets failed;
  - the guard overrides a fabricated quote;
  - drafts skip AI;
  - URL links are never fetched.
- **Tier:** opus.
- **Acceptance:** `npx vitest run test/ai test/services/evidence.test.ts` passes. Checks 8, 9 and 10 on the dev site.
- **Depends on:** A3a, A1, the kit; A2's fetchers (A2 lands `confluence.ts` and `jira.ts` first, on day 1 of W3).

### U1: shell, Plan and Setup tabs (sonnet)
- **Goal:** the app frame and two plain tabs.
- **Files:**
  - `static/co-home/index.html`, `static/co-home/vite.config.ts`, `static/co-home/package.json`;
  - `static/co-home/src/main.tsx`, `static/co-home/src/App.tsx`;
  - `static/co-home/src/tabs/PlanTab.tsx`, `static/co-home/src/tabs/SetupTab.tsx`;
  - `static/co-home/src/print.css`;
  - `static/co-home/src/components/Glossary.tsx`, `static/co-home/src/components/JudgeGuide.tsx`.
- **Inputs:**
  - design.md section 1: Plan, Setup, states and copy rules.
  - `PlanView` and `SetupView` (section 5).
  - The kit UI parts.
  - `api.ts` and `theme.ts` from F0, read-only.
  - The C4 result for print and CSV.
  - The judge guide text from section 9 of this file.
- **Tier:** sonnet.
- **Acceptance:**
  - `npm run build` passes.
  - Screenshots of Plan and Setup in light and dark from the dev site (`forge tunnel`), each saved to `docs/shots/` and judged honestly in the reply.
  - Print preview on Letter paper shows the signer line.
- **Depends on:** F0, the kit.

### U2: Board hero (fable)
- **Goal:** the screen that wins Design and the first 40 seconds of the video.
- **Files:** `static/co-home/src/tabs/BoardTab.tsx`, and in `static/co-home/src/components/`: `ScoreHero.tsx`, `PlanVerdict.tsx`, `ShortestPath.tsx`, `WeakEvidence.tsx`, `RequirementList.tsx`, `ConfirmDialog.tsx`, `useTicker.ts`.
- **Inputs:**
  - design.md section 1, Board, including the exact copy, the 600 ms tick, the reason slide-in and the reduced-motion rule.
  - `BoardView` (section 5), and `api.ts` and `theme.ts`, read-only.
  - The seeded numbers from section 9 for screenshots.
- **Taste brief:**
  - The score number is the hero.
  - "No" or "Yes" answers the question in the card title.
  - A new reason must catch the eye inside 1 second, without a modal.
  - Nothing jumps while loading.
  - Every chip is readable on its real background: measure the contrast at 4.5:1 or above in both themes.
- **Tier:** fable.
- **Acceptance:**
  - `npm run build` passes.
  - Dev-site screenshots at 84, after the hero edit (79), at 94 and at 100, in light and dark, judged honestly in the reply.
  - A screen recording of the tick, kept for the video.
- **Depends on:** U1 (shell), A2 (resolver live).

### A4: actions, Rovo agent and MCP (opus)
- **Goal:** the bonus surface.
- **Files:** `src/handlers/actions.ts`, `src/actions/parse.ts`, `src/actions/format.ts`, `prompts/agent.md`, `test/actions/parse.test.ts`, `test/actions/format.test.ts`, `test/actions/handler.test.ts`.
- **Inputs:**
  - design.md section 8 in full: tools, `ActionAnswer`, answer examples, the agent prompt and the errors.
  - The manifest action blocks in section 2.
  - The Q3 and C3 results.
  - The engine and services APIs.
- **Rules:**
  - `format.ts` builds `answer` from templates only, never AI.
  - `answer` numbers must equal `data` numbers; a test asserts this for all five tools on the seeded state.
  - Identity comes from `context.accountId` only; a test passes an `accountId` in the inputs and asserts it is ignored.
- **Tier:** opus.
- **Acceptance:** `npx vitest run test/actions` passes. On the dev site, checks 12 and 13, with each answer pasted into `spikes/RESULTS.md` beside the board value.
- **Depends on:** A2, Q3.

### A6: eval backend and rule-test report (sonnet)
- **Goal:** the numbers behind Check the math.
- **Files:** `src/eval/baselines.ts`, `src/eval/runEvidenceEval.ts`, `src/eval/evalJob.ts`, `scripts/rule-test-report.mjs`, `src/generated/rule-tests.json` (generated), `test/eval/baselines.test.ts`.
- **Inputs:**
  - design.md section 10.
  - The kit `runEval`, `lastEval` and `canRerun`.
  - A3b's `checkEvidence`.
  - `BaselineRow` and `RuleTestReport` (section 5).
- **The baselines test pins:** link-exists gives 40% accuracy and 12 off-topic-called-on-topic on the set; the keyword cut-offs are 0.5 and 0.25.
- **`rule-test-report.mjs`:** runs `npx vitest run test/engine --reporter=json --outputFile=/private/tmp/pass-muster-rule-tests.json`, then writes `RuleTestReport`, where `ruleRef` is the bracket prefix of each test name.
- **Tier:** sonnet.
- **Acceptance:** `npx vitest run test/eval` passes, and `npm run build` writes `src/generated/rule-tests.json` with `passed === total`.
- **Depends on:** A3b, E2.

### U3: Check the math tab (sonnet)
- **Goal:** the proof page, in its own layout.
- **Files:** `static/co-home/src/tabs/MathTab.tsx`, `static/co-home/src/components/RuleTestTable.tsx`, `static/co-home/src/components/EvalTable.tsx`.
- **Inputs:** design.md section 1 ("Check the math"), and `getMath` (section 5).
- **Tier:** sonnet.
- **Acceptance:** `npm run build` passes. Screenshots in light and dark show real counts and the label hash; the Run-again block message shows when `canRerun` is false.
- **Depends on:** A6, U1.

### FT: fresh-site test (sonnet; needs owner unlock U8)
- **Goal:** prove the judge path on brand-new sites.
- **Files:** `docs/fresh-site-test.md` (the results log; this is the test record, not a report).
- **Inputs:** section 6 of this file, and the 16 checks.
- **Tier:** sonnet.
- **Acceptance:** each step marked pass or fail with a screenshot path, on two sites (with and without Confluence), in each of two runs. Run 1 (Dec 10) covers every step that W3 has built, and marks the W4 steps (5 for Rovo and the proof page, 9 for MCP) "not built yet". Run 2 (Dec 13) covers all steps on two more brand-new sites.
- **Depends on:** W3 for run 1; W4 and the FT run 1 fixes for run 2.

### P: final polish (fable)
- **Goal:** the last taste pass on what the judge and the camera see.
- **Files:** owns `static/co-home/**` for this wave only; no other agent edits UI after FT.
- **Inputs:** the FT log, the Dec 11 advisor notes and the screenshots.
- **Tier:** fable.
- **Acceptance:** `npm run gate` passes. New screenshots of every tab, light and dark, on the fresh site. A written list of what still looks weak.
- **Depends on:** FT.

---

## 4. Test plan

| Layer | Where | What it proves | Count target |
| --- | --- | --- | --- |
| Table | `test/engine/requirements.test.ts` | 110 rows, the point mix, 313, never-list, ID normalization | 8 or more |
| Engine | `test/engine/*.test.ts` | Every rule in design.md section 3, with its section number in the test name | 52 or more |
| Seeded path | `test/engine/seeded.test.ts` | 84, 79 hero edit, 94, 100, 97, shortest path | 8 |
| Skill | `test/skill/*.test.ts` | 12 worked examples through the engine with no Forge loaded; the skill table equals the engine table | 13 |
| Eval set | `test/eval/set.test.ts` | Label counts and hash | 4 |
| AI | `test/ai/*.test.ts` | Quote guard, prompt hash, result handling with a fake provider | 15 or more |
| Store | `test/store/*.test.ts` | Upserts, seed-tag delete, state loader | 10 or more |
| Services | `test/services/*.test.ts` | Permissions, confirm flow, trigger, Recheck, CSV guard, assessments, weak evidence | 25 or more |
| Seeder | `test/seed/*.test.ts` | Numbers, idempotency, removal, token estimate | 8 or more |
| Actions | `test/actions/*.test.ts` | Grammar errors, answer equals data, identity from context | 15 or more |
| Eval | `test/eval/baselines.test.ts` | Baseline numbers | 4 |
| Live | Dev site, then fresh sites | The 16 acceptance checks | 16 |

There are no end-to-end browser tests: Custom UI runs inside Jira's iframe and needs a login. The live checks are run by hand with screenshots and recorded in `docs/fresh-site-test.md`.

### The 16 acceptance checks (report real numbers)
1. Kill-gate steps 1 to 4 passed and written into the repo README, with the primary Revision 3 memo read on Dec 1 (or recorded as not public); step 1 re-run on Dec 14 and recorded.
2. Engine unit tests pass, including: 110 rows after ID normalization, the 313-point sum, the −203 floor labeled, 87 versus 88, both partial cases, each of the six never-on-plan requirements, no plan item blocks, both Met sub-statuses and Not applicable counted as Met, after-day-180 blocks and last-14-days warns, and `whatIf` for the seeded case returns 97 and not allowed.
3. The standalone skill's worked-examples test passes against the engine with no Forge code loaded.
4. `forge lint` clean, typecheck clean, lint clean, build passes.
5. The sample company loads on a **brand-new site** and shows 84 and the three reasons. Loading twice creates no duplicates. Remove leaves nothing behind. On a site **without Confluence**, it loads with Jira work items as evidence and says so.
6. Moving a linked work item to Done shows "Ready to confirm" (by event or by "Recheck"), and the score changes only after a person confirms.
7. The seeded path gives 84, then 94 (not allowed), then 100 (allowed), with the right reasons at each step. "Save as assessment" stores a dated snapshot, shown apart from the working score.
8. "Check evidence" lists the three seeded weak items and "9 points rest on weak evidence". Every quote appears in its source.
9. Editing a good evidence page to be off topic and re-checking adds that item to the weak list.
10. With AI off, everything except the verdict works, and the kit cost line shows 0 AI calls.
11. "Check the math" shows the rule tests with section numbers, then the three-row frozen 40-pair result as it is, with the label hash.
12. The Rovo agent's score, plan and `what_if` answers match the board for 3 sampled questions.
13. An outside MCP client lists the tools, and `what_if` returns 97 and not allowed for the seeded case (or the Q3 fallback is recorded).
14. CSV export opens in a spreadsheet with one row per plan item. The Plan tab prints on paper with the signer line and nothing cut off.
15. The rule date line and the limits line are on every tab. A provider failure or cap shows a themed state, never a raw error.
16. Screenshots of the Board, Plan and Check the math tabs, judged honestly against the live site, light and dark.

---

## 5. Eval plan

- **Set:** `eval/co-evidence-40.json`, written by V1 (sonnet) on Dec 1–2, frozen by hash before A3a writes the prompt. Labels never change after that; a needed change is a new set with a new id, and the page shows both.
- **Rows:** "A link exists, so it counts", "Keyword match" and "Pass Muster" (design.md section 10).
- **Headline metric:** "Off topic called On topic". Target 0; hard limit 1. Second metric: accuracy, with a target of at least 80% and at least 20 points above keyword match. Per-class recall is in the stored result but not on the page.
- **When it runs:**
  - Once on the dev site after W4.
  - Once on a fresh site in FT run 2 on Dec 13. This number goes in the video and the submission.
  - Judges can run it once a day (the kit's `canRerun`).
- **Honesty rules:**
  - The page shows what we got, including a miss.
  - The prompt is never tuned on the 40-set; the paper test is the only tuning input.
  - If the model or prompt changes after Dec 13, the eval is re-run and the submission numbers are updated.
- **Expected baselines:** link-exists gives 40% accuracy and 12 off-topic-called-on-topic, by construction. Keyword match is unknown until run; it is designed to be fooled by the 8 adversarial pairs.

---

## 6. Fresh-site install test (run 1 Dec 10, run 2 Dec 13, owner unlock U8)

Each run uses two brand-new Atlassian Cloud developer sites, each with Jira, and only one with Confluence. Use a logged-out browser profile, as a judge would.
- **Run 1, Dec 10:** before the Dec 11 checkpoint, so the checkpoint sees a real fresh-site result. W4 is still in progress, so steps 5 (the Rovo and proof-page parts) and 9 are marked "not built yet". Its fix list feeds W5 on Dec 12.
- **Run 2, Dec 13:** two more brand-new sites, every step, after the run 1 fixes and P. Its fix list must be empty by the end of Dec 14.
- If a fresh site has no Rovo, record "site has no Rovo" for the Rovo and MCP steps and run them on the demo site after a clean uninstall and reinstall (U8).

1. Open the install link and install. Record the time from the link to the app open.
2. Open Jira, then Apps, then Pass Muster. The empty state shows, with no error.
3. In Setup, press **Load sample company**. The job runs, and the board shows 84 and 3 reasons. On the site without Confluence, the notice shows.
4. Press **Load sample company** again. Count the SECFIX work items and pages: no duplicates.
5. Run judge guide steps 2 to 7 (section 9). Record each number seen.
6. Turn AI off. Check that the verdict is hidden, the cost line shows 0 calls, and the weak points read 6.
7. Set a Conditional date of today. Check the deadline, the days left, and the amber row on SECFIX-11.
8. Export CSV and open it in a spreadsheet. Print to PDF.
9. Turn on outside MCP in admin and connect a client. Ask the what-if question. Record the time taken.
10. Press **Remove sample data**. Check that the SECFIX project is gone or emptied, the pages are gone, and the board is back to the empty state.
11. Screenshots of every tab, light and dark.

Every failure becomes a fix item for P or for its owner package. Repeat the failed steps after the fix.

---

## 7. Judge guide outline (Setup tab, README and submission)

1. Install, open Pass Muster, and click **Load sample company**.
2. Mark any requirement Not met, and watch the working score and the plan reasons.
3. Close two linked work items (SECFIX-2 and SECFIX-3), confirm them, and see 94 with the plan still not allowed.
4. Press **Check evidence** and read the weak-evidence list.
5. Edit a good evidence page to be about something else, and check again.
6. Ask the Rovo agent "What happens if we drop multi-factor sign-in for staff?"
7. Open **Check the math**.

Optional: connect an MCP client using the steps in the README. An admin must turn on outside access first.

---

## 8. Video plan

The script is [video-script.md](video-script.md), at most 3:00 (12 paragraphs, about 390 words; tightened Dec 4 from 4:15), with the hero moment in the first 40 s. Voice starts at 0:00 on the three MORSE cards, and "At ninety-four, it still says no" (paragraph 3) is spoken at about 0:22 to 0:35. The 84 to 79 edit comes after the title card.
- **When:** recorded Dec 15–19 on a site seeded the same day, at 1920×1080 with the browser at 125% zoom.
- **Fallbacks:** keep a recorded clip of `what_if` from Rovo and one from an outside MCP client.

---

## 9. Submission

Fill in the Devpost fields from [submission-form.md](submission-form.md) on Dec 20. On Dec 21:
- check every link from a logged-out browser;
- make the skill repo public (owner unlock U11);
- submit.

---

## 10. Cut list (ordered: cut from the top when days slip)

1. `propose-evidence` (already out if C3 fails).
2. The Partly verdict. Two classes; the eval page says so.
3. The AI verdict. Keep both code flags and the weak list; the eval page shows the code-flag rows only.
4. The trigger (Recheck only).
5. Print styling beyond the browser default (keep the signer line).
6. The Glossary line animation and the tick chip (keep the tick).

**Never cut:** the plan reasons with section numbers, `what_if`, the seeder, Check the math (rule tests at minimum), the rule date line and the limits line.

**Out of scope** (do not build; from closeout.md):
- the second score as a number;
- the issue panel;
- a UI try-it mode;
- `get_requirement`;
- a separate signer export;
- a costs tile beyond the kit line;
- Level 1 or Level 3, or Rev 3;
- the 320 objectives;
- an SSP writer, templates or document generation;
- any SPRS upload;
- more than one scope per site;
- watching evidence, alerts or scheduled AI;
- a ticket clock, Realtime, email or chat;
- e-signature;
- Teamwork Graph;
- cost or risk scoring beyond the regulation's points;
- any market figure;
- any Government Cloud claim.

---

## 11. Risks

| # | Risk | Likelihood | Answer |
| --- | --- | --- | --- |
| R1 | Part 170 changes before or during judging | Low | KG1 on Dec 1 and Dec 14. Rules in one data file and one module with section numbers. The date line on every tab |
| R2 | "Isn't that program paused?" | High (judges will ask) | Only outside assessments are paused. The self-score, the yearly sign-off and the clause's closeout duty continue. One line in the video, with the rule date |
| R3 | MCP is the most crowded bonus | High | `what_if` is a job no rival lists. The skill is standalone and tested. The Rovo agent is an equal claim |
| R4 | Q3: judges cannot turn on outside MCP | Medium | Recorded clip and steps. Rovo carries the live `what_if` |
| R5 | C1: the event has no status change | Medium | Fetch the issue, and Recheck is the demo path |
| R6 | C2: no reliable draft signal | Medium | "Title starts with DRAFT", stated in the UI |
| R7 | KG3: the model cannot separate Partly | Medium | Cut Partly. If 2 classes fail, ship the code flags only |
| R8 | "It is a calculator" | Medium | 94-but-still-No, the plan reasons and `what_if` are all on screen before 2:10 |
| R9 | The kit is not ready on Dec 5 | Medium | The engine, skill and eval do not need it. Report to Main on Dec 4. If it is late by more than 2 days, cut from the top of section 10 |
| R10 | The first evidence run hits the token cap | Low | A full sample check is 116,100 tokens, recomputed by test from the measured rate, against a 220,000 cap that also holds two eval runs. If the owner forgets to set `LLM_DAILY_TOKENS_PER_INSTALL`, the kit default of 150,000 still holds the sample check but stops the eval partway. The cache makes a second press free |
| R11 | Evidence text sent to an outside AI | Certain (by design) | Button-driven, disclosed in Setup, off by a switch |
| R12 | Sibling discount beside Day Zero | Medium | Different opener, surface, proof page, accent and closing beat (design.md section 13) |
| R13 | No proven Jira buyer; no Government Cloud | Certain | Stated in "What we cannot claim" in research.md and the submission |
| R14 | Node 23 on the Mac breaks the Forge CLI | Certain | `.nvmrc` 22 and absolute Node 22 paths in briefs |
| R15 | The manifest module key for actions is `action`, not `rovo:action` | Medium | F0 confirms with `forge lint` and the docs on day one |
| R16 | Revision 3 deviation memo read only through a secondary source | Medium | The main session reads the primary on Dec 1 with KG1 (kill-gate step 1). Until it is read, quote it as "reported by". If it is not public on Dec 1, look again on Dec 14 with the KG1 re-run |
| R17 | Rovo agent wording drifts from the board | Low | All numbers come from actions. Check 12 compares 3 answers |

---

## 12. Owner unlock needed (never run by agents)

| # | Step | Exact command or place | Needed by |
| --- | --- | --- | --- |
| U0 | Lift the no-cloud rule for Pass Muster's dev site | Owner says so in the session (the portfolio's one shared unlock, `../codegeist-2026/docs/10-final-ideas.md` section 8) | Dec 1 |
| U1 | Install Node 22 | `nvm install 22 && nvm use 22` | Nov 29 |
| U2 | Install the Forge CLI | `npm i -g @forge/cli` | Nov 29 (for `forge lint`) |
| U3 | Log in | `forge login` (one login serves all four apps) | Dec 1 |
| U4 | Register the app (writes the app id into `manifest.yml`), and register each spike app in `spikes/` | `forge register` in the repo and in each spike folder | Dec 1 (Pass Muster and `spikes/mcp-hello`), Dec 2 to 4 (the other spikes) |
| U5 | Provision the demo dev site and deploy | `forge site provision`. It gives an enterprise demo site with Jira, Confluence, Jira Service Management and Rovo; plain free developer sites often lack Rovo, which Q3, C3 and the Rovo agent need. Only one demo site is active per account at a time (the CLI shows the active one instead of making another), so the four apps share it. If the pool is full, retry later; a plain developer site is the fallback for everything except Rovo and MCP. Then `forge deploy -e development` | Dec 1 |
| U6 | Install on the demo site | `forge install --demo-site --product jira -e development`, then the same with `--product confluence` (check the flags with `forge install --help` on the day; `--demo-site` cannot be combined with `--site`) | Dec 1 |
| U7 | Claude key | In the Claude Console, create the workspace `codegeist-2026` with a spend limit ($100 for December). Put the key in `/Users/arvind/Documents/Hackathons/Codegeist 2026/.secrets.env` as `ANTHROPIC_API_KEY=...` (never committed). Then `forge variables set --encrypt ANTHROPIC_API_KEY <key> -e development`, and the same with `-e production`. No token-cap variable is needed: `src/index.ts` passes the 220,000 cap to the kit with `init({ dailyTokens })` (design.md section 12, `src/ai/budget.ts`) | Dec 2 (paper test and site) |
| U8 | Fresh test sites, two per run | Two brand-new developer sites per run, one with Jira only and one with Jira and Confluence. Four in all: two for run 1, two more for run 2. If a fresh site has no Rovo, the Rovo and MCP steps are recorded as "site has no Rovo" and run on the demo site after a clean uninstall and reinstall (judges' sites have Rovo) | Dec 10 (run 1), Dec 13 (run 2) |
| U9 | Production deploy and the install link | `forge deploy -e production`, then `forge install --site <fresh-site>.atlassian.net --product jira -e production` and the same with `--product confluence` (Confluence is the optional half of one installation, set by `app.compatibility`; check that the link installs Jira and offers Confluence). Make the distribution link in the developer console (Distribution, then sharing on) | Dec 10, redeployed Dec 13 |
| U10 | Turn on outside MCP on each test site | Atlassian Administration, then Apps, then Sites, then the site, then Connected apps, then Pass Muster, then App details, then turn on the MCP tools | Dec 1 (Q3), Dec 10, Dec 13 |
| U11 | Make the skill public | Create a public GitHub repo `pass-muster-skill` and push `skill/pass-muster/` | Dec 21 |
| U12 | Devpost | Join Codegeist 2026 on Devpost, then add the project | Dec 20 |
| U13 | Freeze the names | Confirm "Pass Muster", the agent name "Pass Muster" and the skill name `pass-muster-800-171` | Dec 2–3 |
| U14 | The video voice | Record the read-aloud script in `docs/video-script.md` as one voice file (its "How to record" section) | Dec 14 |
| U15 | Commit and push | Agents never commit. The owner asks for commits per wave | Each wave |

---

## Advisor review applied (2026-11-28)

Source: `../codegeist-2026/docs/11-build-readiness-review.md`, section 5 (verdict: ready with changes). All eight required changes were applied; none was declined.

| # | Change | Where it landed |
| --- | --- | --- |
| 1 | Add Bastion, DefectDojo Pro and poam-forge with the Nov 28 facts; add their columns; narrow the "only tool" claim | research.md: "What we cannot claim", the outside-rivals table (three new rows, read Nov 28), the feature table (three new columns on every row, so the table stays valid), "Why ours wins" item 1, and two new rows in "Where a rival beats us". Mirrored in submission-form.md ("What it does" and "Accomplishments") and in the README kill-gate step 2 row |
| 2 | Voice from 0:00 on the three MORSE cards, one line on what the number is, "94, and the plan is still not allowed" before 0:40, the 84 to 79 edit after the title card | video-script.md: shot list rows 0:00 to 1:05, "Hero moment", the music line and a recording-order note. The design.md section 13 opener row and the README storyboard row now describe the new opener. Total length is still 4:15 |
| 3 | "Most tools would call that done" becomes "The score alone looks done." | video-script.md, row 1:55 to 2:10 |
| 4 | Unlock on the shared date (Dec 1), U5 is `forge site provision`, Q3 and C3 on the first unlock day, C1, C2 and C4 over Dec 2 to 4 | Section 12 (U0, U3, U4, U5, U6, U7, U10), section 1 (milestones, spike preamble), section 2 (W1, W1b, W2), the SP package and the README to-do list. W2 on Dec 6 now holds only the store and the seeder |
| 5 | First fresh-site test on Dec 10 or 11, a second run on Dec 13 | Run 1 on Dec 10 (before the Dec 11 checkpoint) and run 2 on Dec 13: section 1, section 2 (FT1 and W5), the FT package, section 5 (the eval number now comes from run 2), section 6, U8, U9, U10, the README, submission-form.md and video-script.md |
| 6 | Use the kit's sync script and `KIT_VERSION` | A0 (no `scripts/sync-kit.mjs`, no `kit.lock`; `sync-kit` and `kit:check` call `../forge-agent-kit/scripts/sync-kit.mjs`), `gate:local`, CLAUDE.md commands and file layout, design.md kit section |
| 7 | Read the primary Revision 3 memo on Dec 1 with KG1 | Kill-gate step 1, the Dec 1 milestone, R16, acceptance check 1 and the README. A read-only search on Nov 28 did not find the Rev 3 PDF on `acq.osd.mil` (guessed paths returned 404); the Dec 1 step lists where to look |
| 8 | One honest impact line | submission-form.md, "Impact, and its limits" under "What it does" |

**Facts found while applying them (Nov 28):**
- `forge site provision` keeps one active demo site per account (the CLI shows the active one instead of making another), so the four apps share one demo site. The pool can be full; the fallback is a plain developer site, which often lacks Rovo. Written into U5 and U8.
- Plain fresh developer sites may lack Rovo, so the fresh-site Rovo and MCP steps have a recorded fallback (section 6).

**Requests outside this repo (no frozen contract change needed):**
- Kit docs (`forge-agent-kit/README.md`, vendoring section): state the exact call form an app uses (run from the app root, so `src/kit/` and `KIT_VERSION` land in the app), and whether `--check` needs `--from`. The plan above assumes `node ../forge-agent-kit/scripts/sync-kit.mjs --from ../forge-agent-kit --tag v0.1.0` and `... --check`.
- Portfolio (`10-final-ideas.md` section 8): note that one account has one demo site at a time, shared by all four apps and the Day Zero video site plan.
