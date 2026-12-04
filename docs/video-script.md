# Pass Muster demo film: read-aloud script

16 short paragraphs, about 560 words (about 150 words a minute), about 4:15 on screen at a natural pace, under the 5-minute rule.
Each paragraph is one scene, and the film stretches each scene to fit your recording, so there is no clock to chase.

## How to record

- Record all 16 paragraphs in one file, in order, with about 2 seconds of silence between paragraphs (that is
  where the file is split into `p1.mp3` ... `p16.mp3`). Voice Memos on a phone or Mac is fine.
- If you stumble, stop and read the whole paragraph again, then tell Claude which paragraph you redid
  (the splitter counts paragraphs, so a retake has to be cut by hand).
- Quiet room, phone a hand's width from your mouth.
- Speak like you are explaining it to a friend across a table. Pause for a full beat at every period: the
  animation is timed to those pauses.
- Pronunciations: MORSE as "morse" (like the code). NIST as "nist". Jira as "JEE-ruh". Rovo as "ROH-voh". MCP as the letters "M C P". "What if" as two plain words. Numbers as normal numbers ("minus one forty-two", "four point six million").
- Keep the sentences as written. If you change the wording, keep the same number of sentences in the paragraph.
- When done, put the file in Downloads (macOS blocks reading the Voice Memos folder) and tell Claude.

## Script

The build reads the numbered lines below. Lines starting with `>` are delivery notes and are not read aloud.

**1.** One defense supplier reported a security score of 104. A consultant later found minus 142. It paid four point six million dollars.
> Delivery (8 s): slow and flat, one beat after each number. Let "minus 142" land.

**2.** That number is a self-score on 110 security requirements, and a senior person signs it for the US Department of Defense.
> Delivery (7 s): plain explanation, weight on "signs it".

**3.** Pass Muster builds that score from the fix work in your Jira. Two items done and confirmed: ninety-four. Ninety-four, and the plan is still not allowed, because multi-factor sign-in is worth five points and cannot wait.
> Delivery (17 s): quicker, like a teaser. Slow down on "still not allowed".

**4.** This is Pass Muster: the score, and rule by rule, whether your gaps may wait on a fix plan.
> Delivery (8 s): title-card line, warm and even.

**5.** Try it yourself. Mark one requirement not met: the score drops five, and a new reason appears with its rule. Undo, and it is back.
> Delivery (15 s): hands-on, a little playful on "Undo, and it is back."

**6.** At eighty-four, there are three reasons a plan is not allowed, and each one names the gap to fix.
> Delivery (10 s): calm, weight on "names the gap".

**7.** This November, another supplier agreed to pay thirteen million dollars over claims that included missing fix plans and no current assessment.
> Delivery (15 s): serious, not dramatic. Say "claims" clearly; these are allegations.

**8.** Outside assessments are on pause. The self-score, the yearly sign-off, and the duty to close out your fix plan are not. Pass Muster prints the rule date on every page.
> Delivery (15 s): matter-of-fact. Beat after "on pause".

**9.** Fix work lives in Jira, where it already is. When a linked work item is done, Pass Muster marks the requirement ready, but it does not count it until a person confirms.
> Delivery (20 s): steady, weight on "a person confirms".

**10.** Ninety-four. The score alone looks done. The rules say no: multi-factor sign-in is worth five points, so it cannot wait on a plan, and escorting visitors can never wait at all.
> Delivery (15 s): the hero beat. Pause after "looks done", then firm on "The rules say no".

**11.** Close those two, and at one hundred the eight small gaps left may wait on a fix plan. Save it as a dated assessment, separate from the working score.
> Delivery (15 s): relief, a lighter tone.

**12.** A Met tick is only as good as its evidence. Pass Muster flags done items whose evidence is missing, still a draft, or about something else. Here, a risk assessment is backed by a page about office moves. The AI must quote the page word for word, or the verdict is thrown out.
> Delivery (25 s): a touch of humor on "office moves", then firm on the last sentence.

**13.** Every rule is a tested piece of code, with its section number beside it. And the evidence check is measured against a frozen set of forty labeled pairs, next to two simple baselines.
> Delivery (20 s): confident, unhurried.

**14.** Pass Muster also answers the agents that make the changes. Before touching sign-in, this coding agent asks Pass Muster what would happen, through Atlassian's MCP server. Ninety-seven, and the fix plan is no longer allowed. So the agent stops and asks.
> Delivery (40 s; the picture runs long here): leave a long pause after "what would happen" while the tool call plays. Weight on "stops and asks".

**15.** The same tools power a Rovo agent inside Jira, and a standalone skill that works with no app at all.
> Delivery (12 s): brisk.

**16.** Pass Muster. The score, the rules, and the agent that stopped.
> Delivery (13 s): closing line, slow, a full beat between the three parts.

## What is on screen

The film build pairs each paragraph with this picture and burned-in caption (white on a dark pill). No music under paragraphs 1 to 4, then a quiet CC0 bed (Pixabay or freesound, license noted in the description).

