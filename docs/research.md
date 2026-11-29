# Pass Muster: research

Checked on 2026-11-28 unless a line says otherwise. Every claim has one of these labels:
- **VERIFIED:** we read the primary page on the date given.
- **VERIFIED (review):** the adversarial review read the primary page on 2026-11-27.
- **SECONDARY:** a law-firm or vendor write-up.
- **SEARCH SUMMARY:** seen only in a search result summary.
- **ESTIMATE:** a published estimate made by someone else.
- **INFERRED:** our reasoning, not a sourced fact.

Source documents in the planning repo: `../codegeist-2026/docs/entries/closeout.md` (the decided design), `../codegeist-2026/docs/research/review-closeout.md` (verdict: keep with changes), `../codegeist-2026/docs/research/market-size.md`, and `../codegeist-2026/docs/10-final-ideas.md`.

---

## (a) The problem

### Who must do this
- A supplier whose Department of Defense contract names Level 2 (Self) must assess itself against the 110 requirements of NIST SP 800-171 Rev 2, "submit assessment results in Supplier Performance Risk System (SPRS)", and report the "overall Level 2 self-assessment score (e.g., 105 out of 110)". The full self-assessment is repeated every three years, with a yearly affirmation in between. [32 CFR 170.16](https://www.ecfr.gov/current/title-32/section-170.16). VERIFIED (review).
- The contract clause makes this binding. DFARS 252.204-7021 (in class deviation 2026-O0025, Part 240) says the contractor shall, in (d)(5): **"If the Contractor has a CMMC Status of Conditional, successfully close out a valid plan of action and milestones (32 CFR 170.21) to achieve a CMMC Status of Final."** (d)(3) requires the yearly affirmation in SPRS. A Conditional Level 2 (Self) assessment must be "Not older than 180 days". Source: the [deviation text on acquisition.gov](https://www.acquisition.gov/sites/default/files/page_file_uploads/DoD_RFO_Deviation_Part-40.pdf) (signed 2025-12-18, effective Feb 1, 2026). VERIFIED. Revision 1 (signed June 29, 2026, [acq.osd.mil](https://www.acq.osd.mil/dpap/dars/classdev/DFARS_RFO/Part-240/2026-O0025_Rev_1_TAB_A_Deviation_Memo_Part_240.pdf)) carries the same quote. VERIFIED (review).
- **Where the clause goes.** Under 240.371-5(a)(1), until Nov 9, 2028 the clause goes into a contract only "if the program office or requiring activity determines that the contractor is required to have a specific CMMC level". From Nov 10, 2028, (a)(2) puts it wherever the contractor will process the controlled information the clause covers. Same PDF, VERIFIED. So the user is "a supplier whose contract names Level 2 (Self)", never "every defense supplier".
- **The older blanket clause is gone.** DFARS 252.204-7019 and 252.204-7020, which required every covered supplier to post a self-score, were removed on Feb 1, 2026. The deviation text names neither clause (VERIFIED (review)). A vendor write-up says "There is no longer a 'basic self-assessment' requirement" ([Summit 7, Feb 6, 2026](https://summit7.us/blog/why-the-rfo-ended-dfars-7019-and-7020), SECONDARY). Never cite 7019 or 7020 as live.

### How the score works (the rules the engine encodes)
- **The score.** Start at 110. Each requirement that is not met subtracts 1, 3 or 5 points, "which may result in a negative score". [32 CFR 170.24](https://www.ecfr.gov/current/title-32/section-170.24). VERIFIED (review); the part has not changed since (see "Status of the rules").
- **The point table.** 42 requirements cost 5 points, 14 cost 3, two cost 3 or 5 (IA.L2-3.5.3 multi-factor sign-in and SC.L2-3.13.11 FIPS-validated encryption), CA.L2-3.12.4 (the system security plan) costs nothing but gates the assessment, and the other 51 cost 1. At most 313 points can be lost, so the arithmetic floor is −203. The DOJ describes "the possible score range from -203 to 110" ([MORSE release](https://www.justice.gov/opa/pr/defense-contractor-morsecorp-inc-agrees-pay-46-million-settle-cybersecurity-fraud), VERIFIED). The regulation never prints −203; it is our arithmetic (INFERRED, checked by a test).
- **Partial credit.** IA.L2-3.5.3 costs 3 when multi-factor sign-in covers only remote and privileged users, and 5 when it covers no one. SC.L2-3.13.11 costs 3 when encryption is used but not FIPS-validated, and 5 when there is none. 170.24, VERIFIED (review). Hyperproof's help article agrees ("3 out of 5 points are awarded") ([Hyperproof](https://intercom.help/hyperproofio/en/articles/14304915-understanding-the-sprs-score-calculation), Apr 28, 2026, SECONDARY). Petronella's free calculator says "There is no partial credit in SPRS" ([Petronella](https://petronellatech.com/compliance/compliancearmor/sprs-calculator/), SECONDARY). That is wrong under 170.24, and it shows that the rules are easy to misread (INFERRED).
- **A plan is not a fix.** "A POA&M addressing NOT MET security requirements is not a substitute for a completed requirement" (170.24, VERIFIED (review)). A POA&M (plan of action and milestones) is the dated plan to fix each gap. Every requirement that is not met must have one: 170.24(c)(2)(i)(B)(6), VERIFIED (review).
- **Only small gaps may wait on a plan.** Conditional status needs all three of these ([32 CFR 170.21](https://www.ecfr.gov/current/title-32/section-170.21), VERIFIED (review)):
  - The score divided by 110 is at least 0.8, so the score is 88 or more (170.21(a)(2)(i)).
  - No gap on the plan is worth more than 1 point, with one exception: SC.L2-3.13.11 at 3 (170.21(a)(2)(ii)).
  - Six named requirements are never on the plan: AC.L2-3.1.20, AC.L2-3.1.22, CA.L2-3.12.4, PE.L2-3.10.3, PE.L2-3.10.4 and PE.L2-3.10.5 (170.21(a)(2)(iii)).

  The plan must be closed "within 180-days of the Conditional CMMC Status Date", or the status expires (170.21(b)). The closeout self-assessment and its posting must both fall inside that window (170.16(a)(1)(ii)(B)). VERIFIED (review).
- **Evidence must be final.** "All evidence must be in final form and not draft. Unacceptable forms of evidence include but are not limited to working papers, drafts, and unofficial or unapproved policies" (170.24, VERIFIED (review)). This is why "Evidence is a draft" is a code flag.
- **Met is per objective.** A requirement is Met when "All applicable objectives for the security requirement are satisfied based on evidence" (170.24(b)(1), VERIFIED (review)). Pass Muster tracks status per requirement, so a Met tick is a person's claim that every objective is satisfied. The board says so.
- **A senior person signs.** An Affirming Official affirms "after every assessment, including POA&M closeout, and annually thereafter" ([32 CFR 170.22](https://www.ecfr.gov/current/title-32/section-170.22), VERIFIED (review)).

### Where it goes wrong
The fix work lives in Jira (for the teams we target: INFERRED; no public case of a defense supplier running this program in Jira Cloud was found). The score lives in a spreadsheet that someone updates by hand. The two drift apart, and the number a senior person signs can be higher than the work supports. Four DOJ cases show how that ends:

| Case | Date | What the release says | Label |
| --- | --- | --- | --- |
| **MORSE Corp, $4.6M.** The lead case | Mar 26, 2025 (page updated Apr 29, 2025) | "In January 2021, MORSE submitted to the Department of Defense a score of 104 for its implementation of the NIST SP 800-171 security controls." "That score was near the top of the possible score range from -203 to 110." "In July 2022, a third-party cybersecurity consultant notified MORSE that its score was actually -142." It did not update the score until June 2023, "three months after the United States served MORSE with a subpoena". **"As part of the settlement, MORSE admitted, acknowledged and accepted responsibility for the following facts"**, and the quotes above are among those facts. [DOJ](https://www.justice.gov/opa/pr/defense-contractor-morsecorp-inc-agrees-pay-46-million-settle-cybersecurity-fraud) | VERIFIED |
| **ILC Dover and ILC Astrospace, $13M.** The recent case | Nov 3, 2026 | The DOJ alleged that ILC "had not developed and implemented plans of action and milestones designed to correct deficiencies" (from January 2018 to May 2019 and from January 2022 to September 2024), and that ILC Astrospace "had not submitted to DoD any current assessment" (November 2020 to October 2024). "The claims resolved by the settlement are allegations only and there has been no determination of liability." [DOJ](https://www.justice.gov/opa/pr/defense-and-aerospace-contractors-ilc-dover-and-ilc-astrospace-agree-pay-13m-resolve) | VERIFIED. **Never imply ILC reported an inflated score.** Use it only for missing fix plans and no current assessment |
| **LOGZONE, $507,144** | June 18, 2026 | DCMA assessed "a score of -170", "at the low end of the possible score range of -203 to 110", on Navy contracts from May 2021 to March 2025. "allegations only, and there has been no determination of liability." [DOJ](https://www.justice.gov/opa/pr/alabama-defense-contractor-agrees-pay-507144-resolve-false-claims-act-liability-relating) | VERIFIED |
| **Georgia Tech Research Corp., $875,000** | Sept 30, 2025 | A "false summary level cybersecurity assessment score" of 98 in December 2020, "premised on a "fictitious" or "virtual" environment". No system security plan for one lab until at least February 2020. Allegations only. [DOJ](https://www.justice.gov/opa/pr/georgia-tech-research-corporation-agrees-pay-875000-resolve-civil-cyber-fraud-litigation) | VERIFIED |

**Correction to the planning docs.** `closeout.md` says "allegations, no finding of liability, on both, every time". That is right for ILC, LOGZONE and Georgia Tech, but wrong for MORSE. The MORSE release has no such disclaimer, and MORSE admitted the quoted facts in its settlement. Captions: MORSE gets "MORSE admitted these facts in its settlement." ILC gets "Allegations only. No finding of liability."

**Pitch line (VERIFIED wording):** "Reported 104. Found −142. Paid $4.6 million."

### Status of the rules (kill-gate step 1, pre-check)
- **The rules stand.** The eCFR versions API for part 170 lists 25 content versions and one amendment date, 2024-12-16 ([eCFR versions API](https://www.ecfr.gov/api/versioner/v1/versions/title-32.json?part=170)). VERIFIED on Nov 28.
- **The pause.** Phase II (outside assessments as a condition of award) was suspended on July 13, 2026. "Phase I remains in full effect": self-assessment scores are still posted and a senior official still affirms each year ([Holland & Knight, July 31, 2026](https://hklaw.com/en/insights/publications/2026/07/dow-suspends-cmmc-phase-ii-requirements), SECONDARY).
- **Revision 3 of the deviation** was issued on Sept 3, 2026. It keeps the suspension and tells contracting officers to "remove or revise requirements for third party assessments in new and existing contracts". "The suspension does not affect the underlying requirements to comply with NIST SP 800-171 Revision 2." Source: [Covington, Inside Government Contracts, Sept 14, 2026](https://www.insidegovernmentcontracts.com/2026/09/dow-issues-revision-3-of-its-class-deviation-on-security-requirements/), SECONDARY. The memo itself was not found: the guessed URL returned 404, and the DoD release returned 403 to plain fetches. **Read it before the video script is final (Dec 14).**
- **The task force.** No public report was found. It was reportedly due around Sept 11, 2026 (SEARCH SUMMARY). The rules may change during judging (Jan 5 to Feb 3, 2027), so the rules live in one data file and one engine module, with section numbers beside each rule.
- **What the pause means for us** (INFERRED): during the pause, new contracts may name only self-assessed levels (SEARCH SUMMARY of law-firm alerts). That makes a self-score tool more relevant, not less.

### What we cannot claim
- No public case of a defense supplier running this program in Jira Cloud. Say "defense manufacturers and suppliers that already track fix work in Jira".
- Not installable in Atlassian Government Cloud as built: there Forge SQL is "not supported" and "only Atlassian support teams can install apps" ([Atlassian](https://developer.atlassian.com/platform/forge/cloud-env/atlassian-government-cloud/), VERIFIED (review)).
- It holds no controlled data. But a list of unmet requirements is "security protection data" ([32 CFR 170.4](https://www.ecfr.gov/current/title-32/section-170.4), VERIFIED (review)). A careful buyer may keep it out of an outside AI (INFERRED). So AI is optional and off by a setting.
- Not new outside Jira (see the rival teardown). Bastion and DefectDojo Pro already apply the plan rules outside Jira (VERIFIED Nov 28). The claim stays narrow: no Marketplace app and no public Codegeist 2026 repo computes this score from Jira work or applies the plan rules, and no tool we found answers an AI agent's what-if before it makes a change.
- A working score, not the score of record. Only a saved, dated assessment is something a person might post.
- Not a certification, not legal advice. It never submits anything to the government.

---

## (b) The market

**The pitch, video and form quote no market-size figure.** That is a cut from the review (`closeout.md`, Cut list). The figures below are for planning only. One of them is new and verified, the 6,759 Level 2 (Self) estimate. The cut was made because no self-assessment count had been found. If Main wants to lift the cut, that is the one number to use, with its label.

| Figure | Value | Source | Label |
| --- | --- | --- | --- |
| Entities expected at Level 2 (Self) | **6,759** (4,596 small, 2,163 large) | DoD regulatory estimate in the DFARS final rule, [Federal Register, Sept 10, 2025](https://www.govinfo.gov/content/pkg/FR-2025-09-10/html/2025-17359.htm) | VERIFIED (market-size.md). It is a DoD estimate, not a count |
| All entities affected by the rule | 337,968 | Same rule | VERIFIED (market-size.md) |
| Entities at Level 2 with outside assessment (the paused part) | 118,289 | Same rule | VERIFIED (market-size.md) |
| Awardees with the safeguarding clause 7012 | 31,338 | market-size.md | VERIFIED (market-size.md) |
| Defense industrial base | over 220,000 companies | market-size.md | VERIFIED (market-size.md) |
| DoD cost estimate per Level 2 self-assessment | $34,277, plus $1,459 for each yearly affirmation | Same rule | VERIFIED (market-size.md) |
| Spend on Level 2 self-assessments | about $230M per three-year cycle | 6,759 × $34,277 | INFERRED |
| CMMC services and software market | $1.05B in 2025, rising to $3.78B by 2036. Other reports range from $1B to $6.8B | Meticulous Research | ESTIMATE, SECONDARY |
| Share that already uses Jira | 5 to 10%, so 340 to 680 organizations | Our guess | INFERRED |
| Atlassian customers | 300,000+ | Atlassian | VERIFIED (market-size.md) |
| Price that could work | $300 to $1,000 a year per site | Our guess, against a $34,277 assessment cost | INFERRED |

**Buyers.** The primary buyer is the security or compliance lead at a small or mid-size defense manufacturer or supplier. That person owns the score and the fix plan. The Affirming Official, often an owner or executive, signs. Engineers close the gaps, and so do their coding agents. All three roles are from the rule (170.22) and our design (INFERRED for the engineer role).

**Atlassian overlap.** No public data exists on how many of these suppliers use Jira Cloud (INFERRED). Two facts narrow the market: Government Cloud cannot run the app, and a careful buyer may keep the gap list out of commercial tools. That is why this entry is ranked 3 of 4 in the portfolio.

---

## (c) Rival teardown

### Atlassian Marketplace (cloud apps; REST search, Nov 28, VERIFIED)
| Search | Result |
| --- | --- |
| "CMMC" | 2 apps, both unrelated: Issue History for Jira (2,953 installs) and Content Retention Manager Lite (49) |
| "800-171", "POA&M", "POAM" | 0 apps each |
| "self-assessment" | 2 unrelated apps |
| "NIST 800-171" | Generic risk tools only: SoftComply Risk Manager Plus (549), NIST 800-30 templates (6) |
| "GRC" | GRC for Jira (60); TinyGRC (39; covers SOC 2, HIPAA, ISO 27001, PCI, FedRAMP, NIST CSF, NIST 800-53r5, but **not 800-171**); GRC (15); NexusGRC (1) |
| Nearest in shape | **NexusGRC Compliance for Jira** (Forge, 1 install): "gaps become tickets, with evidence and an audit trail" for ISO 27001, SOC 2, DORA and NIS2. No 800-171, no score method, no plan rules |
| "compliance MCP" | Risk Register (Rovo AI, Claude, MCP), 598 installs. It is a risk register, not a score |
| Others seen | iCompaas (15+ frameworks), Dike SOC2 (9), SOC 2 Evidence Automator (1), ISO 27001 ISMS Accelerator (15), Access Evidence (2), Armory Defense for Jira (3; logs to issues, unrelated) |

### GitHub, public Codegeist 2026 repos (search API, form `<term> codegeist in:name,description,readme created:>2026-09-01`, Nov 28, VERIFIED)
| Term | Count |
| --- | --- |
| All repos | **614** (590 on Nov 27) |
| `cmmc`, `poam`, `sprs`, `800-171`, `"defense contractor"`, `"self-assessment"`, `fedramp`, `dfars` | **0 each** |
| `nist` | 3: Redline (drawing changes, uses NIST test drawings), Verdict (vulnerability triage), ChangeProof (uses NIST's 800-53 to ISO crosswalk). None scores 800-171 |
| `defense` | 6, all unrelated ("chargeback dispute defense", "prompt-injection defense") |
| `government` | 6, all unrelated (sanctions screening, legal citations) |
| `compliance` | 59 |
| `"audit evidence"` | 9 |
| `readiness` | 98 |
| `controls` | 114 |
| `"soc 2"` | 12 |
| `"iso 27001"` | 10 |
| `"what-if"` | 14. From their descriptions, none is a compliance score (release risk, decisions, logistics) |
| `rovo:mcp` | **276**. The MCP bonus is the most crowded prize |
| `SKILL.md` | 163 |
| `closeout` | 1, unrelated |

**Category neighbors** in regulated manufacturing (read from descriptions, VERIFIED): ChangeGate (ECO and CAPA audit), HardwareGuard NPI (PCBA and BOM audit), TrialGuard GxP and RegPulse (FDA rules), MedTrace IQ, TraceGate, ChangeProof MCP (AS9100D change control), Redline (drawing changes). They crowd the category, but none covers the defense self-score lane.

### Pattern rivals in the contest (READMEs re-read Nov 28, VERIFIED)
| Repo | What it does | Gap against Pass Muster |
| --- | --- | --- |
| [ControlProof](https://github.com/SarahDoma/controlproof) | A readiness score (its own formula: Covered 1, Partial 0.5, Stale 0.25), freshness rules, evidence from Jira and Confluence, a Rovo agent with `get-readiness`, `list-gaps`, `find-evidence`. ISO 27001, SOC 2, Nigeria NDPA | Its own scoring formula, not a regulator's method. No plan rules, no deadline, no MCP |
| [ComplianceMesh](https://github.com/rahulkarthik-999/compliancemesh-forge) | SOC 2, HIPAA, ISO 27001, PCI. Issue panel scan, PII guard, hash-chained evidence ledger, Confluence macro, Rovo agent, `rovo:mcp` "pre-merge compliance checks", Teamwork Graph | The closest MCP idea. It audits one Jira issue against controls; it does not simulate a government score or plan eligibility. No regulator's point method |
| [EvidenceDesk](https://github.com/karthikreddy06/evidencedesk) | Five fixed controls (C1 to C5) checked in code, a Confluence evidence pack, Rovo, `rovo:mcp` | Generic hygiene checks. No score method, no plan rules |
| [Audit Ready](https://github.com/dev-pisces/audit-ready) | HIPAA, SOX, ISO 9001 checklists on an issue panel, a readiness score, a "Fix first" list, Rovo | Its own score. No plan rules. Has an issue panel (we have none) |
| [Evidence Pack](https://github.com/oharb2024-beep/evidence-pack) | SOC 2 CC8.1 change evidence, `rovo:mcp` with 4 actions, an open-source `SKILL.md`, a graph connector for GitHub | Change management only. No score |
| [ReAttest](https://github.com/Revaaa28/reattest) | SOC 2 and ISO 27001 evidence re-verified across the audit window, deterministic verdicts, a hash-chained ledger verifiable offline | Evidence integrity, not a score or a plan |

### Outside rivals (product pages read Nov 28 unless marked)
| Product | What its public page says | Gap against Pass Muster |
| --- | --- | --- |
| [Exostar Certification Assistant](https://exostar.com/products/certification-assistant) | "calculates your SPRS score in real time"; generates the security plan and the fix plan | Its page states no plan-eligibility rules, no 180-day logic, no Jira link and no AI. Price only through sales. VERIFIED |
| [Vanta CMMC](https://vanta.com/products/cmmc) | "Monitor your SPRS Score, identify gaps that impact it", "built-in POA&M templates". Vanta can open Jira tickets for failing tests, by hand or automatically ([help](https://help.vanta.com/en/articles/14441707-jira-integration-guide), SEARCH SUMMARY). Its hosted MCP server lets an agent "list your failing compliance tests, and ask it to generate a remediation plan" ([docs](https://developer.vanta.com/docs/quickstart/remediate-with-mcp), VERIFIED) | No plan rules stated. The MCP docs never mention a score, a what-if or CMMC. Jira is where tickets go, not where the score comes from (INFERRED from the help pages) |
| [Hyperproof](https://intercom.help/hyperproofio/en/articles/14304915-understanding-the-sprs-score-calculation) | Weights of 5, 3, 1 or N/A; partial credit for 3.5.3 and 3.13.11; range 110 to −203 (Apr 28, 2026) | Scoring is right, but no plan eligibility, no Conditional status, no 180 days and no Jira on that page. VERIFIED |
| [Secureframe Federal](https://secureframe.com/blog/announcing-secureframe-federal.md) | "SPRS Score Generator", "POA&M Manager" ("assign owners, track deadlines"), "AI-powered". First published June 2025 | No eligibility rules, no Conditional status, no 180 days, no Jira on that page. VERIFIED |
| [Drata CMMC](https://drata.com/product/cmmc) | "Track CMMC POA&M items with ownership, status, and linked evidence"; "uses AI to explain control test issues"; a "Drata MCP" link with no description | No SPRS score on that page, no eligibility rules, no 180 days, no Jira named. VERIFIED |
| [Petronella ComplianceArmor SPRS calculator](https://petronellatech.com/compliance/compliancearmor/sprs-calculator/) | Free: 110 checkboxes and a breakdown by family, behind a work-email gate | Wrong on partial credit. No eligibility check, no Jira. SECONDARY (vendor page) |
| [Bastion](https://bastion-dim.pages.dev/docs/support/scoring) (Dosanjh Labs, [site](https://dosanjhlabs.pages.dev/bastion/)) | Help page: Conditional needs "Score ÷ 110 ≥ 0.80" (88) and "Zero" blocking gaps; "only 1-point requirements may be on a POA&M", 3.13.11 eligible "only if encryption is employed but not yet FIPS-validated"; lists the six that "can never be placed on a POA&M"; a Remediation tab where "The projected score updates instantly"; completion date is the assessment date plus 180 days. Says "a Partially Met requirement is scored the same as Not Met". Price not stated | **Applies the plan rules and the 180-day date.** Its what-if is a projected score for a person, not a tool an agent calls. No Jira, no API, no MCP and no agent on that page. No rule section numbers beside reasons. Partial credit for 3.5.3 not stated. VERIFIED |
| [DefectDojo Pro, CMMC Level 2 Assessments](https://docs.defectdojo.com/federal_compliance/cmmc_assessments/) | Scores with 1, 3 and 5 weights, range 110 to −203, 3.13.11 "deducts 3 instead of 5"; Conditional "at a score of at least 88 (80 percent) with every open gap eligible for a POA&M"; above 1 point only 3.13.11 may be deferred; 180 days, then "The assessment flips to expired". Marked "Beta: treat the score as an estimate", weights "pending validation". An API seeds requirements and returns posture evidence | **Applies the plan rules and the 180-day clock.** No what-if or projected score stated. Scanner posture evidence covers four requirements and "never sets a result". No Jira link to the score on that page (DefectDojo can push findings to Jira in general; INFERRED from its wider docs, not this page). No MCP or agent. Pro tier only. VERIFIED |
| [sharlando/poam-forge](https://github.com/sharlando/poam-forge) | Open-source Python (MIT): "NIST SP 800-171 assessment, SPRS scoring, and POA&M generation. Scores scanner evidence over self-attestation." Reads a CSV of scanner findings. README says its per-control weights "are a working approximation" and prints a range of −212 to 110. Created and last pushed Sep 8, 2026; 0 stars | Score and plan generation from scanner files. No plan-eligibility check, no 180-day date and no what-if in the README. No Jira, no MCP. VERIFIED (repo description and README) |

### Feature table
Legend: **Yes**. **No**. **Not stated**: not on the public pages we read, which is not proof the feature is missing.

| Capability | Pass Muster | Exostar | Vanta | Hyperproof | Secureframe | Drata | Petronella | Bastion | DefectDojo Pro | poam-forge | ControlProof | ComplianceMesh | EvidenceDesk | NexusGRC |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 800-171 score with 5/3/1 weights | Yes | Yes | Yes | Yes | Yes | Not stated | Yes | Yes | Yes (Beta) | Yes ("working approximation") | No | No | No | No |
| Partial credit (3.5.3, 3.13.11) | Yes | Not stated | Not stated | Yes | Not stated | Not stated | **No (says none)** | No (Partially Met scored as Not Met; 3.13.11 only as a plan case) | 3.13.11 yes; 3.5.3 not stated | Yes (both) | No | No | No | No |
| Fix-plan eligibility check (88, 1-point cap, encryption exception, six never-on-plan) | **Yes** | Not stated | Not stated | Not stated | Not stated | Not stated | No | **Yes** | **Yes** (six listed: not stated) | Not stated | No | No | No | No |
| Each reason with its rule's section number | **Yes** | Not stated | Not stated | Not stated | Not stated | Not stated | No | Not stated | Not stated | Not stated | No | No | No | No |
| 180-day closeout date with a 14-day warning | **Yes** | Not stated | Not stated | Not stated | Not stated | Not stated | No | Date yes; warning not stated | Clock yes ("flips to expired"); warning not stated | Not stated | No | No | No | No |
| Fix plan with owners and due dates | Yes | Yes | Yes (templates) | Not stated | Yes | Yes | No | Not stated | Not stated | Yes (generated) | No | No | No | Yes (tickets) |
| Score moves from live Jira work | **Yes** | No | No (Jira receives tickets) | Not stated | Not stated | Not stated | No | No | Not stated (scanner posture only) | No (scanner CSV) | Readiness only | Readiness only | Checks only | Not stated |
| A person confirms before Met | Yes | Not stated | Not stated | Not stated | Not stated | Not stated | No | Not stated | Partly (scans "never set a result") | No (evidence overrides the claim) | Partly (one-click link) | No | No | Not stated |
| Draft evidence flag (170.24 "final form") | Yes | Not stated | Not stated | Not stated | Not stated | Not stated | No | Not stated | Not stated | Not stated | No | No | No | No |
| AI evidence check with an exact-quote guard | Yes | No | Not stated | Not stated | Not stated | Not stated | No | Not stated | Not stated | No | No (keywords) | No | No | No |
| Published eval with baselines | Yes | No | No | No | No | No | No | Not stated | Not stated | No | No | No | No | No |
| `what_if` score and plan check for an agent before a change | **Yes** | No | No (lists failing tests) | No | No | No | No | No (a projected score a person sees) | Not stated | No | No | No (audits an issue) | No | No |
| MCP server | Yes | No | Yes | Not stated | Not stated | Link only | No | Not stated | Not stated | No | No | Yes | Yes | No |
| Rovo agent | Yes | No | No | No | No | No | No | No | No | No | Yes | Yes | Yes | Not stated |
| Standalone tested `SKILL.md` | Yes | No | Plugin skills | No | No | No | No | No | No | No | No | No | No | No |
| Runs inside Jira | Yes | No | No | No | No | No | No | No | No | No | Yes | Yes | Yes | Yes |
| Security plan (SSP) writer | No (cut) | Yes | Not stated | Not stated | Yes | Not stated | No | Not stated | Not stated | Not stated | No | No | No | No |
| Automated cloud-infrastructure tests | No | No | Yes | Yes | Yes | Yes | No | Not stated | Partly (scanner posture, 4 requirements) | No (reads scanner files) | No | No | No | No |
| Many frameworks | No (one, on purpose) | No | Yes | Yes | Yes | Yes | No | No (one) | Not stated on that page | No (one) | 3 | 4 | Generic | 4 |

### Why ours wins (each one can be shown on screen)
1. **"94, and the answer is still No."** Pass Muster applies the plan-eligibility rules: the 88 threshold, the 1-point cap, the encryption exception and the six never-on-plan requirements. Bastion and DefectDojo Pro apply them too, and the rules are in many vendor blogs, so the rules alone are not new. Pass Muster is the only one we found that computes this from live Jira fix work and answers an AI agent's what-if before it makes a change. It also gives every reason in plain words beside its section number, which neither of those two pages states. No contest rival uses a regulator's method at all. Demo: close two real work items, watch the score reach 94, and read "Multi-factor sign-in is worth 5 points, so it cannot wait on a plan."
2. **The score comes from the work, and a person confirms it.** When a linked Jira work item is done, the requirement shows "Ready to confirm". A person confirms it, and the number ticks up. Vanta sends failing tests to Jira as tickets, but the score lives in Vanta. Exostar, Hyperproof and Petronella have no Jira link. Demo: the judge marks any requirement Not met and watches the score and the reasons change.
3. **An agent can ask before it acts.** `what_if` returns the new score, whether a plan is still allowed, and why. Vanta's MCP lists failing tests and drafts fixes after the fact. ComplianceMesh's MCP audits one issue against controls. Neither simulates the government score or the plan. Demo: the agent is about to turn off multi-factor sign-in for staff. It sees "97 (−3). A plan is no longer allowed." It stops.
4. **The rules are exact where others slip.** Partial credit for 3.5.3 and 3.13.11, and the fact that only 3.13.11 at 3 may sit on a plan, are tested beside their section numbers, along with the −203 floor and the 87 versus 88 edge. One vendor's free calculator gets partial credit wrong. Demo: the "Check the math" page.
5. **Weak evidence is found and proven.** Code flags catch "No evidence linked" and "Evidence is a draft", based on the rule's "final form" language. When a person asks, an AI verdict quotes the evidence exactly, or the code throws the verdict out. A frozen 40-pair set is scored against two baselines ("a link exists" and keyword match), and its label hash is shown. No rival publishes an evidence eval.
6. **The skill works alone.** `skill/pass-muster/SKILL.md` (MIT) teaches any agent the 110-row table, the scoring and the plan rules, with worked examples. A test checks every example against the engine. Evidence Pack ships a skill for its own actions; ours works with no app installed.

### Where a rival beats us, and what we do about it
| Rival strength | What we do |
| --- | --- |
| Vanta, Drata and Secureframe test cloud infrastructure automatically, cover many frameworks and write security plans | Stay narrow on purpose. Pass Muster is for teams that already fix gaps in Jira. We say plainly that it does not replace a compliance platform, and we cut the SSP writer |
| Exostar is built for this program and writes the security plan and fix plan | We do not compete on documents. Our edge is the plan rules, Jira as the source and the agent check. Never claim Exostar lacks a feature its page does not mention; write "not stated" |
| Hyperproof already gets partial credit right | Partial credit is not our headline. The plan rules and `what_if` are |
| Bastion and DefectDojo Pro already apply the plan rules and the 180-day clock, and Bastion shows a projected score that "updates instantly" | Never say we are the only tool with the plan rules. Lead with what they do not state: the score comes from live Jira fix work, a person confirms, every reason carries its section number, and an agent can call `what_if` before a change. Bastion's projection is for a person at a screen; ours is a tool an agent calls |
| poam-forge is free and open source | It scores scanner files with weights it calls approximate, and it states no plan check. Our rule tests and the standalone skill are the open, checkable part |
| ComplianceMesh's MCP does "pre-merge compliance checks", close to `what_if` in spirit | Show the difference in one line: theirs audits a ticket against controls; ours simulates the government score and the plan decision with rule references. The video spends 50 seconds on it |
| ReAttest's hash-chained ledger proves evidence did not change | We do not watch evidence for changes (that is also StillTrue's ground). "Save as assessment" freezes a dated snapshot, and that is enough for this scope |
| ControlProof's freshness rules and Evidence Pack's GitHub connector are broader evidence sources | Breadth is not our game. One rule set, made exact and checkable by the judge |
| An assessor works per objective (320 objectives), and Pass Muster works per requirement (110) | The board says that a Met tick is a person's claim that all objectives are satisfied (170.24(b)(1)). Objectives are on the cut list |
| The MCP bonus is the most crowded prize (276 repos mention `rovo:mcp`) | `what_if` is a job no rival lists. The skill is standalone and tested. The Rovo agent is an equal claim |

---

## (d) Proof of benefit

| Claim | How we measure it | Target | Where it shows |
| --- | --- | --- | --- |
| The score and plan check follow the rule exactly | Rule tests, each tied to a section number (list in design.md, "Check the math"), run on every build | All pass, count shown live | "Check the math" page, acceptance check 2 |
| The skill teaches the same rules | Every worked example in `SKILL.md` runs through the engine in a test | All pass | Check 3, skill README |
| A high score alone is not the rule | The seeded path: 84 (No, 3 reasons), then 94 (still No, 2 reasons), then 100 (Yes) | Exact numbers and reasons | Check 7, video beat 3 |
| The board and the agent agree | Score, plan and `what_if` answers from Rovo and from an outside MCP client, compared to the board | 3 of 3 sampled questions match; `what_if` returns 97 and not allowed for the seeded case | Checks 12 and 13 |
| The evidence check catches off-topic evidence that a spreadsheet would count | Frozen 40-pair set (16 On topic, 12 Partly, 12 Off topic, of which 8 share keywords with the requirement on purpose). Three rows: "a link exists" (calls every pair On topic, so 12 of 12 Off topic pairs are called On topic by construction), keyword match, and Pass Muster | Pass Muster: 0 Off topic pairs called On topic (at most 1 is acceptable), accuracy at least 80% (32 of 40), and at least 20 points above keyword match | "Check the math", check 11 |
| Every AI quote is real | The quote guard is checked on every eval item and on the seeded run | 100% of shown quotes appear in their source | Check 8 |
| Weak evidence is visible as points at risk | The seeded company | "9 points rest on weak evidence", 3 items | Check 8 |
| It costs little and works without AI | Kit cost line after a seeded "Check evidence"; AI-off run | Under 100 AI calls and under 90,000 tokens for the first full check on the sample; 0 calls with AI off | Check 10 |
| It is faster than a spreadsheet for "may we use a plan, and if not, why?" | One timed walkthrough on the seeded company: by hand from a 110-row spreadsheet versus in Pass Muster. One person, labeled as such, not a study | Report the two times as measured. No claim if not run | Optional line in the submission |
