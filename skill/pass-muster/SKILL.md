---
name: pass-muster-800-171
description: Use when scoring NIST SP 800-171 Rev 2 for a DoD Level 2 self-assessment, or when checking whether open gaps may sit on a POA&M (a fix plan).
---

# Pass Muster: the NIST SP 800-171 score and the fix-plan rules

This skill lets you score a company's NIST SP 800-171 Rev 2 self-assessment and check whether its
open gaps may wait on a fix plan, by hand, with no app installed. The rules come from 32 CFR part
170, the rule for CMMC (the Defense Department's Cybersecurity Maturity Model Certification
program, which checks that defense manufacturers and suppliers protect controlled data). Part 170
has been in force, unchanged, since Dec 16, 2024 (last checked Nov 28, 2026).

If the Pass Muster app is installed, call its what-if tool instead of computing by hand.

Files in this folder:
- `requirements.json`: the 110 requirements. Each row has `id`, `family`, `shortName`,
  `plainName`, `points` (what it costs when not met), `partialKind` (only on the two rows that
  allow partial credit) and `neverOnPlan`.
- `examples.json`: 12 worked examples, each with the engine's frozen answer.

## 1. What the score is (32 CFR 170.24)

- Every assessment starts at **110**, one point per requirement.
- Each requirement that is not met subtracts its `points` value: 5, 3 or 1. One requirement,
  CA.L2-3.12.4 (system security plan), is worth 0 (see below).
- If all 110 are not met, the score is **-203** (110 - 313). So the score runs from 110 down
  to -203.
- A Level 2 self-assessment needs every requirement met. A lower score may still earn a
  "Conditional" status if the open gaps qualify for a fix plan (section 3).

## 2. How to compute it

Start at 110 and walk all 110 rows. For each row, take its status:

| Status | Cost | Rule |
| --- | --- | --- |
| `met` | 0 | 170.24(b)(1)(i) |
| `met_enduring_exception` | 0 | 170.24(b)(1)(ii) |
| `met_temporary_deficiency` | 0 | 170.24(b)(1)(ii) |
| `na` (does not apply) | 0 | 170.24(b)(3) |
| `not_met` | `points` | 170.24(c)(2) |
| `not_assessed` | `points` | Our rule: a row nobody has assessed counts as not met, so the score never flatters |

A row with no status at all is `not_assessed`, so it also costs its points.

**Partial credit (170.24(c)(2)(i)(B)(4) and (5)).** Only two requirements allow it, and only when
the status is `not_met`. Each then costs **3 instead of 5**:

| Requirement | Partial kind | When it applies |
| --- | --- | --- |
| IA.L2-3.5.3 (5) Multi-factor sign-in | `mfa_remote_privileged` | Multi-factor sign-in is used for remote and privileged access, but not for all staff |
| SC.L2-3.13.11 (5) FIPS-validated encryption | `encryption_not_fips` | Encryption is in place, but it is not FIPS-validated |

No other requirement has partial credit. A partial on any other row, or with any status other
than `not_met`, is a mistake: ignore it and say so.

**The system security plan gate (170.24(c)(2)(i)(B)(6)).** CA.L2-3.12.4 (0) costs 0 points when
not met, but without a system security plan there is no score to report. Say: "Score cannot be
reported until the system security plan is in place." It also blocks the fix plan (section 3).

The lost points are the sum of the costs. Score = 110 - lost.

## 3. May the open gaps wait on a fix plan?

A POA&M (Plan of Action and Milestones) is a written fix plan: a list of the open gaps, each with
an owner and a due date. A fix plan lets the company take a "Conditional" status while it closes
the gaps. We say "fix plan" from here on.

An **open gap** is any requirement that costs points, plus CA.L2-3.12.4 when it is not met.
Check these rules in this order. Each failed rule is one reason, listing every matching ID. The
plan is **allowed** only when there are no reasons. Warnings never block.

| # | Code | The plan is blocked when | Rule |
| --- | --- | --- | --- |
| 1 | `SCORE_BELOW_88` | The score is below 88 (80% of 110) | 32 CFR 170.21(a)(2)(i) |
| 2 | `GAP_OVER_1_POINT` | An open gap costs more than 1 point. **One exception:** SC.L2-3.13.11 at 3 (`encryption_not_fips`) may wait. IA.L2-3.5.3 at 3 may **not**. | 32 CFR 170.21(a)(2)(ii) |
| 3 | `NEVER_ON_PLAN` | An open gap is one of the six that can never be on a plan (list below), whatever its points | 32 CFR 170.21(a)(2)(iii) |
| 4a | `NO_PLAN_ITEM` | An open gap has no fix plan item | 32 CFR 170.24(c)(2)(i)(B)(6) |
| 4b | `PLAN_ITEM_INCOMPLETE` | An open plan item has no owner or no due date | Our rule |
| 5 | `DUE_AFTER_DEADLINE` | A Conditional date is set, and an open plan item is due after the 180-day deadline | 32 CFR 170.21(b) |
| W | `DUE_IN_LAST_14_DAYS` (warning only) | A Conditional date is set, and an open plan item is due in the last 14 days before the deadline | Our rule, from 32 CFR 170.16(a)(1)(ii)(B) |