| Para | Picture | Caption |
| --- | --- | --- |
| 1 | Plain text cards on a dark background, one every 2.5 s: "Reported 104." "Found −142." "Paid $4.6 million." | "MORSE admitted these facts in its settlement. Source: US Department of Justice, Mar 26, 2025." |
| 2 | The cards slide away and the Board fades in: **84 of 110**, plan card **No** with three reasons | "A defense supplier's security score, built from its Jira work." |
| 3 | Fast cut from the paragraph 9 to 10 take: SECFIX-2 and SECFIX-3 to Done, **Confirm** on each, **84 to 94**; the plan card still says No, top reason highlighted | "94 of 110, and the plan is still not allowed." |
| 4 | Title card over the blurred board: **Pass Muster**, "NIST 800-171 score and fix-plan rules for Jira" | None |
| 5 | At 84, open AC.L2-3.1.1, pick **Not met**: **84 to 79**, a "−5" chip, a fourth reason with "170.24(c)(2)(i)(B)(6)"; hover the rule chip; **Undo** back to 84 | "Every reason comes with its rule." |
| 6 | Push-in on the three reasons ("needs at least 88", "3 open gaps worth more than 1 point", "Escort visitors can never be on a fix plan") | "A fix plan is what the rules call a POA&M." |
| 7 | Card: "$13 million. Nov 3, 2026.", with "no plans of action and milestones" highlighted | "ILC Dover. Allegations only. No finding of liability. Source: US Department of Justice." |
| 8 | The board; the cursor points at the date line | "Rules as in 32 CFR part 170, unchanged since Dec 16, 2024." |
| 9 | Jira board SECFIX: drag SECFIX-2 and SECFIX-3 to Done; back in Pass Muster press **Recheck**; both rows "Ready to confirm" | "Nothing flips to Met by itself." |
| 10 | **Confirm** each (dialog shows name and time): **84 to 94**; plan card still **No** with the two reasons | "94 of 110, and the plan is still not allowed." |
| 11 | SECFIX-1 and SECFIX-5 close and are confirmed: **94 to 100**, plan card **Yes**; **Save as assessment**, "Last saved assessment: 100 on <recording date>" | "A saved assessment stays apart from the working score." |
| 12 | **Check evidence** (cached run); strip "9 points rest on weak evidence"; open the list and the Risk row with its quote and reason | "The score and the plan rules never use AI." |
| 13 | **Check the math** tab: the rule tests with section numbers, then the three-row table (link exists, keyword match, Pass Muster) with the real numbers | "Labels hashed before the prompt was written." |
| 14 | Claude Code: the person asks to turn off multi-factor sign-in for staff; the agent calls **Pass Muster what_if** with `IA.L2-3.5.3=not_met:mfa_remote_privileged`; the answer "97 of 110 (−3). A fix plan is no longer allowed..."; the agent replies "I stopped..." and makes no edit | "what_if, served through rovo:mcp and the Rovo agent." |
| 15 | Split screen: Rovo chat in Jira asks the same question and gets the same 97 answer | "Same numbers everywhere. Open-source skill: MIT." |
| 16 | Freeze on "I stopped.", fade to the name and the limits line | "A working aid. The Affirming Official decides. Nothing is sent to the government." |

**Copy rules:** never "compliant", "certified" or "passes"; say "fix plan" and explain POA&M once (paragraph 6 caption); MORSE is captioned as admitted, ILC as allegations only; no market figure, no Government Cloud, no raw error, no customer or real company name other than MORSE and ILC.

**Before the screen recording:** record the paragraph 9 to 10 take first (paragraph 3 is cut from it), then reload the sample company so the board is back at 84. AI is on with the evidence check already run once (a cached press is instant). Claude Code is connected to Pass Muster's MCP server, and the Rovo chat is open in a second tab. Light theme at 1920x1080, browser at 125%; paragraph 13 is the one dark-theme shot.

**Fallbacks:** without live outside MCP (Q3), paragraph 14 uses the recorded dev-site clip with the caption "Recorded on our test site", and paragraph 15 carries the live answer. If the AI verdict is cut, paragraph 12 drops its last two sentences (rerecord that paragraph only), the strip reads "6 points rest on weak evidence", and paragraph 13 shows the rule tests alone.

## What every line is based on

| Line | Source |
|---|---|
| 1 | MORSE settlement, US DOJ, Mar 26, 2025: https://www.justice.gov/opa/pr/defense-contractor-morsecorp-inc-agrees-pay-46-million-settle-cybersecurity-fraud |
| 2, 4, 6 | Score method and plan rules: 32 CFR 170.24 (https://www.ecfr.gov/current/title-32/section-170.24) and 170.21 (https://www.ecfr.gov/current/title-32/section-170.21) |
| 2, 8 | Senior official affirms after every assessment and yearly: 32 CFR 170.22 (https://www.ecfr.gov/current/title-32/section-170.22) |
| 3, 10, 14 | Multi-factor sign-in (IA.L2-3.5.3) worth 5, or 3 when partial, and not allowed on a plan: 32 CFR 170.24 and 170.21(a)(2)(ii) |
| 7 | ILC Dover settlement (allegations only), US DOJ: https://www.justice.gov/opa/pr/defense-and-aerospace-contractors-ilc-dover-and-ilc-astrospace-agree-pay-13m-resolve |
| 8 | Outside assessments paused July 13, 2026, self-assessment still in force: docs/research.md ("The pause", Holland & Knight, July 31, 2026) |
| 8 | Rule date: eCFR versions API for part 170 (`npm run rules:status`) |
| 13 | Eval set and baselines: `eval/co-evidence-40.json`, `eval/labels.sha256`; live numbers in `spikes/RESULTS.md` |
