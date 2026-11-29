// Seam (main session). The accent is used only for the score number, the primary button and
// the active tab (design.md section 1). Every other color is an Atlaskit token, so light and
// dark both work. Verdict colors always come with a word and an icon, never color alone.
import { token } from '@atlaskit/tokens';
import { BRAND } from '@brand';

/** The accent as a CSS value that follows Jira's light or dark theme. */
export const ACCENT = `var(--co-accent, ${BRAND.accent.light})`;

/** Sets --co-accent on the root for the active color mode. Call once at start, and on theme change. */
export function applyAccent(root: HTMLElement, mode: 'light' | 'dark'): void {
  root.style.setProperty('--co-accent', mode === 'dark' ? BRAND.accent.dark : BRAND.accent.light);
}

export function currentMode(root: HTMLElement): 'light' | 'dark' {
  return root.getAttribute('data-color-mode') === 'dark' ? 'dark' : 'light';
}

export const color = {
  text: token('color.text', '#172B4D'),
  subtle: token('color.text.subtle', '#44546F'),
  subtlest: token('color.text.subtlest', '#626F86'),
  success: token('color.text.success', '#216E4E'),
  danger: token('color.text.danger', '#AE2E24'),
  warning: token('color.text.warning', '#A54800'),
  border: token('color.border', '#091E4224'),
  surface: token('elevation.surface', '#FFFFFF'),
  surfaceRaised: token('elevation.surface.raised', '#FFFFFF'),
  sunken: token('elevation.surface.sunken', '#F7F8F9'),
  dangerBg: token('color.background.danger', '#FFECEB'),
  warningBg: token('color.background.warning', '#FFF7D6'),
  successBg: token('color.background.success', '#DCFFF1'),
} as const;

export const space = {
  s050: token('space.050', '4px'),
  s100: token('space.100', '8px'),
  s150: token('space.150', '12px'),
  s200: token('space.200', '16px'),
  s300: token('space.300', '24px'),
  s400: token('space.400', '32px'),
} as const;

export const radius = token('radius.small', '4px');
