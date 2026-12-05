# Pass Muster: NIST 800-171 score and fix-plan tracker for Jira

Defense manufacturers and suppliers whose US Department of Defense contract names "Level 2 (Self)" must score themselves on 110 security requirements, and a senior person signs that number. Today the score lives in a spreadsheet and the fix work lives in Jira, so the two drift apart. One supplier reported 104 and a consultant later found −142. Pass Muster computes a working score from the Jira work that closes each gap. It answers in plain words, with the rule beside each reason, whether the open gaps may wait on a fix plan; a high score alone does not decide that. It flags done items whose evidence is missing, a draft, or about something else. It also lets a coding agent ask `what_if` before a change, so the agent stops when the change would cost the plan. The score and the plan rules are code with tests, never AI. Pass Muster is a working aid: the Affirming Official decides, and nothing is sent to the government.

Built for Atlassian Codegeist 2026, in the Apps for Specialized Industries category (defense manufacturers and suppliers). It claims two bonus prizes: Best app with Atlassian MCP (`rovo:mcp` plus a standalone tested `SKILL.md`) and the Rovo agent as an equal claim.

## For judges

| What | Where |
| --- | --- |
| Install link | `<INSTALL_LINK>` |
| Demo video (under 4:30) | `<VIDEO_URL>` |
| Sample data | Jira, then **Apps**, then **Pass Muster**, then **Setup**, then **Load sample company**. One click. **Remove sample data** deletes only what it made |
| Judge guide (7 steps) | [docs/judge-guide.md](docs/judge-guide.md), with the numbers you should see (checked on a brand-new site, Dec 5, 2026). A short copy is in the Setup tab. **Tick Confluence as well as Jira when you install** |
| Outside MCP client steps | [MCP setup](#connect-an-outside-mcp-client) below. An admin must turn on outside MCP access first |
| Standalone skill | [`skill/pass-muster/SKILL.md`](skill/pass-muster/SKILL.md) (MIT). It works with no app installed |
| What is sent to Anthropic | Only when a person presses **Check evidence**, and only while AI is on: the requirement ID, short name and text, plus up to 6 KB of the linked page or work item text. Nothing else is sent, and the score, plan check and `what_if` never call AI. Setup has an **AI off** switch. With AI off, every feature works except the On topic / Partly / Off topic verdict |
| What it stores | Requirement status, plan items, evidence links, check results and saved assessments, in this app's Forge SQL database on your site. **Do not store controlled information here** |
| What it is not | Not a certification, not legal advice, and not for Atlassian Government Cloud (Forge SQL is not supported there) |

### Connect an outside MCP client
1. A site admin opens Atlassian Administration, picks the organization, then Apps, then Sites, picks the site, then Connected apps, then **View app details** on Pass Muster. Under **Tools**, "Expose tools to MCP-compatible apps" reads Disabled by default; click **Enable tools**.
2. In the MCP client, add the server address shown in Pass Muster's Setup tab (**Connect an outside AI tool**, with a Copy button) and sign in with your Atlassian account when it asks.
3. Ask the client: "Use Pass Muster's what_if: what happens if IA.L2-3.5.3 becomes partly met, for remote and admin users only?"

## Status

Dates are in 2026. The full plan is [docs/build-plan.md](docs/build-plan.md).

- [x] Research, design and build plan written (Nov 28)
- [x] Kill gate step 1 pre-check (Nov 28; see below)
- [x] Kill gate step 2 pre-check (Nov 28; see below)
- [x] Kill gate step 4 on paper (Nov 28; see below)
- [x] Kill gate step 1 on build day (run Dec 3; the primary Revision 3 memo is still not public)
- [x] Kill gate step 2 on build day (run Dec 3)
- [x] Kill gate step 3, the paper test (Nov 28; see below)
- [x] Requirement table, engine and tests (acceptance check 2; Nov 28)
- [x] Standalone skill and its worked-examples test (check 3; Nov 28)
- [x] 40-pair evidence set written and frozen, with its hash (Nov 28)
- [x] Board, Plan, Check the math and Setup tabs on mock data (Nov 28; not yet wired to Forge)
- [ ] Spikes Q3 and C3 on Dec 1, then C1, C2 and C4 on Dec 2 to 4, on the `forge site provision` demo site. Needs the owner unlock (shared date Dec 1)
- [ ] App: Board, Plan, Check the math and Setup tabs; seeder; evidence check; actions; Rovo agent; `rovo:mcp`
- [ ] Fresh-site test run 1 (Dec 10, before the Dec 11 checkpoint)
- [ ] All 16 acceptance checks pass on brand-new sites, with and without Confluence (fresh-site test run 2, Dec 13)
- [ ] Kill gate step 1 re-run (Dec 14)
- [ ] Video recorded, then submitted on Devpost

## Kill gate results

| Step | Date | Result |
| --- | --- | --- |
| 1. Rule status (pre-check) | Nov 28 | **Pass.** The eCFR versions API for 32 CFR part 170 shows one amendment date, Dec 16, 2024, so 170.21 and 170.24 are unchanged. No public task force report was found. Deviation Revision 3 (Sept 3, 2026, read through a law-firm write-up, secondary) keeps the pause on outside assessments and says "The suspension does not affect the underlying requirements to comply with NIST SP 800-171 Revision 2." The closeout duty in clause 252.204-7021(d)(5) is verified in the deviation text on acquisition.gov |
| 1. Rule status (build day) | Dec 3 | **Pass.** `npm run rules:status`: 25 section versions across 25 sections, one amendment date, 2024-12-16. `RULES_CHECKED_ON` set to 2026-12-03. The primary Revision 3 memo is still not public: the DPAP index (`acq.osd.mil/dpap/dars/classdev/`) answers 403 to automated reads, the guessed Rev 3 paths under `DFARS_RFO/Part-240/` answer 404 (Rev 1 still answers 200), and a web search finds only secondary write-ups. So it stays quoted as "reported by"; look again with the Dec 14 re-run |
| 1. Rule status (re-run) | Dec 14 | Not run yet. A failure on this date drops the entry |
| 2. Crowding (pre-check) | Nov 28 | **Pass.** 614 public Codegeist 2026 repos. `cmmc`, `poam`, `sprs`, `800-171`, `"defense contractor"`, `"self-assessment"`, `fedramp`, `dfars`: 0 each. `nist` gives 3 and `defense` gives 6, all unrelated (read). We re-read ControlProof, ComplianceMesh, EvidenceDesk, Audit Ready, Evidence Pack and ReAttest. None uses a government scoring method, a plan-eligibility rule or a closeout deadline. Outside the contest, Bastion and DefectDojo Pro already apply the plan rules (advisor review, Nov 28), so the claim is narrowed: Pass Muster is the only one we found that computes this from live Jira fix work and answers an AI agent's what-if before it makes a change |
| 2. Crowding (build day) | Dec 3 | **Pass.** `npm run crowding`: 16 unique repos across the terms, 2 of them ours. `cmmc`, `poam`, `sprs`, `800-171`, `"defense contractor"`, `"self-assessment"`, `fedramp` and `dfars` hit only our own repo. The 14 others were read by hand (description and README): vulnerability triage, chargeback disputes, a security war room (NIST SP 800-61 incident postmortems), legal citations, drawing changes, coding briefs, change evidence (an SP 800-53 to ISO 27001 crosswalk), a claim checker, repo security, aviation Part 145 release gates, a campus site, a DevSecOps guard, an evidence desk and release confidence. None uses a government scoring method, a plan-eligibility rule or a closeout deadline |
| 3. Evidence paper test | Nov 28 | **Pass on the second run.** Pass means at most 1 wrong of 10 and zero Off topic pairs called On topic. Run 1 failed: 2 wrong, and one keyword-sharing Off topic pair (building HVAC contractors for "supervise maintenance personnel") was called On topic. As section 7 of the design allows once, the prompt gained one rule: the requirements protect information systems and their data, so a careful process for production machines, buildings or office logistics is Off topic. Run 2: 1 wrong of 10 (the same HVAC pair, now called Partly), 0 Off topic called On topic, 0 failed calls. `claude-haiku-5-5`, effort low; both runs cost about $0.003 |
| 4. Storyboard check | Nov 28 | **Pass on paper.** Day Zero opens on a regulator's warning with voice-over and a sweep. Pass Muster opens on three settlement-fact cards with voice (no product screen), then the board at 94 with the plan still not allowed; the screen layout and closing line also differ. (Opener changed by the advisor review on Nov 28; the Dec 4 check re-reads it.) Re-check against the final scripts on Dec 14 |

## Develop

Requirements: Node 22 (22.23 or later). Forge does not support the Node 23 on this Mac. Run `npm install` once.

```
npm run gate:local   # unit tests + typecheck + lint + build
npm run gate         # the same plus forge lint (needs the Forge CLI)
```

See [CLAUDE.md](CLAUDE.md) for the full operating manual. [docs/build-plan.md](docs/build-plan.md) is the source of truth.

## License

MIT. See [LICENSE](LICENSE).
