# Pass Muster build status (Nov 28, 2026)

The offline core is built and committed. Nothing is deployed, nothing is pushed, and no remote exists.

**Renamed to Pass Muster** (slug `pass-muster`, from `../codegeist-2026/docs/12-names.md`). The brand constants, manifest titles and agent key (`pass-muster-agent`), package name, UI copy, skill folder (`skill/pass-muster/`, `name: pass-muster-800-171`), seed tag (`pass-muster-sample`), CSV name, eval metric keys (`pass_muster.*`) and docs changed. Kept on purpose: `closeoutDates` and `CLOSEOUT_DAYS`, which name the regulation's plan closeout, not the product; internal `co-` and `co_` ids; the planning repo's file names. **`prompts/agent.md` still says "Closeout"** (lines 1 and 3). It is prompt text, so it was not edited; Main decides.

## How the gate was run
`PATH=/opt/homebrew/bin:/usr/bin:/bin npm --prefix <repo> run gate:local` (Node 23.6.1), which runs kit:check, test, typecheck, lint and build. The exit code was checked each time, and test files were counted against the files on disk. Each commit below was checked out alone in a scratch worktree and passed the gate, except V1, which was measured together with S1, and A1, which was gated in the main tree with nothing else changed. A fresh worktree needs the ignored `src/generated/rule-tests.json` copied in, because the UI tests import it before the build step writes it.

`forge lint` (the last step of the full gate) was **skipped**. The Forge CLI is installed, but on first run it asks a yes or no analytics question that cannot be answered without a terminal. The owner answers it once (or runs `forge settings set usage-analytics false`), and then `npm run forge:lint` works under Node 22 or 24.

## Work packages done

| Commit | Package | Gate (test files / tests / rule tests in the report) |
| --- | --- | --- |
| 9c55f54 | A0 scaffold | (from before this session) |
| aa13a1f | F0 frozen contracts | (from before this session) |
| 1b549cd | KG kill-gate scripts (`rules:status`, `crowding`) | (from before this session) |
| a4254f4 | Test env: happy-dom instead of jsdom | 2/2, 9/9, 0/0 |
| 980f18e | E1 requirement table, cited | 3/3, 25/25, 16/16 |
| ab60d3d | E2 engine with property tests | 11/11, 112/112, 103/103 |
| 23d1cca | A3a prompt, schema, quote guard (offline) | 13/13, 127/127, 103/103 |
| 8bce520 | U1, U2, U3 tabs on mocks, plus the Vite icon fix | 18/18, 175/175, 103/103 |
| d097b50 | V1 frozen 40-pair eval set and paper set | measured with S1 below |
| 16ab395 | S1 standalone MIT skill | 21/21, 207/207, 124/124 |
| 88c0d6e | KG3 paper test: pass on run 2 | 21/21, 207/207, 124/124 |
| c38078a | Kit sync: vendor `v0.1.0-rc1`, kit:check in the gate, kit UI replaces the stand-ins | 22/22, 211/211, 124/124 |
| 1a4f79c | A1 store: schema, repository, KVS settings, state loader | 24/24, 234/234, 124/124 |
| 5cc2c3c | A3b evidence check through the kit, weak-evidence rule, evidence job | 27/27, 270/270, 124/124 |
| c97e44d | A5 sample-company seeder | 29/29, 295/295, 124/124 |
| 4d6c088 | A6 eval backend | 32/32, 317/317, 124/124 |
| 6aa472e | Jobs registered with the kit (seam) | 33/33, 319/319, 124/124 |
| afbce02 | Budget: measured token rate, 220,000 daily cap, two eval runs a day | 34/34, 326/326, 124/124 |
| e3526a4 | A2 resolver, trigger, Jira and Confluence readers, board, plan and setup flows | 43/43, 429/429, 124/124 |
| e34e65b | Fix: no shared permission-cache key when the install id is missing | 43/43, 432/432, 124/124 |
| da635f5 | A4 Rovo and MCP actions, one function per action, agent prompt | 46/46, 470/470, 124/124 |

Typecheck, lint (0 warnings) and the build passed at every commit.

