# Spike results

The spikes ran inside Pass Muster itself on the build site (`cg26-build.atlassian.net`, dev environment, app versions 2.1.0 to 2.4.0) on Dec 3 and 4, 2026, not as separate throwaway apps. Registering four extra apps would have added nothing, because the real app already contains each probe.

| Spike | Date | What was tried | Answer |
| --- | --- | --- | --- |
| C1 | Dec 3 | Closed SECFIX-2 and SECFIX-3, then SECFIX-1 and SECFIX-5, in Jira without pressing Recheck. | **Works.** `avi:jira:updated:issue` reached `src/handlers/trigger.ts` within about a minute each time, and the linked requirements moved to "Ready to confirm". The handler accepts the event with or without a changelog (`trigger.ts:32`), so whether this site sent `changelog.items` was not logged. Recheck Jira stays as the fallback. |
| C2 | Dec 3 | The seeded page "Draft security training policy" is published with the Confluence label `draft`; the evidence check read it through `GET /wiki/api/v2/pages/{id}?include-labels=true`. | **The label works.** The Board shows AT.L2-3.2.1 as "Evidence is a draft". A real unpublished Confluence draft and a "DRAFT" title were not tried; the app relies on the label only (design.md). |
| C3 | not run | A `CREATE` action through `rovo:mcp` needs an outside MCP client and outside access turned on in Connected apps. | **Pending on the owner.** `propose-evidence` stays out until it is tried. |
| C4 | Dec 3 | Export CSV and Print on the Plan tab, in headless Chromium through the owner's profile. | **Both work in Chromium.** Export CSV downloaded `pass-muster-plan-2026-12-04.csv` (13 lines). Print called `window.print()` with no sandbox error in the console; a real print dialog and Safari were not checked. |
| Q3 | not run | An admin turns on outside `rovo:mcp` access, then an outside client connects to `https://mcp.atlassian.com/forge/37311162-e7c1-46d8-8efb-522b88da66f1`. | **Pending on the owner** (an admin toggle plus a sign-in in an outside client). The Setup tab shows the address. |

## Live checks on the build site
- Seed: 84 of 110, plan answer No with 3 reasons, 12 SECFIX work items, 20 sample pages in the sample space.
- Close SECFIX-2 and SECFIX-3, confirm: 94, still No (2 reasons). Close SECFIX-1 and SECFIX-5, Recheck Jira, confirm: 100, Yes, with the "due in the last 14 days" warning for SECFIX-11.
- Save as assessment: "Last saved assessment: 100 on Dec 4, 2026". The saved record outlives Remove sample data, by design (it is a dated record, not sample data).
- Conditional status date Dec 1, 2026: "Close every plan item by May 30, 2027, 177 days left".
- Remove sample data, then Load sample company: 12 work items and 28 pages on the site afterward (20 sample, 8 Atlassian defaults), no duplicates.
- Check evidence on the reloaded sample (Dec 4, before the maintenance page fix): 12 points weak. AT.L2-3.2.1 draft (5), RA.L2-3.11.1 off topic (3), MP.L2-3.8.9 no evidence (1), and MA.L2-3.7.4 partly (3). The model asked for who scans the diagnostic media and what is recorded; the page now says both, and 8 of 8 repeated calls then said on topic.
- Second Remove and Load, then Check evidence (Dec 4, after the maintenance fix): 10 points weak. AT.L2-3.2.1 draft (5), RA.L2-3.11.1 off topic (3), MP.L2-3.8.9 no evidence (1), and AC.L2-3.1.7 partly (1; the page now says how admin use is enforced and logged). A search after the reload found 12 unique work items and 28 pages with no duplicate titles. The design's 9 points waits on a live recheck after the AI day resets (the meter was at 99%).
- Local 3x sweep of all 97 sample pairs: 92 always On topic, plus the two intended weak pairs. AC.L2-3.1.3 lost to the quote guard (the model capitalized "Drawings"; the guard is now case-insensitive), and IA.L2-3.5.11 and IA.L2-3.5.2 had one unexplained call failure each with 20+ calls at once.
- Check the math, real model (Claude Haiku 5.5): Pass Muster 0 of 40 off-topic pairs called on topic, 83% accuracy. Link exists: 12 of 40, 40%. Keyword match: 3 of 40, 28%.
- Rovo agent: the site shows no Rovo entry point (no Rovo button, `/rovo/chat` is a 404), so check 12 is pending on the owner.
