// Seam (main session). The one prop every tab takes, so a tab can send the user to another tab
// (for example the empty Board's "Open Setup" button).
export type TabKey = 'board' | 'plan' | 'math' | 'setup';
export interface TabProps { go: (tab: TabKey) => void }
