# Pass Muster: operating manual for build sessions

**[docs/build-plan.md](docs/build-plan.md) is the source of truth.** If this file, the design or an agent brief disagrees with the build plan, the build plan wins. Fix the other file in the same change. Read [docs/design.md](docs/design.md) for the contracts, and read [docs/research.md](docs/research.md) only when you write user-facing claims.

## What this is
Pass Muster is an Atlassian Forge app for Jira, built for Codegeist 2026. It computes the NIST SP 800-171 working score (32 CFR 170.24) from Jira fix work, checks the fix-plan rules (32 CFR 170.21), flags weak evidence, and serves the same read-only tools to a Rovo agent and to outside AI clients through `rovo:mcp`. Category: Apps for Specialized Industries. Always write "defense manufacturers and suppliers".

## Stack
- Forge, runtime `nodejs22.x`, TypeScript everywhere.
- Backend packages: `@forge/api`, `@forge/resolver`, `@forge/sql`, `@forge/kvs`, `@forge/events`. Async jobs, the LLM adapter, seeding, evals and UI states come from the kit in `src/kit/`.
- UI: one Custom UI page (`static/co-home/`): React 18, Vite, `@forge/bridge`, Atlaskit components and `@atlaskit/tokens` for light and dark.
- Tests: Vitest. Lint: ESLint 9 (flat config) with typescript-eslint. Typecheck: `tsc --noEmit` for the backend and the UI.
- AI: the kit's `getLlm().generateJSON` only. Direct Claude through the owner's key (`LLM_PROVIDER=claude`), fast tier. Never call a model from app code in any other way.
- Node: **22.23 or later** for Forge. This Mac's default is Node 23.6.1, which Forge does not support; run `nvm use 22` (the `.nvmrc` says 22) before any forge command. The local gate (`gate:local`) runs on the default Node 23.6.1; see the happy-dom gotcha below.

## Commands
| Command | What it does |
| --- | --- |
| `npm run test` | Vitest, all of `test/` |
| `npm run typecheck` | `tsc --noEmit -p tsconfig.json` and `-p static/co-home/tsconfig.json` |
| `npm run lint` | ESLint on `src`, `static/co-home/src`, `test`, `scripts` (it skips `src/kit`) |
| `npm run build` | Vite build of `static/co-home`, then `scripts/rule-test-report.mjs`, which writes `src/generated/rule-tests.json` |
| `npm run forge:lint` | `forge lint` (needs the Forge CLI, `npm i -g @forge/cli`) |
| `npm run gate:local` | kit:check, test, typecheck, lint, build |
| `npm run gate` | `gate:local` plus `forge:lint`. **This is the full gate** |
| `npm run sync-kit -- --tag <tag>` | Runs the vendored `scripts/sync-kit.mjs --from ../forge-agent-kit`, which copies the kit at that tag into `src/kit/` and writes `src/kit/KIT_VERSION`. The first sync (rc1, Nov 28) used the kit's copy with `--to`. Never edit `scripts/sync-kit.mjs`; a sync rewrites it |
| `npm run kit:check` | `scripts/sync-kit.mjs --check`: fails if any file in `src/kit/` differs from its hash in `KIT_VERSION`. Part of `gate:local` |
| `npm run eval:hash` | Prints the SHA-256 of `eval/co-evidence-40.json` labels and checks `eval/labels.sha256` |
| `npm run rules:status` | Kill-gate step 1: reads the eCFR versions API for part 170 and prints every amendment date |
| `npm run crowding` | Kill-gate step 2: the GitHub search counts (sleeps 8 s between calls to stay under the rate limit) |

**The full gate:** unit tests + typecheck + lint + build + `forge lint`, plus the fresh-site checks in the build plan once a site exists. Report real numbers ("212/212 tests"), never "tests pass". Until the owner lifts the no-cloud rule, `forge lint` may be the only Forge command run, and it is skipped if the CLI is not installed. Say that it was skipped.

