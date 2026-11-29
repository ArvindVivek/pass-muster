// Plain names for the rule tests on "Check the math". A test's title is its id: it is written for
// the people who keep the code, so some titles carry code words ("warnFrom", "BAD_PARTIAL",
// "returns null"). The id stays internal; the page shows the plain name from this table. A title
// with no entry here is already plain, and is shown with a capital first letter.
// lib/ruleTestNames.test.ts reads the build's own test list and fails if any shown name still
// has a code word, so a new test title with one needs an entry here.

/** Keyed by the test title without its "[section]" tag. */
export const PLAIN_TEST_NAMES: Record<string, string> = {
  // Dates
  'the warning window is the last 14 days: warnFrom is the deadline minus 13': 'The warning window is the last 14 days: it starts 13 days before the deadline',
  'daysLeft counts down from today and goes negative after the deadline': 'The days left count down from today and go below zero after the deadline',
  'a bad date throws instead of shifting quietly': 'A date that does not exist is refused, never moved to a nearby day',
  'dates in text read as "Jun 13, 2027" and today is taken in UTC': 'Dates read as "Jun 13, 2027", and "today" is the same day for everyone (world standard time)',
  'the last 14 days start at the deadline minus 13, not minus 14': 'The last 14 days start 13 days before the deadline, not 14',
  'with the Conditional date on seed day, the item due in 170 days warns': 'With the Conditional status date on the day the sample is loaded, the item due in 170 days warns',
  // Requirement IDs
  'the canonical ID passes through': 'A requirement ID in its standard form is kept as it is',
  'the eCFR hyphen spelling and lower case are normalized': 'An ID typed with a hyphen or in lower case is read as the standard ID',
  'the short and bare NIST forms resolve to the canonical ID': 'A short ID, or the number alone such as 3.5.3, is read as the standard ID',
  'unknown numbers and junk return null': 'Unknown numbers and junk text match no requirement',
  'every ID normalizes to itself in any letter case and with the eCFR hyphen': 'Every ID is read as itself in any letter case, and with a hyphen in place of the dot',
  'normalizes the eCFR hyphen spelling of IA-L2-3.5.1 and IA-L2-3.5.2 to dot form': 'IA-L2-3.5.1 and IA-L2-3.5.2, which the online rule text spells with a hyphen, are stored with a dot',
  // What-if changes
  'one change in canonical form': 'One what-if change in the standard form is read correctly',
  'a partial and its short alias parse for the right requirement': 'Partial credit, by its full or short name, is read for the right requirement',
  'an unknown status or a missing "=" is BAD_STATUS': 'An unknown status, or a missing "=", is refused',
  'a partial on the wrong requirement is BAD_PARTIAL with a reason': 'Partial credit on the wrong requirement is refused, with a reason',
  'a partial with a status other than not_met, an unknown partial, or partly_met alone is BAD_PARTIAL': 'Partial credit is refused with any status other than Not met, with an unknown kind, or with no kind named',
  'more than 20 changes is TOO_MANY_CHANGES, and 20 is fine': 'More than 20 changes are refused, and 20 is fine',
  'an empty string, or only separators, is EMPTY_CHANGES': 'Empty text, or only commas and semicolons, is refused',
  'ignoreNoPlanFor skips the plan-item check for those IDs only': 'A what-if skips the plan-item check for the changed requirements only',
  'warnings never decide the answer: allowed is exactly "no reasons"': 'Warnings never decide the answer: a plan is allowed exactly when there are no reasons',
  'a what-if score always matches scoring the changed state directly': 'A what-if score always equals the score the same statuses would get if saved',
  'any list of up to 20 changes survives a write-then-parse round trip': 'Any list of up to 20 changes reads back the same after it is written out',
  'newReasons lists only codes that are new or that gained a requirement': 'A what-if lists only the reasons that are new, or that now name one more requirement',
  'never changes the state it was given': 'A what-if never changes the saved statuses',
  'reports the score before and after, and the change between them': 'A what-if reports the score before and after, and the change between them',
  'assumes a plan item for each changed requirement, so a new 1-point gap stays allowed': 'A what-if assumes a plan item for each changed requirement, so a new 1-point gap stays allowed',
  // The requirement table
  'has 110 rows with unique, well-formed IDs': 'The table has 110 requirements, each with its own well-formed ID',
  'has exactly the 42 five-point rows': 'The table has exactly the 42 five-point requirements',
  'has exactly the 14 three-point rows': 'The table has exactly the 14 three-point requirements',
  'has exactly two partial-credit rows, stored at 5 points': 'The table has exactly two partial-credit requirements, each worth 5 points in full',
  'the system security plan is the only gate and carries no points': 'The system security plan carries no points, and is the only requirement a score cannot be reported without',
  'every other row is worth 1 point': 'Every other requirement is worth 1 point',
  'the sum of the maximum costs is 313': 'The most points that can be lost is 313',
  'exactly six rows can never be on a fix plan': 'Exactly six requirements can never be on a fix plan',
  'partialKind and gate keys appear only on their rows, never as null': 'The partial-credit and security-plan marks appear only on their own requirements',
  'families appear in the fixed order, rows sorted by number within a family': 'Families appear in a fixed order, with requirements sorted by number inside each family',
  'the ID prefix equals the family, and each family has one family name': 'Each ID starts with its family letters, and each family has one name',
  'statements and short names are non-empty single-spaced text with no footnote markers': 'Requirement texts and short names are never empty, with no footnote marks or double spaces',
  'plain names are sentence case, short, with no trailing period or banned words': 'Plain names are short, in sentence case, with no period at the end and no banned words',
  'the citation record cites every source with a hash and has no cross-check mismatches': 'Every source is cited with a fingerprint of its text, and every cross-check agrees',
  // Scoring
  'all not met gives the floor of -203': 'All not met gives the lowest score, -203',
  'an empty state counts every requirement as not assessed, so it scores like not met': 'With nothing entered, every requirement counts as Not assessed, which scores like Not met',
  'not_assessed costs the same as not_met': 'Not assessed costs the same as Not met',
  'both Met sub-statuses cost nothing': 'Met (enduring exception) and Met (temporary deficiency) cost nothing',
  'multi-factor sign-in costs 5, or 3 with the remote and privileged partial': 'Multi-factor sign-in costs 5, or 3 when it covers remote and admin access only',
  'a stored partial on the wrong requirement is ignored and logged': 'Partial credit saved on the wrong requirement is ignored, and noted in the log',
  'a stored partial with a status other than not_met is ignored': 'Partial credit saved with any status other than Not met is ignored',
  'the score is 110 minus the cost of the gaps, and lost equals the family totals': 'The score is 110 minus the cost of the gaps, and the points lost equal the family totals',
  'a family that does not own the number is rejected, not guessed': 'A requirement number under the wrong family letters is refused, never guessed',
  // The plan check and the next steps. The page calls a finding a "reason".
  'several make one finding with a plural text': 'Several of them make one reason, worded in the plural',
  'several big gaps make one finding, listed by cost then table order': 'Several big gaps make one reason, listed by cost and then in table order',
  'several unplanned gaps make one finding in table order': 'Several gaps with no plan item make one reason, in table order',
  'without a Conditional date there is no deadline and no date finding': 'Without a Conditional status date there is no deadline and no reason about dates',
  'reasons come in the fixed order and every finding cites its rule': 'Reasons come in a fixed order, and each one cites its rule',
  'the sample company plain names match the design table': 'The sample company uses the same plain names the app shows',
  'the demo numbers are all present: 84, 94, 100, the what-if 97, and 87 versus 88': 'The worked numbers are all covered: 84, 94, 100, the what-if 97, and 87 against 88',
  'due on the deadline warns but does not block': 'A plan item due on the deadline day warns but does not block',
  'the shortest path at 84 needs 4 points and closes the four blockers first': 'At 84, the next steps need 4 points and close the four blocking gaps first',
  'the video edit: limiting system access set to not met gives 79 and a gap with no plan item': 'The demo change: limiting system access set to Not met gives 79 and a gap with no plan item',
  'gaps over 1 point and never-on-plan gaps must close, blockers first': 'Gaps over 1 point, and gaps that can never be on a fix plan, must close, blocking gaps first',
  'suggests at most 10 items': 'The next steps list at most 10 items',
  'FIPS encryption at 3 points is not a must-close gap': 'FIPS-validated encryption at 3 points is not a gap that must close',
  // Worked examples
  'there are 12 examples with unique IDs, listing only real requirement IDs': 'There are 12 worked examples, each with its own name, listing only real requirement IDs',
  'example seeded-84 matches the engine': 'Worked example: the sample company at 84',
  'example seeded-94 matches the engine': 'Worked example: the sample company at 94',
  'example seeded-100 matches the engine': 'Worked example: the sample company at 100',
  'example what-if-97 matches the engine': 'Worked example: the what-if that drops to 97',
  'example score-87 matches the engine': 'Worked example: a score of 87',
  'example score-88 matches the engine': 'Worked example: a score of 88',
  'example sc-at-3-allowed matches the engine': 'Worked example: encryption at 3 points, plan allowed',
  'example sc-at-5-blocked matches the engine': 'Worked example: encryption at 5 points, plan blocked',
  'example ia-at-3-blocked matches the engine': 'Worked example: multi-factor sign-in at 3 points, plan blocked',
  'example ssp-gate matches the engine': 'Worked example: no system security plan',
  'example due-after-180-days matches the engine': 'Worked example: a plan item due after the 180 days',
  'example due-in-last-14-days matches the engine': 'Worked example: a plan item due in the last 14 days',
  'no Forge code is loaded: the engine and this test import no @forge package': 'The scoring code stands alone: it loads no Atlassian platform code',
  // The Rovo agent's copy of the table
  'matches what the sync script would write (--check exits 0)': 'The agent\'s requirement table is an exact copy of the one the app scores with',
  'has 110 rows that agree with the engine on ID, points and partial credit': 'The agent\'s table has 110 requirements that agree with the app on ID, points and partial credit',
  'flags exactly the six never-on-plan IDs': 'The agent\'s table marks exactly the six requirements that can never be on a fix plan',
  'SKILL.md is under 500 lines and carries the front-matter name': 'The agent\'s instructions are under 500 lines and carry their name',
  'every "ID (points)" in SKILL.md matches the engine table, and the change table has 20 rows': 'Every "ID (points)" in the agent\'s instructions matches the app\'s table, and its list of changes has 20 rows',
  'SKILL.md names the what-if tool fallback and the limits line': 'The agent\'s instructions say what to do when the what-if tool is unavailable, and carry the limits line',
};

/** "[170.21(a)(2)(ii)] Not met when ..." becomes "Not met when ...". */
export function stripRuleTag(name: string): string {
  return name.replace(/^\s*\[[^\]]*\]\s*/, '');
}

/** The name the page shows for a rule test: the plain name, with a real minus sign before a number. */
export function shownTestName(name: string): string {
  const id = stripRuleTag(name);
  const plain = PLAIN_TEST_NAMES[id] ?? id;
  const text = plain.replace(/(^|[\s(])-(?=\d)/g, '$1−');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Words that belong to the code, not to the reader: camelCase, snake_case, SHOUTING_CASE, file
 * names, command flags, package names, and a few terms of art. The test uses it on every shown name.
 */
export const CODE_WORD = /[a-z][A-Z]|[A-Za-z]_[A-Za-z]|\.(?:md|json|ts|mjs)\b|(?:^|[\s(])--\w|@\w|\b(?:null|throws?|pars(?:e|es|ed|ing)|normaliz\w*|canonical|alias\w*|eCFR|engine|sub-status\w*|front-matter|round trip|string|boolean|undefined)\b/;
