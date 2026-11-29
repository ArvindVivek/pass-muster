# Closeout build status (Nov 28, 2026)

The offline core is built and committed. Nothing is deployed, nothing is pushed, and no remote exists.

## How the gate was run
`PATH=/opt/homebrew/bin:/usr/bin:/bin npm --prefix <repo> run gate:local` (Node 23.6.1), which runs test, typecheck, lint and build. The exit code was checked each time, and test files were counted against the files on disk. Each commit below was checked out alone in a scratch worktree and passed the gate, except V1, which was measured together with S1.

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

Typecheck, lint (0 warnings) and the build passed at every commit.

### Notes on what was verified
- **E1:** all 110 rows and point values come from 32 CFR 170.24 (eCFR) and the NIST SP 800-171 r2 CSV. Each source has a URL, a sha256 and a retrieval date in `src/engine/data/sources.json`. The DoD Assessment Methodology PDF answers 403 to scripts, so short names come from a secondary copy (University of Hawaii). That copy was cross-checked against the names the rule writes inline, with 0 mismatches. **Recheck against the DoD PDF by hand before submission.**
- **UI:** every tab was screenshotted live in mock mode (`npm --prefix static/co-home run dev:mock`), in light and dark. A blank page was found and fixed: Atlaskit icons are CommonJS, and Vite 8 handed React the whole exports object. `vite.config.ts` now sets `legacy.inconsistentCjsInterop`. Not yet seen live: the production build inside Jira's iframe (it needs a site).
- **KG3 paper test:** run 1 failed (2 of 10 wrong; an HVAC-contractor page was called On topic for MA.L2-3.7.6). The prompt got one scope rule, as the design allows once. Run 2 passed: 1 of 10 wrong, and 0 Off topic pages were called On topic. Both runs together cost about $0.003. The 40-set was never used for tuning. Details are in the README kill-gate table.

## Waiting on the kit
- `npm run sync-kit` and `kit:check`: `forge-agent-kit` has no `v0.1.0` tag yet (its last commit is the rc1 status), and `src/kit/` does not exist.
- The real kit UI parts (`AppShell`, `LoadingState`, `EmptyState`, `ErrorState`, `SampleLimitReached`, `LimitsLine`, `JobProgress`). Until the sync, `static/co-home/src/kitui.tsx` stands in for them; swap it out after the sync.
- `getLlm().generateJSON`, jobs (`defineJob`, `enqueue`, `getJob`, `reap`), caps, `runEval`, `lastEval`, `canRerun` and the `ensure*` seed helpers. A3b, A5, A6 and the eval job build against them.

## Waiting on a site or an account
- Owner unlock (Dec 1): the spikes Q3, C3, C1, C2 and C4 (SP); every deploy; checks 5 to 16 on the dev site; and fresh-site runs FT1 and FT2.
- `forge lint`: the one-time analytics answer (above).
- Kill-gate steps 1 and 2 on build day (`npm run rules:status`, `npm run crowding`). They need network access only, on Dec 1.

## Next work package
**A1, the store** (opus). It covers the Forge SQL schema, the repository, KVS settings and the state loader. It can be written and unit-tested offline against a mocked `@forge/sql`; check 5 waits on the site. After A1 comes the kit sync on Dec 5, which F0 runs, then A5 and A2.

## Plan and contract problems to settle
Items 1 to 6 were found in an earlier part of this session. Recheck the details in the named files before acting on them.
1. The `kit:check` and `sync-kit` paths do not match between the plan and the kit's script. Settle this before Dec 5.
2. The queue naming differs: `co-jobs` versus `kit-jobs`.
3. The `LimitsLine` text differs between the design and the kit.
4. The kit uses React 19, but Closeout uses React 18.
5. The `mustClose` order is not pinned the same way in the design and in the engine.
6. The eval rerun limit in `canRerun` is 2 per day in one place and 1 in another.
7. Node: CLAUDE.md says Node 22 for every npm command, but the gate now runs on Node 23.6.1 with happy-dom. Forge commands still need Node 22 or 24.
8. `AssessmentRow` was added to the contracts for saved assessments.
9. A0 was committed before it was gate-verified. It passes now.
10. The section citations in `rules.ts` should get one human read against the eCFR.
11. The fast tier runs with thinking disabled. The paper test passed on that setting.
12. `App.tsx` and `main.tsx` were treated as seams and edited by the main session.
13. The DoD guide is blocked, so short names come from a secondary source (see E1).
14. S1 extended the examples contract with `reportable` (needed to show the CA.L2-3.12.4 gate) and an optional `planDue`.
15. UI copy: the Board's list and the Plan's "Gap" column show the official short names (for example "Multifactor Authentication"). The plain names ("Multi-factor sign-in") show only under the ID. P should decide which name leads.
