import { getRequirement, reqIdByNumber } from './table';
import type { ReqId } from './types';

// 'AC.L2-3.1.1', 'ac-l2-3.1.1' (the eCFR spells IA-L2-3.5.1 this way), 'AC.3.1.1', or the bare
// NIST number '3.1.1'. Surrounding spaces are ignored.
const FULL = /^([A-Z]{2})\s*[.-]\s*(?:L2\s*-\s*)?(3\.\d{1,2}\.\d{1,2})$/;
const BARE = /^(3\.\d{1,2}\.\d{1,2})$/;

/** Returns the canonical ID, or null when the input names no requirement in the table. */
export function normalizeReqId(input: string): ReqId | null {
  const s = input.trim().toUpperCase();
  const bare = BARE.exec(s);
  if (bare) return reqIdByNumber(bare[1]!) ?? null;
  const full = FULL.exec(s);
  if (!full) return null;
  const id = `${full[1]}.L2-${full[2]}`;
  // A family that does not own the number ('AC.L2-3.5.3') is a wrong ID, not a typo to fix.
  return getRequirement(id) ? id : null;
}
