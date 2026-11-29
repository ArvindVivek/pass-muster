// The 110-row requirement table (data/requirements.json, sourced in data/sources.json), loaded once.
import rows from './data/requirements.json';
import type { Family, ReqId, Requirement } from './types';

export const FAMILIES: readonly Family[] = ['AC', 'AT', 'AU', 'CM', 'IA', 'IR', 'MA', 'MP', 'PS', 'PE', 'RA', 'CA', 'SC', 'SI'];

const TABLE: readonly Requirement[] = Object.freeze((rows as Requirement[]).map((r) => Object.freeze({ ...r })));
const BY_ID: ReadonlyMap<ReqId, Requirement> = new Map(TABLE.map((r) => [r.id, r]));
const ORDER: ReadonlyMap<ReqId, number> = new Map(TABLE.map((r, i) => [r.id, i]));
/** '3.5.3' -> 'IA.L2-3.5.3'. The NIST number alone is unique across families. */
const BY_NUMBER: ReadonlyMap<string, ReqId> = new Map(TABLE.map((r) => [r.id.slice(r.id.indexOf('-') + 1), r.id]));

export function requirements(): readonly Requirement[] {
  return TABLE;
}

export function getRequirement(id: ReqId): Requirement | undefined {
  return BY_ID.get(id);
}

export function reqIdByNumber(num: string): ReqId | undefined {
  return BY_NUMBER.get(num);
}

/** Table order: family order, then requirement number. */
export function compareReqIds(a: ReqId, b: ReqId): number {
  return (ORDER.get(a) ?? Number.MAX_SAFE_INTEGER) - (ORDER.get(b) ?? Number.MAX_SAFE_INTEGER);
}

export function plainNameOf(id: ReqId): string {
  return BY_ID.get(id)?.plainName ?? id;
}
