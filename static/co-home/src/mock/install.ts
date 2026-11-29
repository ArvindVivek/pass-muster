// Seam (main session). Mock mode: replaces the Forge bridge with in-memory sample data.
// F0 stub; the sample backend lands with the UI packages.
import { setTransport } from '../lib/api';

export function installMock(): void {
  setTransport(async (name) => ({ ok: false, error: { code: 'NOT_FOUND', message: `Mock has no ${name} yet.` } }));
}
