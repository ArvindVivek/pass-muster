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

/** Why 112,500: the 96 sample pairs sum to 112,492 tokens by the rule above, rounded up. */
export const SAMPLE_CHECK_TOKENS = 112_500;

/** Why 42,700: the 40 eval pairs sum to 42,635 tokens by the rule above, rounded up. */
export const EVAL_RUN_TOKENS = 42_700;

/** Why 2: the kit's canRerun allows two eval runs per site per day (Kit rc1 finding 5). */
export const EVAL_RUNS_PER_DAY = 2;

/** What Check the math says when the eval cannot run again today. Kept beside the number it states. */
export const EVAL_LIMIT_TEXT = 'You can run this twice a day per site.';

/** Why 4: the evidence job runs 4 calls at once (PARALLEL_CALLS in src/jobs/evidenceJob.ts). */
export const CALLS_IN_FLIGHT = 4;

/**
 * Why 1,250: while a call runs, the kit holds back its estimate (characters / 3.5, plus the 400
 * output tokens it asks for) and counts it against the cap. The largest pair holds back 1,243.
 */
export const HELD_BACK_PER_CALL = 1_250;

/**
 * Why 220,000: one full sample check (112,500), two eval runs (85,400) and the room held back
 * for 4 running calls (5,000) come to 202,900. That leaves 17,100 tokens, enough to re-check
 * about 14 edited pages, in one day. The old 150,000 came from a 770-token guess per pair; at
 * the real rate it would stop the first eval run partway after a full sample check.
 * The kit reads the cap from the Forge variable LLM_DAILY_TOKENS_PER_INSTALL (default 150,000),
 * so the owner sets that variable to this value before the first deploy.
 */
export const DAILY_TOKEN_CAP = 220_000;

/** The planned day: one sample check, every allowed eval run, and the room held for running calls. */
export const PLANNED_DAY_TOKENS =
  SAMPLE_CHECK_TOKENS + EVAL_RUNS_PER_DAY * EVAL_RUN_TOKENS + CALLS_IN_FLIGHT * HELD_BACK_PER_CALL;

/** Edited sample pages that can still be re-checked after the planned day. */
export const SPARE_RECHECK_PAIRS = Math.floor(
  (DAILY_TOKEN_CAP - PLANNED_DAY_TOKENS) / (SAMPLE_CHECK_TOKENS / SAMPLE_PAIRS),
);
