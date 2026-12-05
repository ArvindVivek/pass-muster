# Pass Muster: Devpost submission (pre-filled)

Placeholders are for URLs only: `<INSTALL_LINK>`, `<VIDEO_URL>`, `<REPO_URL>`, `<SKILL_REPO_URL>` and `<APP_ID>`.

Every number below is a measured result: 124 rule tests from the build, and the evidence-check numbers from the live Check the math run on the build site (`spikes/RESULTS.md`, Dec 4). If fresh-site test run 2 (Dec 13) measures different numbers, paste those instead; never paste a target as a result. Re-check all wording against [research.md](research.md) on Dec 20.

---

## Project name
Pass Muster

## Tagline (under 60 characters)
NIST 800-171 score and fix-plan rules, from your Jira work

## Category
Apps for Specialized Industries (defense manufacturers and suppliers)

## How it meets the technology requirement
Pass Muster is a new app built on Atlassian Forge during the submission period (first deploy Dec 3, 2026). It integrates with Jira (required), Confluence (optional) and Rovo:
- **Jira:** a `jira:globalPage` in Custom UI, a product-event trigger on work item updates, and reads with the user's own permissions (`asUser()`).
- **Confluence:** the sample company's evidence pages, read for the evidence check.
- **Rovo:** a `rovo:agent` with five read-only actions, and a `rovo:mcp` server that serves the same five tools to outside AI clients.
- **Forge platform:** Forge SQL as the source of truth, Forge KVS for settings, a Forge queue consumer for long jobs and a scheduled trigger that resends stuck ones.

One installation covers Jira and Confluence. The only outside host is `api.anthropic.com`, for the optional evidence check.

## Bonus prizes claimed
**Best app with Atlassian MCP (`rovo:mcp`).**
- Evidence: the app declares one `rovo:mcp` module (`co-mcp`) that serves five read-only tools: `get-score`, `check-plan`, `list-gaps`, `shortest-path` and `what-if`.
- An outside MCP client connects to `https://mcp.atlassian.com/forge/<APP_ID>` with OAuth, and each tool runs with the caller's Jira permissions.
- Outside access is off until a site admin turns it on (Connected apps, Pass Muster, **Enable tools**). On our test site, the outside client's `get-score` gave the same 84 as the Board.
- Near the end of the video, a coding agent calls `what-if` before a sign-in change and stops. The setup steps are in the README.
- A standalone, MIT-licensed `SKILL.md` with 12 tested worked examples is at `<SKILL_REPO_URL>`. It works with no app installed.

**Best Rovo agent (an equal claim).**
- Evidence: the `rovo:agent` module "Pass Muster" uses the same five actions. Every number it gives comes from an action, never from the model.
- Conversation starters include "What happens if we drop multi-factor sign-in for staff?"
- Its actions are the same code the MCP tools run, so it gives the Board's numbers. The video shows it answering the same what-if in Jira.

## Links
- Install: `<INSTALL_LINK>`
- Video: `<VIDEO_URL>`
- Code: `<REPO_URL>`
- Standalone skill: `<SKILL_REPO_URL>`

## What it does
Defense manufacturers and suppliers whose US Department of Defense contract names "Level 2 (Self)" must score themselves on 110 security requirements from NIST SP 800-171. A senior person, the Affirming Official, signs that number. Today the score lives in a spreadsheet and the fix work lives in Jira, so the two drift apart. One supplier reported 104, and a consultant later found −142. It paid $4.6 million, and MORSE admitted those facts in its settlement.

Pass Muster computes a **working score** from the Jira work that closes each gap. It also answers the question a high score alone does not: **may these open gaps wait on a fix plan?** (The rules call a fix plan a POA&M.) The answer is Yes or No, with each reason in plain words and its section of 32 CFR part 170 beside it. For example: "Multi-factor sign-in is worth 5 points, so it cannot wait on a plan." That is why a company at 94 of 110 can still be told No. A few outside tools apply these rules too; Pass Muster is the only one we found that computes this from live Jira fix work and answers an AI agent's what-if before it makes a change.

