// The daily AI token budget (design.md section 12). Every number here comes from measured use,
// and test/ai/budget.test.ts recomputes each total from the real prompt and page texts. No
// imports, so the mock UI can show the same numbers.
//
// Tokens per pair = the kit's text estimate (characters / 3.5) + SCHEMA_OVERHEAD_TOKENS
// + OUTPUT_TOKENS_PER_PAIR. The pages differ in length, so the totals are sums, not one rate.

/**
 * Why 1,055: on Nov 28, three paper-test pairs through the kit's Claude adapter
 * (claude-haiku-5-5) used 981 + 87, 944 + 82 and 983 + 87 tokens (input + output).
 * Paper-test pages are short; sample pages run longer, so a sample pair averages about 1,170.
 */
export const MEASURED_TOKENS_PER_PAIR = 1_055;

/** Why 85: the measured output was 82 to 87 tokens (a verdict, one quote, one reason). */
export const OUTPUT_TOKENS_PER_PAIR = 85;

/**
 * Why 320: measured input minus the kit's text estimate was 305, 314 and 336 tokens on the three
 * live pairs. The adapter also sends the answer schema as a JSON output format, and the kit's
 * estimate counts only the system and user text, so this part is the same on every call.
 */
export const SCHEMA_OVERHEAD_TOKENS = 320;

/** Why 96: the sample company's AI pairs (design.md section 9). */
export const SAMPLE_PAIRS = 96;

/** Why 40: the frozen eval set, eval/co-evidence-40.json. */
export const EVAL_PAIRS = 40;

/**
 * Why 117,000: the 96 sample pairs sum to 116,984 tokens by the rule above, rounded up. It rose
 * from 112,500 on Dec 3 to 5, when sample pages gained the sentences the real model needed to
 * call every intended-good pair on topic (the last four: other alternate work sites, the system
 * boundary, admin actions in the audit log, and who can read or change the logs).
 */
export const SAMPLE_CHECK_TOKENS = 117_000;

/** Why 42,700: the 40 eval pairs sum to 42,635 tokens by the rule above, rounded up. */
export const EVAL_RUN_TOKENS = 42_700;

/**
 * Why 1: the kit's canRerun allows one eval run per set, per site, per day by default (kit
 * v0.1.0), which is what the design asks for: a judge can re-check the numbers once, and a
 * looping button cannot run up the bill.
 */
export const EVAL_RUNS_PER_DAY = 1;

/** What Check the math says when the eval cannot run again today. Kept beside the number it states. */
export const EVAL_LIMIT_TEXT = 'You can run this once a day per site.';

/** Why 4: the evidence job runs 4 calls at once (PARALLEL_CALLS in src/jobs/evidenceJob.ts). */
export const CALLS_IN_FLIGHT = 4;

/**
 * Why 1,300: while a call runs, the kit holds back its estimate (characters / 3.5, plus the 400
 * output tokens it asks for) and counts it against the cap. The largest pair holds back 1,293.
 */
export const HELD_BACK_PER_CALL = 1_300;

/**
 * Why 220,000: one full sample check (117,000), one eval run (42,700) and the room held back
 * for 4 running calls (5,200) come to 164,900. That leaves 55,100 tokens, enough to re-check
 * about 45 edited pages (or load the sample a second time partway) in one day. The kit's
 * default of 150,000 would stop the eval run partway after a full sample check.
 * src/index.ts passes this to the kit with init({ dailyTokens }). The Forge variable
 * LLM_DAILY_TOKENS_PER_INSTALL still wins when set, so no owner step is needed before deploy.
 */
export const DAILY_TOKEN_CAP = 220_000;

/** The planned day: one sample check, every allowed eval run, and the room held for running calls. */
export const PLANNED_DAY_TOKENS =
  SAMPLE_CHECK_TOKENS + EVAL_RUNS_PER_DAY * EVAL_RUN_TOKENS + CALLS_IN_FLIGHT * HELD_BACK_PER_CALL;

/** Edited sample pages that can still be re-checked after the planned day. */
export const SPARE_RECHECK_PAIRS = Math.floor(
  (DAILY_TOKEN_CAP - PLANNED_DAY_TOKENS) / (SAMPLE_CHECK_TOKENS / SAMPLE_PAIRS),
);
