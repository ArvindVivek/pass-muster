// Setup's Confluence answer (docs/design.md section 6): a yes is kept, a no is asked again.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const probeConfluence = vi.hoisted(() => vi.fn());
const updateSettings = vi.hoisted(() => vi.fn());
vi.mock('../../src/services/confluence', () => ({ probeConfluence }));
vi.mock('../../src/store/settings', () => ({ updateSettings, getSettings: vi.fn(), getSeedState: vi.fn() }));

import { confluenceKnown } from '../../src/services/setup';

beforeEach(() => {
  probeConfluence.mockReset();
  updateSettings.mockReset();
});

describe('whether the site has Confluence', () => {
  it('[design 6] a stored yes is kept without asking again', async () => {
    expect(await confluenceKnown(true)).toBe(true);
    expect(probeConfluence).not.toHaveBeenCalled();
  });

  it('[design 6] a stored no is asked again, so Confluence added later is found and stored', async () => {
    probeConfluence.mockResolvedValue(true);
    expect(await confluenceKnown(false)).toBe(true);
    expect(updateSettings).toHaveBeenCalledWith({ hasConfluence: true });
  });

  it('[design 6] an unclear answer is not stored', async () => {
    probeConfluence.mockResolvedValue(null);
    expect(await confluenceKnown(null)).toBeNull();
    expect(updateSettings).not.toHaveBeenCalled();
  });
});