- **Board:**
  - The score, the plan answer and the shortest path to a plan that is allowed.
  - All 110 requirements, each linked to its Jira work item.
  - When a work item is done, the requirement is marked "Ready to confirm". It never counts until a person confirms; nothing flips to Met by itself.
- **Plan:**
  - The fix-plan table, with the 180-day deadline once you have a Conditional status date.
  - Rows due after the deadline are flagged, and rows due in the last 14 days are warned.
  - CSV export, a printable page with a signer line, and dated saved assessments kept apart from the working score.
- **Weak evidence:**
  - Pass Muster flags done items whose evidence is missing, still a draft, or about something else.
  - The last flag is an optional AI check that must quote the page word for word, or its verdict is thrown out.
  - The flags are summed into one line, such as "21 points rest on weak evidence", so the score never hides how much of it rests on weak proof.
- **Check the math:**
  - Every rule as a tested function next to its section number.
  - The evidence check measured on a frozen, hashed set of 40 labeled pairs, beside two simple baselines.
- **For agents:**
  - `what_if` tells a coding agent, before it changes anything, what a change would do to the score and the plan.
  - The same tools serve the Rovo agent, an outside MCP client and a standalone skill.

Load the sample company with one click to try it all. Pass Muster is a working aid: the Affirming Official decides, and nothing is sent to the government.

**Impact, and its limits.** Pass Muster is for defense manufacturers and suppliers that already track fix work in Jira. It runs on commercial Atlassian Cloud only, not Atlassian Government Cloud. A list of unmet requirements is sensitive security data, so the score and the fix-plan check run in code on your site and work with AI switched off; only the optional evidence check sends text to an AI model.

## How we built it
- **Forge, Node 22, TypeScript.**
  - One Jira global page in Custom UI (React 18, Atlaskit, design tokens for light and dark).
  - Forge SQL as the source of truth, and KVS for settings.
  - A product-event trigger for done work items, plus a Recheck Jira button, because product events can arrive minutes late.
  - A queue consumer for long jobs (seeding, evidence checks, evals), and a scheduled reaper.
- **A pure rule engine.**
  - Scoring (32 CFR 170.24, including the two partial-credit cases), plan eligibility (170.21), the 180-day dates and `what_if` live in one module with no Forge imports.
  - Every rule constant carries its section number.
  - 124 tests pin each rule, and the test names feed the Check the math page.
- **One surface for people and agents.**
  - The Rovo agent and the `rovo:mcp` server use the same five `GET` actions.
  - `what_if` takes a small typed grammar (`IA.L2-3.5.3=not_met:mfa_remote_privileged`), because Rovo action inputs are scalars, and it returns typed errors instead of guesses.
  - Identity always comes from the Forge context.
- **AI only where judgment is needed.**
  - The evidence check calls Anthropic's Claude (a fast model) through a shared adapter with strict structured output.
  - It runs with a per-site daily token cap, a cache keyed by a content hash, and a quote guard that rejects any quote not found in the source.
  - It runs only when a person presses Check evidence, and it can be switched off.
- **Standalone skill.**
  - `SKILL.md`, with its requirement table generated from the engine's table so the two cannot drift.
  - 12 worked examples run against the engine with no Forge code loaded.

## Challenges we ran into
- **Reading the rule, not the vendor blogs.**
  - Several public calculators say there is no partial credit. The regulation gives partial credit to two requirements, and only one of them may then wait on a plan.
  - We built every rule from the eCFR text and pinned it with a test named after its section.
- **Rovo action inputs are scalars.** `what_if` needed a list of changes, so we designed a short string grammar with clear errors.
- **Keeping AI honest.** The model must quote the evidence exactly, or the verdict is dropped. The labels were frozen and hashed before the prompt was written.
- **A score people trust.**
  - A done work item does not change the score until a person confirms it, and the board shows who confirmed and when.
  - The working score and a saved assessment are always shown as two different things.