**The six that can never be on a fix plan (170.21(a)(2)(iii)):**

| ID (points) | Plain name |
| --- | --- |
| AC.L2-3.1.20 (1) | Control outside system connections |
| AC.L2-3.1.22 (1) | Control data on public systems |
| CA.L2-3.12.4 (0) | System security plan |
| PE.L2-3.10.3 (1) | Escort visitors |
| PE.L2-3.10.4 (1) | Physical access logs |
| PE.L2-3.10.5 (1) | Manage keys and badges |

Note that rules 2 and 3 are separate. Escort visitors costs only 1 point, so it passes rule 2,
but it still fails rule 3.

## 4. The 180-day rule and the last-14-days warning

- **170.21(b):** every fix plan item must be closed within **180 days** of the Conditional status
  date. Deadline = Conditional date + 180 calendar days. Use UTC dates with no times.
- A due date **on** the deadline is allowed. A due date after it blocks (`DUE_AFTER_DEADLINE`).
- **Our warning (14 days):** closing out means a new self-assessment whose score must be posted
  (170.16(a)(1)(ii)(B)). A due date in the last 14 days leaves little time for that, so it warns.
  The first day that warns is deadline - 13 days. So a due date warns when
  deadline - 14 days < due date <= deadline. 14 days is our margin, not a number in the rule.
- Days left = deadline - today. It goes negative once the deadline has passed.
- With no Conditional date, skip rules 5 and W.

Example: a Conditional date of Dec 1, 2026 gives a deadline of May 30, 2027. Due dates from
May 17 to May 30, 2027 warn. A due date of May 31, 2027 or later blocks.

## 5. Map a code or config change to requirement IDs

When a change to code, infrastructure or settings could break a requirement, find the IDs here,
then re-score with those rows set to `not_met`. The number after each ID is its cost in points.

| # | Change | Requirement IDs (points) |
| --- | --- | --- |
| 1 | Turn off multi-factor sign-in, or exempt some users from it | IA.L2-3.5.3 (5); for remote maintenance accounts also MA.L2-3.7.5 (5) |
| 2 | Disable audit logging, or stop alerts when logging fails | AU.L2-3.3.1 (5), AU.L2-3.3.4 (1) |
| 3 | Change TLS settings or disk encryption (TLS version, cipher list, crypto library, disk encryption off) | SC.L2-3.13.11 (5), SC.L2-3.13.8 (3); data at rest also SC.L2-3.13.16 (1) |
| 4 | Open a firewall port, or add an allow-all security group rule | SC.L2-3.13.1 (5), SC.L2-3.13.6 (5); an unneeded service also CM.L2-3.4.7 (5) |
| 5 | Grant broad admin rights, or widen an access policy | AC.L2-3.1.5 (3), AC.L2-3.1.7 (1) |
| 6 | Remove a sign-in or permission check from an endpoint | AC.L2-3.1.1 (5), AC.L2-3.1.2 (5) |
| 7 | Lengthen or remove the session timeout or screen lock | AC.L2-3.1.10 (1), AC.L2-3.1.11 (1), SC.L2-3.13.9 (1) |
| 8 | Raise or remove the failed sign-in lockout | AC.L2-3.1.8 (1) |
| 9 | Weaken the password policy (length, complexity, reuse) | IA.L2-3.5.7 (1), IA.L2-3.5.8 (1) |
| 10 | Store or send passwords or secrets in plain text | IA.L2-3.5.10 (5) |
| 11 | Change how encryption keys are stored or rotated | SC.L2-3.13.10 (1) |
| 12 | Add a VPN or remote access path, or allow split tunneling | AC.L2-3.1.12 (5), AC.L2-3.1.13 (5), AC.L2-3.1.14 (1), SC.L2-3.13.7 (1) |
| 13 | Put a public-facing service on the internal network | SC.L2-3.13.5 (5) |
| 14 | Loosen who can read, change or delete audit logs | AU.L2-3.3.8 (1), AU.L2-3.3.9 (1) |
| 15 | Change or remove clock sync (NTP) | AU.L2-3.3.7 (1) |
| 16 | Use a shared account, or drop the user name from log entries | AU.L2-3.3.2 (3), IA.L2-3.5.1 (5) |
| 17 | Turn off vulnerability or dependency scanning in the build | RA.L2-3.11.2 (5), RA.L2-3.11.3 (1) |
| 18 | Turn off automatic patching, or pin a version with a known flaw | SI.L2-3.14.1 (5) |
| 19 | Remove malware protection, or stop its updates or scans | SI.L2-3.14.2 (5), SI.L2-3.14.4 (5), SI.L2-3.14.5 (3) |
| 20 | Skip change review, or let settings drift from the baseline | CM.L2-3.4.2 (5), CM.L2-3.4.3 (1), CM.L2-3.4.4 (1) |

