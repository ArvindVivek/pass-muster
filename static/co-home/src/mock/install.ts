// Seam (main session). Mock mode: replaces the Forge bridge with the in-memory sample backend,
// and loads the Atlaskit theme from ?theme=dark or ?theme=light (default: the OS setting),
// since no Jira wraps the page to do it.
import { setGlobalTheme } from '@atlaskit/tokens/set-global-theme';
import { setTransport } from '../lib/api';
import { applyAccent } from '../theme';
import { mockTransport } from './backend';

export async function installMock(): Promise<void> {
  setTransport(mockTransport);
  const asked = new URLSearchParams(location.search).get('theme');
  const mode = asked === 'dark' || asked === 'light' ? asked : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  await setGlobalTheme({ colorMode: mode, light: 'light', dark: 'dark', spacing: 'spacing', typography: 'typography' });
  applyAccent(document.documentElement, mode);
}
