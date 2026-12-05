# Pass Muster demo film: read-aloud script

12 short paragraphs, about 390 words (about 130 words a minute with the pauses), about 2:58 on screen at a natural pace, under the 3-minute bar.
Each paragraph is one scene, and the film stretches each scene to fit your recording, so there is no clock to chase.

## How to record

- Record all 12 paragraphs in one file, in order, with about 2 seconds of silence between paragraphs (that is
  where the file is split into `p1.mp3` ... `p12.mp3`). Voice Memos on a phone or Mac is fine.
- If you stumble, stop and read the whole paragraph again, then tell Claude which paragraph you redid
  (the splitter counts paragraphs, so a retake has to be cut by hand).
- Quiet room, phone a hand's width from your mouth.
- Read in a calm, even, professional register, like a short conference talk. Pause for a full beat at every
  period: the animation is timed to those pauses.
- Pronunciations: MORSE as "morse" (like the code). Jira as "JEE-ruh". Rovo as "ROH-voh". Numbers as normal numbers ("minus one forty-two", "four point six million", "eighty-three percent").
- Keep the sentences as written. If you change the wording, keep the same number of sentences in the paragraph.
- When done, put the file in Downloads (macOS blocks reading the Voice Memos folder) and tell Claude.

## Script

The build reads the numbered lines below. Lines starting with `>` are delivery notes and are not read aloud.

**1.** One defense supplier reported a security score of 104. A consultant later found minus 142. It paid four point six million dollars.
> Delivery (9 s): slow and flat, one beat after each number. Let "minus 142" land.

**2.** That number is a self-score on 110 security requirements, signed by a senior person for the US Department of Defense. Outside assessments are on pause. The self-score and the yearly sign-off are not.
> Delivery (13 s): plain explanation, weight on "signed". Beat after "on pause".

**3.** This is Pass Muster. It builds that score from the fix work in your Jira. At ninety-four, it still says no: multi-factor sign-in cannot wait on a fix plan.
> Delivery (13 s): title-card line, warm and even, then quicker, like a teaser. Slow down on "still says no".

**4.** Try it. Mark one requirement not met: the score drops five, and a new reason appears with its rule. Undo, and it is back.
> Delivery (11 s): hands-on, a little playful on "Undo, and it is back."

**5.** At eighty-four, there are three reasons a plan is not allowed, and each one names the gap to fix. This November, another supplier agreed to pay thirteen million dollars over claims that included missing fix plans.
> Delivery (15 s): calm, weight on "names the gap". Serious, not dramatic, on the last sentence; say "claims" clearly, these are allegations.

**6.** Fix work lives in Jira, where it already is. When a linked work item is done, Pass Muster marks the requirement ready, but it does not count it until a person confirms.
> Delivery (14 s): steady, weight on "a person confirms".

**7.** Ninety-four. The score alone looks done. The rules say no: multi-factor sign-in is worth five points, so it cannot wait on a plan, and escorting visitors can never wait at all.
> Delivery (15 s): the hero beat. Pause after "looks done", then firm on "The rules say no".

**8.** Close those two, and at one hundred the eight small gaps left may wait on a fix plan. Save it as a dated assessment.
> Delivery (11 s): relief, a lighter tone.

**9.** A Met tick is only as good as its evidence. Pass Muster flags evidence that is missing, still a draft, or about something else, like a risk assessment backed by a page about office moves. The AI must quote the page word for word, or the verdict is thrown out.
> Delivery (21 s): a touch of humor on "office moves", then firm on the last sentence.

**10.** Every rule is a tested piece of code, with its section number beside it. The evidence check is measured too. On forty labeled pairs, it called no off-topic page on topic, and got eighty-three percent right. Just checking for a link gets forty percent. Keyword matching gets twenty-eight.
> Delivery (19 s): confident, unhurried. A beat before each baseline number.

**11.** Pass Muster also answers the agents that make the changes. Before touching sign-in, this coding agent asks Pass Muster what would happen. Ninety-seven, and the fix plan is no longer allowed. So the agent stops and asks. Inside Jira, the Rovo agent gives the same answer.
> Delivery (28 s; the picture runs long here): leave a long pause after "what would happen" while the tool call plays. Weight on "stops and asks". Brisk on the last sentence.

**12.** Pass Muster. The score, the rules, and the agent that stopped.
> Delivery (9 s): closing line, slow, a full beat between the three parts.

## Shot list (what is on screen)

Footage is captured on Dec 15 to 17, after the voice file is in, on a site running the deployed app with the sample company loaded. The film build pairs each paragraph with this picture and burned-in caption (white on a dark pill). No music under paragraphs 1 to 3, then a quiet CC0 bed (Pixabay or freesound, license noted in the description).

