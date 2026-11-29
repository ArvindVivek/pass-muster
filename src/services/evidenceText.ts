// The evidence text contract (docs/design.md sections 6 and 7): what the evidence job reads from a
// linked Confluence page or Jira work item, and the draft flag, which code decides, never AI.
// A2 implements the real fetchers (asUser reads); the main session wires them in when A2 lands.
import type { EvidenceKind } from '../contracts';

export interface EvidenceText { title: string; status: string; labels: string[]; text: string }

export interface EvidenceTextFetchers {
  getPageText(id: string): Promise<EvidenceText>;
  getIssueText(key: string): Promise<EvidenceText>;
}

const notYet = (): Promise<EvidenceText> =>
  Promise.reject(new Error('The Jira and Confluence evidence readers are not built yet.'));

/** Stand-in until A2's readers land: every read fails, so each pair is marked failed, never the job. */
export const NOT_YET_FETCHERS: EvidenceTextFetchers = {
  getPageText: notYet,
  getIssueText: notYet,
};

// Confluence page statuses that mean the page is published. Anything else (draft, archived,
// historical, trashed) is not live policy, so it cannot back a Met requirement.
const PUBLISHED_STATUSES = new Set(['current', 'published']);

/**
 * The draft flag (design 6, "Draft flag"). Confluence: the page status is not published, or the
 * title starts with the word DRAFT, or it has the label draft. Jira: only the title and label
 * rules, because a work item status ("In Progress", "Done") says nothing about being a draft.
 * An empty status means the reader could not tell, so it never flags on its own.
 */
export function isDraft(t: EvidenceText, kind: Exclude<EvidenceKind, 'url'> = 'confluence_page'): boolean {
  const status = t.status.trim().toLowerCase();
  if (kind === 'confluence_page' && status !== '' && !PUBLISHED_STATUSES.has(status)) return true;
  if (/^\s*draft\b/i.test(t.title)) return true;
  return t.labels.some((l) => l.trim().toLowerCase() === 'draft');
}