The table is a starting point, not a full list. Read the `plainName` of nearby rows in
`requirements.json` before you answer. If a change touches a never-on-plan row (section 3), say
that it must be fixed before any fix plan.

## 6. Worked examples

`examples.json` holds 12 examples. Each one is
`{ id, description, statuses, conditionalDate?, today?, planDue?, unplanned?, expect }`, where
`expect` is `{ score, reportable, allowed, reasonCodes, warnings }`. Every `expect` was computed by
the Pass Muster engine and then frozen, and a test checks them against the engine on every build.

How to read an example:
- `statuses` lists only the rows that are not `met`, as `{ "<id>": { status, partial? } }`.
  Every row not listed is `met`.
- Fix plan items: every listed `not_met` or `not_assessed` row has a complete open plan item
  (owner set). It is due on `planDue` if the example gives one, else 60 days after
  `conditionalDate`, else on 2027-01-15. Rows in `unplanned` have no plan item.
- `conditionalDate` and `today` feed the 180-day rule. With no `conditionalDate`, rules 5 and W
  are skipped.

The 12 examples: `seeded-84`, `seeded-94`, `seeded-100`, `what-if-97`, `score-87`, `score-88`,
`sc-at-3-allowed`, `sc-at-5-blocked`, `ia-at-3-blocked`, `ssp-gate`, `due-after-180-days` and
`due-in-last-14-days`.

### Example `seeded-94`: two rules block at 94

Open gaps: IA.L2-3.5.3 (5), SC.L2-3.13.11 at 3 (`encryption_not_fips`), PE.L2-3.10.3 (1), and
seven more 1-point gaps (AC.L2-3.1.8, AC.L2-3.1.9, AC.L2-3.1.10, AU.L2-3.3.4, CM.L2-3.4.9,
IA.L2-3.5.6, MP.L2-3.8.4). MA.L2-3.7.6 is `met_enduring_exception` and AC.L2-3.1.16 is `na`, so
they cost nothing.

1. Lost = 5 + 3 + 1 + 7 x 1 = 16. Score = 110 - 16 = **94**.
2. Rule 1: 94 is at least 88. Passes.
3. Rule 2: IA.L2-3.5.3 costs 5. **Blocks.** SC.L2-3.13.11 at 3 is the one exception, so it passes.
4. Rule 3: PE.L2-3.10.3 (escort visitors) can never be on a plan. **Blocks.**
5. Rule 4: every gap has a complete plan item. Passes. No Conditional date, so skip rules 5 and W.

Answer: 94, not allowed, reasons `GAP_OVER_1_POINT` ("Multi-factor sign-in is worth 5 points,
so it cannot wait on a plan.") and `NEVER_ON_PLAN`.

### Example `what-if-97`: partial credit on multi-factor sign-in still blocks

Start from `seeded-100` (the gaps above with IA.L2-3.5.3 and PE.L2-3.10.3 met: lost = 3 + 7 = 10,
score 100, allowed). Now multi-factor sign-in covers remote and privileged access only:
IA.L2-3.5.3 = `not_met` with `mfa_remote_privileged`.

1. IA.L2-3.5.3 costs 3, not 5. Score = 100 - 3 = **97**.
2. Rule 1: 97 is at least 88. Passes.
3. Rule 2: IA.L2-3.5.3 costs 3, which is more than 1, and the exception covers only
   SC.L2-3.13.11. **Blocks.**

Answer: 97, not allowed, reason `GAP_OVER_1_POINT` ("Multi-factor sign-in is worth 3 points, so
it cannot wait on a plan."). Compare `sc-at-3-allowed`: SC.L2-3.13.11 at 3 alone gives 107 and is
allowed.

### Example `due-in-last-14-days`: a warning, not a block

One gap: AU.L2-3.3.4 (1), with a plan item due May 25, 2027. The Conditional date is Dec 1, 2026.

1. Score = 110 - 1 = **109**. Rules 1 to 4 pass.
2. Deadline = Dec 1, 2026 + 180 days = May 30, 2027. May 25 is not after it, so rule 5 passes.
3. The warning starts on May 17, 2027 (deadline - 13 days). May 25 falls inside, so it warns.

Answer: 109, allowed, warning `DUE_IN_LAST_14_DAYS`. In `due-after-180-days` the same item is
due June 15, 2027, after the deadline, so `DUE_AFTER_DEADLINE` blocks.

## 7. How to answer

- Give the score, whether the fix plan is allowed, and every reason with its rule section.
  Mark our own rules (not assessed counts as not met, incomplete plan items, the 14-day warning)
  as ours.
- When a change is hypothetical, say you assumed a fix plan item would be added for each new gap.
- Use the `plainName` from `requirements.json` in sentences, with the ID beside it.

## 8. Limits

A working aid, not legal advice. The Affirming Official decides. (The Affirming Official is the
senior person at the company who signs that the assessment is true.) This skill does not post
anything to the government, and it does not judge whether evidence is good enough. Check that
32 CFR part 170 is unchanged before relying on these numbers.