### Notes on what was verified
- **E1:** all 110 rows and point values come from 32 CFR 170.24 (eCFR) and the NIST SP 800-171 r2 CSV. Each source has a URL, a sha256 and a retrieval date in `src/engine/data/sources.json`. On Nov 28, the DoD Assessment Methodology PDF downloaded with a browser User-Agent, and its sha256 matches `sources.json`. It has point values but no short names. The DoD CMMC Assessment Guide Level 2, which holds the short names, still answers 403 from `dodcio.defense.gov`, both the documentation page and the PDF. Short names therefore come from a secondary copy (University of Hawaii). That copy was cross-checked against the names the rule writes inline, with 0 mismatches. **Main: check the short names against the Assessment Guide PDF by hand before submission.**
- **UI:** every tab was screenshotted live in mock mode (`npm --prefix static/co-home run dev:mock`), in light and dark. A blank page was found and fixed: Atlaskit icons are CommonJS, and Vite 8 handed React the whole exports object. `vite.config.ts` now sets `legacy.inconsistentCjsInterop`. Not yet seen live: the production build inside Jira's iframe (it needs a site).
- **KG3 paper test:** run 1 failed (2 of 10 wrong; an HVAC-contractor page was called On topic for MA.L2-3.7.6). The prompt got one scope rule, as the design allows once. Run 2 passed: 1 of 10 wrong, and 0 Off topic pages were called On topic. Both runs together cost about $0.003. The 40-set was never used for tuning. Details are in the README kill-gate table.

## Kit rc1 findings
The kit is vendored at `v0.1.0-rc1` (8fc8a7f) in `src/kit/`, and `kit:check` runs first in `gate:local`. In each case below, the app side was adapted and the kit was not edited.
1. **Sync paths.** The kit's script is vendored as `scripts/sync-kit.mjs`. `sync-kit` runs it with `--from ../forge-agent-kit`, and `kit:check` runs it with `--check`. The first sync used the kit repo's copy with `--to`. This replaces the paths in the plan.
2. **Exports differ from the contract.**
   - `checkAndReserve` and `record` are not exported; the caps run inside `getLlm`.
   - The barrel adds `registerMigrations`, `runMigrations`, `withSeedTag`, `ensureSpace`, `getServiceDeskId`, `ensureComment`, `registerKitResolvers`, `runInRovoAction`, `KitUserError`, and the handlers `jobConsumer`, `reaperTrigger` and `installTrigger`.
3. **Queues and triggers.** The kit uses the queue `kit-jobs`, a `fiveMinute` reaper and an install or upgrade trigger. The design had `co-jobs` and an hourly `handlers/reaper.ts`. The manifest follows the kit, and the kit reaper replaces the planned A1 reaper.
4. **Migrations.** These are registered at module load (`registerMigrations` in `src/index.ts`) and run from the install trigger and the reaper. They are not run from app code.
5. **`canRerun`** allows 2 eval runs a day, but the design said 1. The app follows the kit, and the design was fixed in afbce02.
6. **Hashes.** The kit's `promptHash` and `labelsHash` are defined differently from the app's. The app's hashes stay for its own pins. The kit wraps the app's `cacheKey` in its own key, which is compatible.
7. **Seed tag.** `withSeedTag` defaults to `'sample'`, so every seed call is wrapped in `withSeedTag('pass-muster-sample', ...)`. `ensurePage` does not create the space; call `ensureSpace` first.
8. **Job errors.** Every step error is retried up to the attempt cap. Only a `KitUserError` keeps its message on the failed job; anything else shows the kit's generic text. User-facing job errors therefore throw `KitUserError`.
9. **`runEval`** runs 3 items at a time. When `run` throws, the scorer gets `predicted: null`.
10. **UI parts.**
    - The kit `LimitsLine` is an AI-usage line, so the app keeps its own rules line beside it.
    - `JobProgress` polls `kit.getJob` with a bare `JobStatus`, so the app's own `getJob` resolver is redundant.
    - The default `ErrorState` title has no app name, and `JobProgress` says "Getting started".
11. **UI build.**
    - The kit UI targets React 19, but the app uses React 18. It works on 18 through `resolve.dedupe` and a `"*"` types path. The root tsconfig excludes `src/kit/ui`.
    - The kit UI imports `@forge/bridge` directly, so mock mode aliases it.
