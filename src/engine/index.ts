// The engine's public API (docs/design.md section 3). Pure functions: no Forge, no AI, no I/O.
// The skill, the resolvers, the actions and the UI all import from here only.
export { requirements } from './table';
export { normalizeReqId } from './normalize';
export { computeScore } from './score';
export { checkPlan } from './plan';
export { closeoutDates } from './dates';
export { shortestPath } from './path';
export { parseChanges } from './parseChanges';
export { whatIf } from './whatIf';
export { RULES_CHECKED_ON } from './rules';
export type * from './types';
