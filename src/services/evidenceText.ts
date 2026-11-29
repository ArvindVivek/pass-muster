// The evidence text contract (docs/design.md sections 6 and 7): what the evidence job reads from a
// linked Confluence page or Jira work item, and the draft flag, which code decides, never AI.
// The real readers live in confluence.ts and jira.ts; evidenceFetchers() binds them to a caller.
import type { EvidenceKind } from '../contracts';
import { getPageText, type Caller } from './confluence';
import { getIssueText } from './jira';

export interface EvidenceText { title: string; status: string; labels: string[]; text: string }

export interface EvidenceTextFetchers {
  getPageText(id: string): Promise<EvidenceText>;
  getIssueText(key: string): Promise<EvidenceText>;
}

/**
 * The real readers (design 6): 'user' in the resolver, 'app' in the evidence job, which a person
 * started. Each read throws on failure, which the job records as a failed check.
 */
export function evidenceFetchers(as: Caller): EvidenceTextFetchers {
  return {
    getPageText: (id) => getPageText(id, as),
    getIssueText: (key) => getIssueText(key, as),
  };
}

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