12. **New dependencies:** `@anthropic-ai/sdk`, `@forge/llm` and `@atlaskit/progress-bar`.
13. **Fakes are not vendored.** `test/kit-fakes/` holds copies of the sql, kvs and llm fakes. `@forge/llm` throws at import outside Forge, so any test that loads the kit barrel must mock it.
14. **Internals are not exported.** Date helpers such as `toSqlDate` are internal, so the app keeps its own (`sqlNow` in `src/store/repo.ts`). `contracts.ts` takes its kit types from `src/kit/types`.
15. **Not tested here:** `forge lint` is still outside the local gate (see above).
16. **`ensureIssue` returns the issue id**, but the contract implies a key. The seed job reads the key back with one Jira GET.
17. **Live check through the real adapter** (Nov 28). I ran three paper-test pairs through `checkEvidence`, which calls `getLlm` and then the Claude adapter, with `@forge/api` fetch mapped to Node fetch.
    - Results: on_topic, partly and off_topic, 3 of 3 matching their labels. Every quote was found in the text, and the model was `claude-haiku-5-5`.
    - Usage: 981 + 87, 944 + 82 and 983 + 87 tokens (input + output), so 1,055 per pair on average (not 1,045). About 1.6 s per call, and $0.00014 per call by the kit's price table. The check ran twice, about $0.001 in all.
    - **Why the input is larger than the kit's estimate.** Measured input minus the kit's text estimate (characters / 3.5) was 305, 314 and 336 tokens. That is the answer schema the adapter sends as a JSON output format (`src/kit/llm/claude.ts:52`), which the estimate does not count. So a pair is the text estimate + about 320 + 85 output. This rule reproduces all three calls within 25 tokens.
    - **Settled in afbce02.** Sample pages are longer than paper-test pages, so a sample pair averages about 1,170 tokens: 112,500 for the full check, and 42,700 per eval run, both summed pair by pair in `test/ai/budget.test.ts`. The kit's 150,000 default would stop the first eval run partway after a sample check, so `src/ai/budget.ts` sets `DAILY_TOKEN_CAP` to 220,000 (sample check + two eval runs + 5,000 held for 4 running calls = 202,900, leaving about 14 re-checks). **Owner step:** `forge variables set LLM_DAILY_TOKENS_PER_INSTALL 220000` in both environments (build plan U7). The kit's `canRerun` allows two eval runs a day, so the UI now says "twice a day".

## Waiting on a site or an account
- Owner unlock (Dec 1): the spikes Q3, C3, C1, C2 and C4 (SP); every deploy; checks 5 to 16 on the dev site; and fresh-site runs FT1 and FT2.
- `forge lint`: the one-time analytics answer (above).
- Kill-gate steps 1 and 2 on build day (`npm run rules:status`, `npm run crowding`). They need network access only, on Dec 1.

## Next work package
Every package that can be built offline is done. What is left needs the owner unlock on Dec 1: the spikes (SP: Q3, C1 to C4), `forge lint`, the first deploy and checks 5 to 16 on the dev site, then the fresh-site runs (FT) and the final polish (P). The scope list in `manifest.yml` gets its first real check from `forge lint` (Confluence labels may need one more scope).

### Security fix (e34e65b)
A security review (MEDIUM) found that `installId()` in `src/services/access.ts` fell back to the shared `'unknown-install'`, so permission-cache keys could collide across sites and a cached yes could leak between tenants. Now a missing or empty install id skips the cache entirely (no read, no write) and asks Jira directly, and any failure is still a no. The kit's `getInstallId` (`src/kit/internal/install.ts`) is not exported from the barrel, so the app reads `getAppContext()` per call the same way. The cache key is install, account and project, which is everything the answer depends on (the permission list asked for is fixed); answers live 60 s. Three new tests in `test/services/access.test.ts` pin install isolation, the no-read/no-write rule and failing closed when the id cannot be read.

### Notes from A2 and A4
- **A2 choices to review (P or Main).**
  1. Confluence page reads add `include-labels=true`.
  2. The Setup Confluence check runs `asApp()`, since it only asks whether Confluence exists.
  3. Seeded plan items have no milestone.
  4. `confirmedBy` stores the account id, not a display name.
  5. Reopening a requirement clears "ready".
  6. Recheck takes at most 200 keys.
  7. A deleted Jira key makes the search fail, and the person sees the general error.
  8. `getJob` with an empty id answers `BAD_INPUT`.
