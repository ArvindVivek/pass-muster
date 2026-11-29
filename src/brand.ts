// The one place the product's name, slug and accent live. The names are under review
// (owner unlock U13): a rename changes this file and the docs, nothing else.
// The manifest (manifest.yml) cannot import TypeScript; test/brand.test.ts pins that its
// title and agent name equal BRAND.displayName, so a rename that misses it fails the gate.

export const BRAND = {
  /** Shown in Jira's Apps menu, the page title, the agent name and every sentence that names the app. */
  displayName: 'Pass Muster',
  /** Lowercase id: npm package, CSV file prefix, seed tag prefix. */
  slug: 'pass-muster',
  /** The standalone Agent Skill's `name` front matter. */
  skillName: 'pass-muster-800-171',
  /** The fictional sample company the seeder loads. */
  sampleCompany: 'Brightline Precision',
  /** Pass Muster indigo. Used only for the score number, the primary button and the active tab. */
  accent: { light: '#3B4CCA', dark: '#8C9EFF' },
} as const;

export type Brand = typeof BRAND;