| Para | Picture | Caption |
| --- | --- | --- |
| 1 | Plain text cards on a dark background, one every 2.5 s: "Reported 104." "Found −142." "Paid $4.6 million." | "Facts MORSE admitted in its 2025 settlement." |
| 2 | The cards slide away and the Board fades in at **84 of 110**; the cursor points at the date line | "Rules as in 32 CFR part 170, unchanged since Dec 16, 2024." |
| 3 | Title card over the blurred board: **Pass Muster**, "NIST 800-171 score and fix-plan rules for Jira"; then a fast cut from the paragraph 7 take: **84 to 94**, plan card still **No**, top reason highlighted | "A fix plan is what the rules call a POA&M." |
| 4 | At 84, open AC.L2-3.1.1, pick **Not met**: **84 to 79**, a "−5" chip, a new reason with its rule chip; hover the rule chip; **Undo** back to 84 | "Every reason comes with its rule." |
| 5 | Push-in on the three reasons ("needs at least 88", "3 open gaps worth more than 1 point", "Escort visitors can never be on a fix plan"); then a card: "$13 million. Nov 3, 2026.", with "no plans of action and milestones" highlighted | Reasons: "84 of 110: a fix plan is not allowed yet." Card: "ILC Dover. Allegations only. No finding of liability." |
| 6 | Jira board SECFIX: drag SECFIX-2 and SECFIX-3 to Done; back in Pass Muster press **Recheck Jira**; the line reads "2 ready to confirm"; both rows "Ready to confirm" | "Nothing flips to Met by itself." |
| 7 | **Confirm** each (dialog shows name and time): **84 to 94**; plan card still **No** with the two reasons | "94 of 110, and the plan is still not allowed." |
| 8 | SECFIX-1 and SECFIX-5 close and are confirmed: **94 to 100**, plan card **Yes**; **Save as assessment**, "Last saved assessment: 100 on <recording date>" | "A saved assessment stays apart from the working score." |
| 9 | **Check evidence** on a fresh sample load, before any confirmation (a Met row confirmed with no evidence link counts as weak, so after paragraphs 7 and 8 the strip would read higher); the wait is sped up and labeled; strip "N points rest on weak evidence" (10 on the build site's last fresh load; whatever it reads is fine, the caption carries no number); open the list and the Risk row with its quote and reason | "The score and the plan rules never use AI." |
| 10 | **Check the math** tab (dark theme): the rule tests with section numbers, then the three-row table (link exists 40%, keyword match 28%, Pass Muster 83% with 0 of 40 off-topic pages called on topic) | "Labels hashed before the prompt was written." |
| 11 | Claude Code: the person asks to turn off multi-factor sign-in for staff; the agent calls **Pass Muster what_if** with `IA.L2-3.5.3=not_met:mfa_remote_privileged`; the answer "97 of 110 (−3). A fix plan is no longer allowed..."; the agent replies "I stopped..." and makes no edit; last sentence cuts to Rovo chat in Jira with the same 97 answer | "Same numbers in Jira, Rovo and any MCP client." |
| 12 | Freeze on "I stopped.", fade to the name and the limits line | "A working aid. The Affirming Official decides. Nothing is sent to the government." |

**Copy rules:** never "compliant", "certified" or "passes"; say "fix plan" and explain POA&M once (paragraph 3 caption); MORSE is captioned as admitted, ILC as allegations only; no market figure, no Government Cloud, no raw error, no customer or real company name other than MORSE and ILC.

**Before the screen recording:** record the paragraph 6 to 7 take first (paragraph 3 is cut from it), then remove and load the sample company again so the board is back at 84. On that fresh load, record paragraph 9's **Check evidence** first (before any confirmation, so no unlinked confirm adds to the strip; the check takes a few minutes, so speed it up and label it), then paragraphs 4 to 8. Outside access is on for the site (Atlassian Administration, Connected apps, Pass Muster, **Enable tools**), Claude Code is connected to Pass Muster's MCP server, and the Rovo chat (Pass Muster agent) is open in a second tab; ask it with the board at 100, since at 84 multi-factor sign-in is already open and the what-if says 86, not 97. Light theme at 1920x1080, browser at 125%; paragraph 10 is the one dark-theme shot (`docs/screens/live/math-dark.png` shows the look).

**Fallbacks:** without live outside MCP (Q3), paragraph 11 uses the recorded dev-site clip with the caption "Recorded on our test site", and its Rovo half carries the live answer. Without a Rovo-enabled site by Dec 15, record paragraph 11 without its last sentence, and the picture stays on Claude Code. If the AI verdict is cut, paragraph 9 drops its last sentence (rerecord that paragraph only), the strip reads "6 points rest on weak evidence", and paragraph 10 drops its last four sentences and shows the rule tests alone.

## What every line is based on

| Line | Source |
|---|---|
| 1 | MORSE settlement, US DOJ, Mar 26, 2025: https://www.justice.gov/opa/pr/defense-contractor-morsecorp-inc-agrees-pay-46-million-settle-cybersecurity-fraud |
| 2 | Senior official affirms after every assessment and yearly: 32 CFR 170.22 (https://www.ecfr.gov/current/title-32/section-170.22) |
| 2 | Outside assessments paused July 13, 2026, self-assessment still in force: docs/research.md ("The pause", Holland & Knight, July 31, 2026); rule date from the eCFR versions API for part 170 (`npm run rules:status`) |
| 5 | ILC Dover settlement (allegations only), US DOJ: https://www.justice.gov/opa/pr/defense-and-aerospace-contractors-ilc-dover-and-ilc-astrospace-agree-pay-13m-resolve |
| 2, 3, 5 | Score method and plan rules: 32 CFR 170.24 (https://www.ecfr.gov/current/title-32/section-170.24) and 170.21 (https://www.ecfr.gov/current/title-32/section-170.21) |
| 3, 7, 11 | Multi-factor sign-in (IA.L2-3.5.3) worth 5, or 3 when partial, and not allowed on a plan: 32 CFR 170.24 and 170.21(a)(2)(ii) |
| 10 | Eval set and baselines: `eval/co-evidence-40.json`, `eval/labels.sha256`; live numbers (0 of 40 off-topic called on topic, 83%; link exists 40%; keyword match 28%) in `spikes/RESULTS.md` |
| 11 | MCP answer shape: `what-if` over `mcp.atlassian.com/forge/<appId>`, `spikes/RESULTS.md` (Dec 4) |