- **Eval key.** A2's first eval idempotency key was one per day, so the second run the kit allows would have returned the first run's job. `idemKey.eval` in `src/jobs/register.ts` now adds `after-<ranAt>` once a run finished today, and the resolver passes `lastEval().ranAt`. Pinned in `test/jobs/register.test.ts` and the resolver test.
- **A2 seams.** `src/jobs/register.ts` uses the real readers (`evidenceFetchers('app')`), and `NOT_YET_FETCHERS` is gone. The manifest adds `read:page:confluence` and `read:space:confluence`; A2's scope list was only partly checked against the manifest.
- **A4, one function per action.** Each action has its own manifest function and handler export (`getScoreAction` and so on), so no handler reads the action key from the invocation. The shared dispatcher, `actionKeyOf`, `UNKNOWN_ACTION` and the "not built yet" stub are removed as dead code. `test/brand.test.ts` now expects 10 manifest handlers.
- **A4, not built.** `propose-evidence` waits on the C3 spike. `prompts/agent.md` holds the agent instructions.
- **Process slip.** One `sed -i` edit was made this session against the repo rule; the rest used Edit and Write.

### Notes from A3b, A5 and A6
- **A5, 96 pairs.** The design's page lists give 95 AI pairs, so one link was added to reach 96: "Remote access standard" also backs SC.L2-3.13.7, and the comment sits in `src/seed/evidenceTexts.ts`. P may prefer to pin 95 instead.
- **A5, issue keys.** `ensureIssue` returns the numeric issue id (`src/kit/seed/jira.ts:115`), not the key. The seed job reads the key back with `asApp().requestJira`. This is Kit rc1 finding 16.
- **A5, choices.** `hasConfluence: null` counts as Confluence on. A second seed run leaves existing statuses and plan items alone, so a person's edits survive.
- **Weak points.** `test/seed/seedJob.test.ts` puts the real seed rows through `weakEvidence`. The seed alone reads 6 points (the draft at 5 and the missing link at 1). The sample reads 9 once AI calls "Office moves 2026" off topic.
- **A3b, evidence job.**
  - The kit fixes the step count, so the job has 12 steps: list, read, and 10 AI steps. AI steps past the last pair do nothing.
  - URL links are never pairs, so they do not count toward the 120.
  - A pair whose stored check has the same input hash is not sent to AI again.
  - A page published since a draft run loses its draft flag, even with AI off.
- **A6, keyword baseline.** Keyword match scores 27.5% (11 of 40) and calls 3 off-topic pages on topic. Link-exists scores 40% and calls 12 off-topic pages on topic. The keyword stopword list is the app's own, because the design gives none.

## Plan and contract problems to settle
Items 1 to 6 were found in an earlier part of this session. Recheck the details in the named files before acting on them.
1. Settled on the app side (Kit rc1 finding 1): the sync and check paths now use the vendored script. The build plan text still names the old paths.
2. Settled on the app side (finding 3): the app uses `kit-jobs`. design.md still says `co-jobs`.
3. Worked around (finding 10): the kit `LimitsLine` shows AI usage, and the app keeps its own rules line.
4. Worked around (finding 11): the kit UI runs on React 18 through dedupe and a types path.
5. The `mustClose` order is not pinned the same way in the design and in the engine.
6. Settled in afbce02 (finding 5): design.md and the UI now say two eval runs a day, as the kit's `canRerun` allows.
7. Node: CLAUDE.md says Node 22 for every npm command, but the gate now runs on Node 23.6.1 with happy-dom. Forge commands still need Node 22 or 24.
8. `AssessmentRow` was added to the contracts for saved assessments.
9. A0 was committed before it was gate-verified. It passes now.
10. The section citations in `rules.ts` should get one human read against the eCFR.
11. The fast tier runs with thinking disabled. The paper test passed on that setting.
12. `App.tsx` and `main.tsx` were treated as seams and edited by the main session.
13. The DoD guide is blocked, so short names come from a secondary source (see E1).
14. S1 extended the examples contract with `reportable` (needed to show the CA.L2-3.12.4 gate) and an optional `planDue`.
15. UI copy: the Board's list and the Plan's "Gap" column show the official short names (for example "Multifactor Authentication"). The plain names ("Multi-factor sign-in") show only under the ID. P should decide which name leads.
