# Judge guide

A fifteen-minute walkthrough. You need a Jira site with Confluence (the free plans work) and
Rovo, if you want to try the agent. Each step below was checked on a brand-new site (Dec 4, 2026).

Pass Muster is for defense manufacturers and suppliers. It works out their NIST SP 800-171 score
(110 security requirements, scored by the rule in 32 CFR 170.24) from the fix work they already
track in Jira, and it says whether the gaps left may wait on a fix plan, a dated list of small
gaps the company promises to close later (32 CFR 170.21). The score and the plan answer come from
fixed rules, never from AI.

## 1. Install

1. Open the install link in the [README](../README.md#for-judges).
2. Choose your site. **Tick Confluence as well as Jira**, then click **Install** and approve the
   access Atlassian lists. Pass Muster writes its sample evidence pages to Confluence; on a
   Jira-only site it writes them as Jira work items instead. The only outside host is
   `api.anthropic.com`, used for the evidence check (see the [privacy policy](privacy.md)).
3. In Jira, click **Apps**, then **Pass Muster**. For the first minute after an install you may
   see "Setting up Pass Muster…". It finishes by itself.

## 2. Load the sample company

1. Open the **Setup** tab and click **Load sample company**. A progress bar shows each step. It
   makes a made-up defense supplier: a Jira project "Security fix plan" (key SECFIX) with 12
   open fix items, and a Confluence space "Security evidence" with 20 evidence pages. Nothing in
   them is real.
2. Open **Board**. The working score is **84 of 110**, and "Can these gaps wait on a fix plan?"
   says **No**, with 3 reasons. The Board opens on the 12 gaps.

## 3. Walk the hero flow

1. **Mark a requirement Not met.** Click **All 110**, click the **Met** status on any row, and pick **Not met**. The
   score ticks down (for example to 79 for a 5-point row) and the plan reasons change. Click
   **Undo** to go back to 84.
2. **Close fix work in Jira.** In Jira, move **SECFIX-2** and **SECFIX-3** to Done. Back in Pass
   Muster, click **Recheck Jira** (Jira's own update can take minutes to arrive, so the button
   asks now). The line reads "2 ready to confirm".
3. **Confirm them.** Click **Ready to confirm**, then **Confirm AU.L2-3.3.1**, and click
   **Confirm** in the dialog. Do the same for **IR.L2-3.6.1**. The score is **94**, and the plan
   answer is still **No**, with 2 reasons: multi-factor sign-in is worth 5 points, so it cannot
   wait on a plan, and escorting visitors can never be on one. A person always confirms; nothing
   turns Met by itself.

   The dialog has an optional **Evidence link**. Pass Muster counts a Met requirement with no
   evidence as weak, so if you leave it empty, those two rows add 10 points to the weak-evidence
   count in the next step.
4. **Check the evidence.** Under the score, click **Check evidence**. AI reads each evidence page
   against the requirement it is linked to (a few minutes for all 20 pages). The line then
   reads "N points rest on weak evidence". On our brand-new test site it read **21**; the
   exact number can move by a point or two with the AI's reading of a page. Click **Show**:
   you will see a draft training policy, a risk assessment page that is about office moves, a
   media item with no evidence, and the two rows you confirmed without a link (5 points
   each). Every AI verdict quotes the page, and Pass Muster checks that the quote is really
   on the page.
5. **Break a good page.** In Confluence, open the "Security evidence" space, edit **Incident
   response plan** to be about something else (we pasted a note about the holiday party), and
   publish. Back in Pass Muster, click **Check evidence** again. Only the changed page is read
   again, and the count rises by 6 (21 to 27 on our test site): IR.L2-3.6.2 and IR.L2-3.6.3
   now say "Evidence is off topic".
6. **Ask the Rovo agent.** In Rovo chat, pick the **Pass Muster** agent and ask "What happens if
   we drop multi-factor sign-in for staff?" It answers from the same rules as the Board, with
   the new score and the plan answer. *Without Rovo:* skip this step, or ask the same question
   from an outside AI tool (see Admin settings).
7. **Check the math.** Open **Check the math**: 124 of 124 rule tests, each named in plain words
   with the section of the rule it comes from, and how often the evidence check catches
   off-topic evidence on 40 fixed pairs. **Run again** repeats that check on your site, once a
   day.

The **Plan** tab lists the open gaps with their owners and due dates, and can download them as
a CSV file or print them.

## Admin settings

Everything below is on the **Setup** tab, except outside access. Only a Jira admin can change
Setup; everyone else sees it read-only.

| Setting | Default | What it does |
| --- | --- | --- |
| Jira project | None (the sample sets SECFIX) | The project that holds your security fix work. Click **Save** after you change it ("Saved." appears). |
| AI evidence check | On | Off sends nothing to AI: **Check evidence** disappears, and the Board counts only missing and draft evidence. Click **Save**. |
| Remove sample data | | Deletes only what Load sample company made (the SECFIX work items and the evidence pages) and clears the sample scores. |
| Outside AI access | Off | In [Atlassian Administration](https://admin.atlassian.com), pick your organization, then **Apps**, **Sites**, your site, **Connected apps**, and **View app details** on the Pass Muster row. Under **Tools**, "Expose tools to MCP-compatible apps" reads Disabled; click **Enable tools**. Then follow **Connect an outside AI tool** on Setup: copy the address into your AI tool (most call it an MCP server), sign in, and ask "What is our working score?" Outside tools can read, never change. |

## Clean up

On **Setup**, click **Remove sample data**, then uninstall Pass Muster from Jira's settings
(the gear), **Apps**, **Manage apps**. Uninstalling deletes the app's stored data. If you uninstall without removing the
sample first, the SECFIX project and the Security evidence space stay; delete them by hand.
