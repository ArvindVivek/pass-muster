import { describe, expect, it } from 'vitest';
import type { Family, Status } from '@engine';
import { firstOpen, startFilter } from './RequirementList';

const rows = (...statuses: Status[]) => statuses.map((status) => ({ status }));
const family = (name: string, ...statuses: Status[]) => ({ family: name as Family, rows: rows(...statuses) });

describe('[ours] what the requirement list opens on', () => {
  it('[ours] a board with some gaps opens on the gaps', () => {
    expect(startFilter(rows('met', 'not_met', 'met', 'na'))).toBe('gaps');
    expect(startFilter(rows('met', 'not_assessed'))).toBe('gaps');
  });

  it('[ours] a board with no gaps opens on everything', () => {
    expect(startFilter(rows('met', 'na', 'met_enduring_exception', 'met_temporary_deficiency'))).toBe('all');
    expect(startFilter([])).toBe('all');
  });

  it('[ours] a board where every row is a gap opens on everything, since the gaps are the whole list', () => {
    expect(startFilter(rows('not_assessed', 'not_assessed', 'not_met'))).toBe('all');
  });
});

describe('[ours] which families start open in the All view', () => {
  it('[ours] a family with a gap starts open, and a family with none starts closed', () => {
    expect(firstOpen([family('AC', 'met', 'not_met'), family('AT', 'met', 'met'), family('AU', 'not_assessed')])).toEqual({ AC: true, AT: false, AU: true });
  });

  it('[ours] when every family has gaps, only the first one starts open', () => {
    expect(firstOpen([family('AC', 'not_assessed'), family('AT', 'not_assessed'), family('AU', 'not_met')])).toEqual({ AC: true, AT: false, AU: false });
  });

  it('[ours] a single family with gaps starts open', () => {
    expect(firstOpen([family('AC', 'not_met', 'met')])).toEqual({ AC: true });
  });
});