- **Plain language for a field full of acronyms.** "Fix plan", not "POA&M", and "multi-factor sign-in", not "MFA". Each term is explained once at first contact.

## Accomplishments that we're proud of
- **The 94-but-still-No moment, from live Jira work.** The app teaches the rule that a high score alone does not decide, and the score moves only when a person confirms finished Jira fix work.
- **The agent that stopped.** A coding agent asks `what_if` before weakening sign-in, and stops at "97 of 110 (−3), plan no longer allowed".
- **124 rule tests,** each labeled with its section of 32 CFR part 170 and shown in the app.
- **Measured evidence check.** On a frozen 40-pair set, Pass Muster called 0 of 40 off-topic pairs on topic, against 12 for "a link exists" and 3 for keyword matching, with 83% accuracy versus 40% and 28%. Judges can rerun it on their own site from Check the math.
- **One-click sample company,** that removes only what it made, and works on sites without Confluence.

## What we learned
- Outside assessments are paused, but the self-score, the yearly sign-off and the contract's closeout duty are not. The rule date belongs on every page.
- The most useful AI here is small and checkable: a quoted verdict on one page against one requirement, never the score itself.
- Agents need a "should I?" tool more than a "what is?" tool. `what_if` is the one we would keep if we could keep only one.

## What's next for Pass Muster
- Watch Revision 3 of the class deviation and any change to part 170, and ship rule updates with the date.
- Support more than one system scope per site.
- Let an agent propose an evidence link that a person confirms (`propose-evidence`), if Atlassian's MCP supports confirmed writes.
- Read evidence from more places people keep it, such as Jira Service Management and attachments.
- Talk to compliance leads at small defense suppliers who already use Jira about what they would need before relying on it.

## Built with
Atlassian Forge, Jira, Confluence, Rovo agent, rovo:mcp (Atlassian MCP), Forge SQL, Forge KVS, Forge events and queues, Custom UI, React, Atlaskit, Atlassian design tokens, TypeScript, Node.js, Vite, Vitest, Anthropic Claude, Model Context Protocol

## Testing instructions for judges (judge guide)
The full guide, with the numbers you should see, is `docs/judge-guide.md` in the repository. Checked step by step on a brand-new site on Dec 4, 2026.

1. Install from `<INSTALL_LINK>`. **Tick Confluence as well as Jira.** Open Jira, then **Apps**, then **Pass Muster**, then **Setup**, and click **Load sample company**. The Board shows 84 of 110, and the fix plan answer is No.
2. On **Board**, mark any requirement Not met, and watch the working score and the plan reasons. Use **Undo** to go back to 84.
3. In Jira, move SECFIX-2 and SECFIX-3 to Done. In Pass Muster, press **Recheck Jira**, then **Confirm** each one. You will see 94, with the plan still not allowed (2 reasons).
4. Press **Check evidence** and read the weak-evidence list. A Met row with no evidence link counts as weak, so the two rows you just confirmed add 10 points unless you pasted a link.
5. Edit a good evidence page (for example "Incident response plan") to be about something else, and check again. Only the changed page is read again.
6. Open Rovo, choose the Pass Muster agent, and ask "What happens if we drop multi-factor sign-in for staff?" Without Rovo, ask an outside AI tool instead (below).
7. Open **Check the math**: 124 of 124 rule tests, and how often the evidence check catches off-topic evidence.

Optional: to connect an outside MCP client, a site admin first turns on outside access: Atlassian Administration, pick your organization, then **Apps**, **Sites**, your site, **Connected apps**, **View app details** on Pass Muster, and under **Tools** click **Enable tools** ("Expose tools to MCP-compatible apps"). Then copy the address from **Connect an outside AI tool** on Setup into the client and sign in.

**What is sent to Anthropic:** only when you press Check evidence, and only with AI on, the requirement text and up to 6 KB of each linked page. Turn AI off in Setup to send nothing.

**Data:** stored in this app's Forge SQL on your site. Do not store controlled information in it.

**Not supported:** Atlassian Government Cloud.