## File layout
```
manifest.yml              seam, owned by the main session
src/index.ts              handler exports (seam)
src/contracts.ts          resolver request and response types (frozen contract)
src/kit/                  copied from forge-agent-kit, NEVER edit
src/engine/               pure functions, no Forge imports (score, plan, shortest path, dates, what-if)
src/engine/types.ts       frozen contract
src/engine/data/requirements.json   the 110 rows
src/store/                Forge SQL schema and repository, KVS settings, state loader
src/services/             board, confirm, Jira, Confluence, assessment, CSV, evidence text, access checks
src/ai/                   evidence check prompt, schema, quote guard
src/actions/              Rovo and MCP input parsing and answer formatting
src/handlers/             resolver, trigger, actions, reaper
src/jobs/register.ts      registers every kit job (seam)
src/seed/                 the sample company and the seed job
src/eval/                 baselines and the 40-pair eval job
src/generated/            build output, never hand-edited
static/co-home/           Custom UI (tabs Board, Plan, Check the math, Setup)
skill/pass-muster/        standalone MIT SKILL.md, its table and worked examples
eval/                     frozen 40-pair set, label hash, paper test
prompts/agent.md          Rovo agent instructions
scripts/                  rule-status, crowding, rule-test-report, sync-skill-table, hash-labels (sync-kit.mjs is vendored from the kit, never edit it)
test/                     mirrors src/ (engine, skill, store, services, ai, actions, seed, eval)
spikes/                   throwaway spike apps, never shipped
```

## Frozen kit contract
The kit API (`getLlm`, `checkAndReserve`, `record`, `defineJob`, `enqueue`, `getJob`, `reap`, `runEval`, `lastEval`, `canRerun`, `ensureProject`, `ensureIssue`, `ensurePage`, `ensureRequest`, `removeAll`, and the UI parts `AppShell`, `LoadingState`, `EmptyState`, `ErrorState`, `SampleLimitReached`, `LimitsLine`, `JobProgress`) is frozen in section 5 of `../codegeist-2026/docs/10-final-ideas.md`. It is pasted into [docs/design.md](docs/design.md), section "Kit contract". Build against it. Never edit `src/kit/`. If you need a kit change, stop and report it to the main session.

## Conventions
- **The score and the plan check never use AI.** They live in `src/engine/` as pure functions, and every rule has its section number in `src/engine/rules.ts`.
- **AI never writes** `co_req_status`, `co_plan_item` or `co_assessment`. Nothing flips to Met by itself: a person confirms.
- **Identity comes from the Forge context** (`context.accountId`), never from action inputs or request bodies.
- Every Jira and Confluence read uses `asUser()`, so people only see what they can already open.
- User-facing text is plain US English. Never say "CMMC" or "POA&M" before you explain it in plain words. Say "fix plan" and "multi-factor sign-in". No emojis. Use Atlaskit icons.
- Every tab shows the `LimitsLine`: "A working aid. The Affirming Official decides. Nothing is sent to the government. Rules as in 32 CFR part 170, unchanged since Dec 16, 2024. Checked on <RULES_CHECKED_ON>." The date is one constant in `src/engine/rules.ts`.
- Errors go to the console. Users see the kit's themed `ErrorState`, never a raw error.
- No stale-then-swap renders: show the tab's skeleton (`static/co-home/src/components/Skeletons.tsx`) in the final layout until data is ready. The score number ticks from the old value to the new one, and it never jumps.
- Constants that encode a rule or a cap get a comment that says why (for example `MAX_PAIRS_PER_RUN`).
- New behavior gets a test. If a copy change breaks a test, fix the test's anchor; never weaken the assertion.

