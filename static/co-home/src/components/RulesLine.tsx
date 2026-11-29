// The line every tab ends with (CLAUDE.md conventions). The kit's LimitsLine is a different line,
// the AI usage for today, so Pass Muster keeps this one as its own component. The date is one
// constant in the engine.
import { RULES_CHECKED_ON } from '@engine';
import { formatDate } from '@engine/dates';
import { color, space } from '../theme';

export function RulesLine() {
  return (
    <p style={{ color: color.subtlest, fontSize: 12, marginTop: space.s400 }}>
      A working aid. The Affirming Official decides. Nothing is sent to the government. Rules as in 32 CFR part 170,
      unchanged since Dec 16, 2024. Checked on {formatDate(RULES_CHECKED_ON)}.
    </p>
  );
}
