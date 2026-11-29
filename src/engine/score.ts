// The working score, 32 CFR 170.24. No AI, no I/O.
import { FAMILIES, compareReqIds, requirements } from './table';
import { FLOOR_SCORE, FREE_STATUSES, MAX_SCORE, PARTIAL_COST, REPORT_BLOCK_TEXT } from './rules';
import type { EngineState, Family, Gap, Partial, Requirement, ReqState, ScoreResult } from './types';

export interface RowCost { cost: number; partial: Partial; open: boolean; sspMissing: boolean }

/**
 * What one requirement costs in a state. A missing row is not_assessed, which costs like
 * not_met (our rule). A stored partial that does not apply (wrong requirement, or a status
 * other than not_met) is ignored and logged.
 */
export function rowCost(req: Requirement, st: ReqState | undefined): RowCost {
  const status = st?.status ?? 'not_assessed';
  const stored = st?.partial ?? 'none';
  if (FREE_STATUSES.has(status)) {
    if (stored !== 'none') console.warn(`[engine] ignored partial ${stored} on ${req.id}: status is ${status}`);
    return { cost: 0, partial: 'none', open: false, sspMissing: false };
  }
  // not_met or not_assessed from here on.
  if (req.gate === 'ssp') {
    // 170.24(c)(2)(i)(B)(6): no points, but the score cannot be reported and it is an open gap.
    return { cost: 0, partial: 'none', open: true, sspMissing: true };
  }
  let partial: Partial = 'none';
  if (stored !== 'none') {
    if (status === 'not_met' && req.partialKind === stored) partial = stored;
    else console.warn(`[engine] ignored partial ${stored} on ${req.id}: it applies only to its own requirement when not met`);
  }
  return { cost: partial === 'none' ? req.points : PARTIAL_COST, partial, open: true, sspMissing: false };
}

export function computeScore(state: EngineState): ScoreResult {
  const lostByFamily = Object.fromEntries(FAMILIES.map((f) => [f, 0])) as Record<Family, number>;
  const gaps: Gap[] = [];
  let lost = 0;
  let sspMissing = false;
  for (const req of requirements()) {
    const c = rowCost(req, state.statuses[req.id]);
    if (!c.open) continue;
    lost += c.cost;
    lostByFamily[req.family] += c.cost;
    if (c.sspMissing) sspMissing = true;
    gaps.push({ reqId: req.id, cost: c.cost, partial: c.partial });
  }
  gaps.sort((a, b) => b.cost - a.cost || compareReqIds(a.reqId, b.reqId));
  return {
    score: MAX_SCORE - lost,
    max: MAX_SCORE,
    floor: FLOOR_SCORE,
    lost,
    lostByFamily,
    gaps,
    reportable: !sspMissing,
    reportBlock: sspMissing ? REPORT_BLOCK_TEXT : null,
  };
}