## Known gotchas (with causes)
- **Node 23 breaks the Forge CLI.** Forge supports Node 22 and 24 only. Use `nvm use 22`.
- **Rovo action inputs are only string, integer, number or boolean.** So `what-if` takes `changes` as one string (grammar in design.md). Do not try an array input.
- **The `llm` manifest module must exist from day one.** Adding it later forces a major version that admins must re-approve.
- **`app.rovo` metadata is required from Jan 5, 2027,** which falls inside judging. It is in the manifest from the first deploy.
- **Outside MCP access is off by default.** An admin turns it on per site, in Connected apps. The judge guide says so.
- **One installation for Jira and Confluence: `app.compatibility`, Jira required, Confluence optional** (Dec 4, 2.7.0). Before it, Jira and Confluence were two installations with separate Forge SQL and KVS, and outside MCP ran on the Confluence one: -203 (empty store) against the page's 84. Without any Confluence installation, MCP answers from Jira, but `asApp()` calls to Confluence fail, so the seed cannot write evidence and unseed cannot delete pages. With compatibility, `forge install list` shows one id for both products, and MCP gives the same 84 as the page. Install Jira first, then `forge install -p Confluence -s <site>`. A new optional install is refused while a separate Confluence install exists, so uninstall that first.
- **A fresh install has no tables for about 1.5 minutes** (Dec 4), until the kit migration job runs: every query fails with `ER 1146`. `runCall` (`src/handlers/resolver.ts`) runs the migrations on first use (`src/store/ready.ts`, one shared run) and retries once; if that fails it answers `NOT_READY`, and `lib/api.ts` shows "Setting up Pass Muster…" and asks again every 5 s. Live, the request migrated 16 s after install and the kit job later applied nothing. Kit v0.2.7+ also migrates on the first job call (`enqueue`, `getJob`, via a KVS marker), but the app's own table reads never go through those, so `ready.ts` stays.
- **Uninstall removes the whole installation** (`forge uninstall -i <id>` drops Jira and Confluence together) and wipes Forge SQL and KVS, including the kit's seed records, but leaves the SECFIX project and SECEV space. The next seed then gets a 400 creating them; the seed job turns that into a plain KitUserError naming what to delete (`PROJECT_LEFT_OVER`, `SPACE_LEFT_OVER` in `src/seed/seedJob.ts`). A failed seed stays visible after a reload (`seedFailed`, `src/services/seedStatus.ts`).
- **Jira-only sites seed with Jira evidence work items.** The seed probes Confluence at step 0 (the Board never probes, so the setting can be unknown) and also falls back when the space call gets 403 or 404. Kit seed errors are `KitHttpError` with a numeric `status` (kit v0.2.8); `seedErrorStatus` reads that field and never parses the message.
- **Setup stores "no Confluence"** when the app probe gets a 403 or 404. It now asks again while the answer is no (`src/services/setup.ts` `confluenceKnown`), so adding Confluence later is picked up.
- **MCP and Rovo actions never score an empty store**: with nothing recorded, they answer "No assessment found on this site yet. Open Pass Muster in Jira first." (`src/handlers/actions.ts` `withBoard`).
- **Version: `package.json` is the one source.** Keep it equal to the Forge version the next deploy will get; each deploy so far bumped the minor version. Check the math reads it at run time (`mathView` in `src/handlers/resolver.ts`), and `rule-tests.json` carries no version.
- **The duplicate title** is gone through the kit's own `AppShell hideTitle` (kit v0.2.3 and later), because Jira already titles the page. With no header actions the shell draws no header at all, and the title becomes the `main`'s `aria-label`, so screen readers still hear it. No CSS hides it any more.
- **Live drivers take `PM_SITE`** (`scripts/live/ui.mjs`, `scripts/live/atl.mjs`) to target another site, e.g. `PM_SITE=https://one-atlas-jjei.atlassian.net` (shared: leave WRS and TALLY alone).
- **Forge product events can arrive minutes late.** That is why the "Recheck" button exists. Never make the demo depend on event timing.
- **UI resolvers time out at 25 s.** Evidence checks, seeding and evals run as kit jobs on the queue consumer (up to 900 s).
- **The eCFR spells two IDs with a hyphen** (`IA-L2-3.5.1`, `IA-L2-3.5.2`). Normalize them to `IA.L2-3.5.1` and `IA.L2-3.5.2` on import. The table test pins this.
- **Partial credit exists only for IA.L2-3.5.3 and SC.L2-3.13.11** (3 points instead of 5). Some vendor calculators say there is no partial credit. They are wrong under 170.24.
- **Only SC.L2-3.13.11 at 3 points may sit on a plan above 1 point.** IA.L2-3.5.3 at 3 may not. This is the demo's `what_if` case.
- **Forge SQL is not supported in Atlassian Government Cloud.** Never claim or hint at Government Cloud support.
- **Legal wording.** Never cite DFARS 252.204-7019 or 7020 as live (both were removed on Feb 1, 2026). MORSE "admitted, acknowledged and accepted responsibility" for the facts in its settlement. ILC Dover, Georgia Tech and LOGZONE are allegations only, with no finding of liability. Never imply ILC reported an inflated score.
- **Never put "CMMC" in the app's name.**
- **UI tests run in happy-dom, not jsdom.** jsdom's bundled undici crashes on this Mac's default Node 23.6.1, so the UI test files never started while the summary still looked green and `npm test` exited 1. Run the local gate with `PATH=/opt/homebrew/bin:/usr/bin:/bin` (Node 23.6.1), check the exit code, and count test files against the files on disk.
- **The kit UI lives outside the UI package.** `src/kit/ui` imports React, Atlaskit and `@forge/bridge` as bare names, and Node resolution from `src/kit/ui` finds no React in the repo root. `static/co-home/aliases.ts` sets `resolve.dedupe` to the kit's `KIT_UI_DEDUPE` plus `@forge/bridge` (the kit list lacks it, on purpose: tests swap the bridge for a fake) for Vite and Vitest, and the UI tsconfig has a `"*"` path to `./node_modules/@types/*` then `./node_modules/*` (without it, TS2307 for react and `@forge/bridge`). The root tsconfig excludes `src/kit/ui/**`. In mock mode and UI tests `@forge/bridge` is aliased to `src/mock/bridge.ts`, which answers `kit.getJob` and `kit.limits` with bare values (no envelope). A UI test that needs a job status mocks `@forge/bridge`, not the lib/api transport.
- **Vite 8 and Atlaskit icons.** `@atlaskit/icon/core/*` glyphs are CommonJS with `exports.default`. Vite 8 follows Node rules in a `"type": "module"` package, so a default import gave the whole exports object and the page went blank ("Element type is invalid"). `static/co-home/vite.config.ts` turns the interop on with `kitUiVitePreset({ cjsInterop: true })` from the kit. Unit tests do not catch this; screenshot the mock page (`npm --prefix static/co-home run dev:mock`) after a dependency change.
- **Tests use the kit's own fakes** (`src/kit/testing`, vendored since v0.1.0). The kit imports `@forge/llm` lazily, so loading the barrel needs no mock; only tests that run a model call (checkEvidence, the evidence handler) mock it. Fake semantics: `fakeApi` answers **501** for an unmatched route, a string pattern matches the **path only** (no query), and route replies are **functions**. The fake app context has **no `appAri`**; the resolver test adds one.
- **`kit.getJob` is owner-only.** Every `enqueue` from a resolver passes `{ owner: accountId }`, and `registerKitResolvers(resolver, { canViewJob })` in `src/handlers/resolver.ts` widens it to people who could have started the job. Everyone else gets progress only. There is no app `getJob` resolver (it skipped the owner check and was deleted); never add one back. The finished `state` that `kit.getJob` shows must hold counts only, never page text, keys or ids: the last step of each job clears them (the evidence job's "Finishing" step, the seed job's "Saving settings").
- **`JobProgress` `onDone` gets the whole final job** (kit v0.1.0), not a status string. Read `job.status === 'failed'` (`FinishedJob` in `lib/api.ts`).
- **The daily AI cap is set in code** by `init({ dailyTokens: DAILY_TOKEN_CAP, appName })` in `src/index.ts`; the Forge variable `LLM_DAILY_TOKENS_PER_INSTALL` only overrides it. Eval runs default to 1 a day (`evalRerunsPerDay`).
- **Kit job errors.** Every step error is retried. Only a `KitUserError` keeps its message on the failed job; any other error shows the kit's generic text. Throw `KitUserError` for anything a person should read.
- **`ensureIssue` and `ensureProject` return `{ id, key }`** (kit v0.1.0). No read-back is needed.
- **Gating a single commit in a fresh worktree** needs `src/generated/rule-tests.json` copied in (it is ignored build output). The UI tests import it before the build step writes it.
- **Live AI checks** go through a temporary folder outside `test/` (so the gate never runs them), with `@forge/api` fetch mapped to Node fetch and the other Forge modules faked. Since kit v0.1.0, `useNodeRuntime` from `src/kit/testing/node` does the mapping. A file outside the repo cannot mock `@forge/*`, because bare names do not resolve from there. Source the key from `../hackathon-kit/.env` inside the script and never print it. Delete the folder afterward.
- **Screen captures:** `NODE_PATH="/Users/arvind/Documents/Kitchen Labs/kitchenlabs/node_modules" node static/co-home/scripts/screens.mjs [--only=board]` builds mock mode and writes 23 scenes x light and dark (46 images) at 2x to `docs/screens/`, with a 4.5:1 contrast check (exit 1 on a problem). Mock URL switches: `?state=seeded|empty|unassessed`, `?ai=off`, `?today=`, `?theme=`, and `?fail=<call>[,<call>]` to make a call fail. A full-page capture of a dialog dims only the viewport, so dialog scenes capture the viewport.
- **Loading skeletons are sized by measurement.** Each tab has its own skeleton in `static/co-home/src/components/Skeletons.tsx`, and the heights in its `SKELETON_CSS` copy the real parts with the sample company at 1280 px and 390 px. Sizing them by eye was up to 99 px off and overflowed a phone (fixed-width bars in a grid with an `auto` column widen the column: use `minmax(0, 1fr)`). After changing a real part, run `NODE_PATH="/Users/arvind/Documents/Kitchen Labs/kitchenlabs/node_modules" node static/co-home/scripts/jump.mjs`: it exits 1 if any part starts more than 2 px from where its skeleton stood.
- **Kit parts are adjusted from outside, in `static/co-home/src/app.css`.** The "working" stripes on a job with no finished step and the dark dialog blanket are CSS on the kit's `data-testid`s and roles, because `src/kit/` is never edited. Atlaskit theme tokens live on `html`, so a token set on `body` wins: that is how the primary button gets the accent (`--ds-background-brand-bold`) and the dark blanket its 0.78 black. A kit sync that renames a `data-testid` silently drops these: retake the screens after every sync. The page frame is the kit's own `AppShell compact hideTitle` (v0.2.3+), not CSS; its padding is 12 px, so a change to it moves the skeleton heights: rerun `jump.mjs`.
- **The mock backend must say what production says.** Its job messages and plan text are shown in the screens, so they come from the real code: the jobs' messages are copied (`'Finding the evidence to check'`, `'Checking the 40 pairs against their requirements'`), and the plan's gap text, milestone and owner are read from `SAMPLE_GAPS` in `src/seed/sampleCompany.ts`, the same rows the seed job writes. The mock's CSV goes through the real `planCsv`. A mock that invents text hides real wording problems.
- **Sample plan owners are shown, not stored.** The sample company's people (`SAMPLE_PEOPLE`: Priya Raman, Dana Whitfield, Marcus Webb, Elena Ortiz) have no Jira accounts, so the seed still assigns every sample work item to the person who pressed Load and records that account in `SeedState.loadedBy`. `sampleOwnerName` in `src/services/plan.ts` shows the sample owner only for a seed-tagged item whose assignee is still that loader; once someone reassigns the work item in Jira, the real name shows. The engine still gets `ownerAccountId`, so no rule or score depends on this. Each sample work item's description names its sample owner and says why Jira shows someone else.
- **A plan item's gap text falls back to `Not in place yet: <name>`** (`gapFallback`) only when its saved description is empty. The sample items carry their own text (`SampleGap.weakness`, 12 to 26 words, pinned by `test/seed/sampleCompany.test.ts`).
- **The Board opens on its gaps.** `startFilter` (`components/RequirementList.tsx`) picks the Gaps filter when some, but not all, rows are gaps; otherwise All. In the All view, families with gaps start open (`firstOpen`); if every family has gaps (nothing marked yet) only the first one does. The default is applied on the first load and after the sample loads, never on a refresh, so a picked filter stays. A UI test that needs a Met row clicks "All 110" first.
- **Rule test names shown in the UI come from `static/co-home/src/lib/ruleTestNames.ts`**, keyed by the test title without its tag. A new engine or skill test with code words in its title fails `ruleTestNames.test.ts` until it gets a plain name there. The ids stay in `src/generated/rule-tests.json`.

