// Save assessment (docs/design.md section 4, co_assessment): a frozen snapshot of the score, the
// plan check and the weak list at one moment, with who saved it. Later edits never change it.
import type { AssessmentRow } from '../contracts';
import { RULES_CHECKED_ON } from '../engine';
import { insertAssessment } from '../store/repo';
import { getConditionalDate } from '../store/settings';
import { buildBoard } from './board';

export async function saveAssessment(accountId: string): Promise<AssessmentRow> {
  const [board, conditionalDate] = await Promise.all([buildBoard(), getConditionalDate()]);
  // Deep copies, so nothing that later touches the board objects can reach the saved row.
  return insertAssessment({
    score: board.score.score,
    allowed: board.plan.allowed,
    reasons: structuredClone(board.plan.reasons),
    weakPoints: board.weak.points,
    weakItems: structuredClone(board.weak.items),
    conditionalDate,
    rulesCheckedOn: RULES_CHECKED_ON,
    savedBy: accountId,
  });
}