- **Live gotchas (Dec 3 bring-up).**
  - `forge deploy` failed until the root tsconfig stopped forcing `noEmit` for Forge's own bundler; `forge lint` checks scopes again since kit v0.2.8 (before, a kit test fake named `requestJiraHandler` made its PermissionLinter throw "Unknown product" and skip every scope check). It now reports 4 errors, all `servicedesk-request` scopes in the kit's `src/kit/seed/jsm.ts`, which the app never imports (not even through the kit barrel). Adding those scopes would force a major version and ask admins for access the app never uses, so deploys run with `--no-verify` (skips only lint) until the kit can leave JSM out; every other scope check passes.
  - **The queue consumer has no user**, so `asUser()` there fails with PROXY_ERR. Since kit v0.2.0, `ensureProject` takes the lead as its fourth argument; the seed job passes `payload.ownerAccountId` (the clicker, from the resolver).
  - **Seed and unseed idem keys are fixed** (`'seed'`, `'unseed'`). Before kit v0.2.0 a repeated key returned the old finished job, so they were per minute; now `enqueue` reuses only a queued or running job.
  - **`queue push failed; the reaper will resend`** shows up now and then right after a deploy (`error=Error`, no detail from the kit). Both times the reaper resent it and the job ran, about 11 and 15 minutes later. Never make a demo step wait on a job started in the first minutes after a deploy.
  - **Sample pages must state each linked requirement concretely** (who does it, how, and what is recorded). Thin pages made the real model call 17 intended-good pairs "partly" (70 weak points instead of 9). Check a page change with a temporary live test that repeats the pair several times; one run hides a borderline verdict.
  - **Live UI driver:** `scripts/live/ui.mjs` (steps in its header) and `scripts/live/atl.mjs` (one REST call as the owner, credentials from the kit's `.env`, never printed). Row buttons carry aria-labels like `Confirm AC.L2-3.1.8`, so the dialog's button needs `{"clickRole":["button","Confirm"],"exact":true}`; the filter chip "Weak evidence" needs `"exact":true` too. The app follows Jira's theme, not the browser's color scheme, so a live dark capture needs the owner's Jira theme set to dark.
  - **Dates are UTC.** The CSV file name and "Last saved assessment" use `todayUtc`, so in the Pacific evening they show tomorrow's date.
  - **The site has no Rovo.** No Rovo button and `/rovo/chat` is a 404, so the agent check waits on the owner.
  - **The quote guard ignores letter case** (`quoteIsIn`, `src/ai/quoteGuard.ts`). The model capitalizes a clause it lifts from mid-sentence ("...flow list: drawings move..." came back "Drawings move..."), and the case-sensitive check turned correct On topic verdicts into "No matching quote" Off topic. When a verdict looks wrong, log the raw verdict and quote before the guard first.
  - **Jira's `/rest/api/3/search/approximate-count` lags.** It said 0 while sample issues still existed. Check a removal with `GET /rest/api/3/project/SECFIX` (404 when gone) or `POST /rest/api/3/search/jql`.
  - **A local live sweep with 20+ calls at once** gave one unexplained "fail" each on two pairs (likely provider rate limits; not investigated). Repeat a pair in smaller batches before calling it a page problem.

## Shell rules (paste into every agent brief)
- Never `rm` a variable or glob path. Use a literal absolute path, or `"${D:?}"/...`.
- No `$VAR`, `$(...)` or unquoted globs in the target of `rm`, `mv`, `cp` or a `>` redirect. Spell out the absolute path.
- No `cd "<dir>" && ...` chains. Use absolute paths, `git -C`, `npm --prefix`. One simple command per Bash call.
- Create and edit files only with the Write and Edit tools. No heredoc python, no `sed -i`, no `cat >`.
- Run Forge only through `"/Users/arvind/Documents/Hackathons/Codegeist 2026/codegeist-2026/scripts/forge.sh" "<repo dir>" <forge args>`. Never call `forge` directly and never `forge login`. Register, deploy, install and variables are unlocked (Dec 3); public posts, new accounts and the `cg26-clean` site are not.

## Status
Planning is done (Nov 28), and the advisor review is applied (see the last section of the build plan). The offline core is built and committed locally on Nov 28. It covers A0, F0, KG, E1, E2, A3a, V1, S1, U1, U2 and U3 on mock data, plus KG3, where the paper test passed on run 2. The kit is vendored at `v0.2.8` (Dec 4: `AppShell hideTitle`, first-call migrations on job calls, numbered running step, `KitHttpError`, lint fix; on Nov 28 it was v0.1.1, which used the preset's CJS interop, `getInstallId` and `AppShell compact`), the UI uses the real kit parts, and tests use the kit's own fakes. Also done, offline against the kit's fakes, are A1 (store), A3b (evidence job), A5 (seeder), A6 (eval backend), job registration, A2 (resolver, trigger, Jira and Confluence readers, flows) and A4 (the five actions, one manifest function each, and `prompts/agent.md`; `propose-evidence` waits on C3). The daily AI cap is 220,000 tokens from a measured 1,055 tokens per pair (`src/ai/budget.ts`), set in code with `init`; the eval runs once a day. The permission cache never uses a shared key: with no install id it is skipped (e34e65b). Live AI checks through the real kit adapter: 3 of 3 correct on rc1 (about $0.001) and again on v0.1.0 (about $0.0004). The UI polish pass (Nov 28) is done: skeletons in the final layout (46 measured parts, none moves more than 2 px), phone Plan cards, plain rule-test names, compact title, accent buttons. The second polish pass (Nov 29) is done: the Board opens on its 12 gaps (1,700 px, not 10,000; "All 110" is one click away), the score card lists where the points went, and the sample plan has a specific gap description and next step per item and four named owners. Every page state is captured in light and dark in `docs/screens/` (46 images) with 0 enabled text under 4.5:1; what still looks weak is listed in STATUS.md. Gate: kit:check clean, 51/51 test files, 550/550 tests, typecheck, lint and build green, and 124/124 rule tests. **Live since Dec 3:** app `ari:cloud:ecosystem::app/37311162-e7c1-46d8-8efb-522b88da66f1`, deployed to development (2.8.0, kit v0.2.2) and installed as one Jira-plus-Confluence installation on one-atlas-jjei and `cg26-build.atlassian.net`, with the Claude key set as an encrypted variable. Every UI flow works end to end on the site (seed 84, confirm to 94, close and recheck to 100 Yes, CSV, print, save assessment, Conditional date, remove and reload with no duplicates, evidence check, Check the math). Spikes and live numbers are in `spikes/RESULTS.md`. Check the math on the real model: 0 of 40 off-topic pairs called on topic, 83% accuracy. Gate (Dec 4): 51/51 test files, 553/553 tests, typecheck, lint, build, 124/124 rule tests, `forge lint` clean. Live dark captures are in `docs/screens/live/` (Dec 4). Outside MCP connects and answers, but from the empty Confluence installation (Q3, C3, check 13 blocked on that decision). Waiting: a Rovo-enabled site (check 12), the fresh-site runs (FT) and the final polish (P). Details, waiting items and open contract problems are in [docs/STATUS.md](docs/STATUS.md). Keep this section true after every wave.
