// Jira reads (docs/design.md sections 2 and 6): evidence work items as text, the state of fix
// work items for Recheck and the issue trigger, the project list for Setup, and display names
// for the fix plan. asUser() in the resolver, asApp() only in the trigger and in jobs.
import { asApp, asUser, route } from '@forge/api';
import { collapseWhitespace, cutToBytes, type Caller } from './confluence';
import type { EvidenceText } from './evidenceText';

function requester(as: Caller) {
  return as === 'user' ? asUser() : asApp();
}

const JSON_HEADERS = { Accept: 'application/json' };

// A Jira work item key: project key, dash, number. Checked before a key reaches a URL or JQL.
const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,31}-\d{1,12}$/;

export function isIssueKey(s: string): boolean {
  return ISSUE_KEY.test(s);
}

/** Pulls a work item key out of what a person pasted: the key itself or a /browse/ URL. */
export function issueKeyFrom(ref: string): string | null {
  const s = ref.trim();
  if (isIssueKey(s.toUpperCase())) return s.toUpperCase();
  const m = /\/browse\/([A-Za-z][A-Za-z0-9_]{0,31}-\d{1,12})(?:[/?#]|$)/.exec(s);
  return m ? m[1]!.toUpperCase() : null;
}

interface AdfNode { type?: unknown; text?: unknown; attrs?: { text?: unknown; url?: unknown }; content?: unknown }

// ADF nodes that end a block of text, so the next block starts a new word.
const ADF_BLOCKS = new Set([
  'paragraph', 'heading', 'listItem', 'bulletList', 'orderedList', 'tableCell', 'tableHeader', 'tableRow',
  'codeBlock', 'blockquote', 'panel', 'rule', 'expand', 'nestedExpand', 'taskItem', 'decisionItem', 'mediaSingle',
]);

/**
 * An Atlassian Document Format description as plain text. Text nodes keep their text, mentions
 * their visible name, links their URL as text; emoji and media carry no evidence and are dropped.
 * A plain string (an older API shape) passes through.
 */
export function adfToText(doc: unknown): string {
  if (typeof doc === 'string') return collapseWhitespace(doc);
  const out: string[] = [];
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return;
    const n = node as AdfNode;
    if (n.type === 'text' && typeof n.text === 'string') out.push(n.text);
    else if (n.type === 'hardBreak') out.push(' ');
    else if (n.type === 'mention' && typeof n.attrs?.text === 'string') out.push(n.attrs.text);
    else if ((n.type === 'inlineCard' || n.type === 'blockCard') && typeof n.attrs?.url === 'string') out.push(n.attrs.url);
    if (Array.isArray(n.content)) for (const c of n.content) walk(c);
    if (typeof n.type === 'string' && ADF_BLOCKS.has(n.type)) out.push(' ');
  };
  walk(doc);
  return collapseWhitespace(out.join(''));
}

interface IssueFields {
  summary?: unknown; description?: unknown; labels?: unknown; duedate?: unknown;
  status?: { name?: unknown; statusCategory?: { key?: unknown } };
  assignee?: { accountId?: unknown } | null;
}
interface IssueBody { key?: unknown; fields?: IssueFields }

/** One work item as evidence text. Throws on any non-200, so the evidence job marks it failed. */
export async function getIssueText(key: string, as: Caller): Promise<EvidenceText> {
  if (!isIssueKey(key)) throw new Error('jira: not a work item key');
  const r = await requester(as).requestJira(
    route`/rest/api/3/issue/${key}?fields=summary,description,labels,status`, { headers: JSON_HEADERS },
  );
  if (r.status !== 200) throw new Error(`jira: work item read failed (status ${r.status})`);
  const f = ((await r.json()) as IssueBody).fields ?? {};
  return {
    title: typeof f.summary === 'string' ? f.summary : '',
    status: typeof f.status?.name === 'string' ? f.status.name : '',
    labels: Array.isArray(f.labels) ? f.labels.filter((l): l is string => typeof l === 'string') : [],
    text: cutToBytes(adfToText(f.description ?? '')),
  };
}

/** What Recheck and the trigger read from a fix work item (design 6). */
export interface IssueState { key: string; done: boolean; ownerAccountId: string | null; dueDate: string | null }

/** The issue state from a payload or a response, or null when it has no status category. */
export function issueStateOf(body: unknown): IssueState | null {
  const b = body as IssueBody | null;
  if (!b || typeof b.key !== 'string') return null;
  const f = b.fields ?? {};
  const cat = f.status?.statusCategory?.key;
  if (typeof cat !== 'string') return null;
  const owner = f.assignee && typeof f.assignee.accountId === 'string' ? f.assignee.accountId : null;
  const due = typeof f.duedate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(f.duedate) ? f.duedate.slice(0, 10) : null;
  // "Done" means the status category is done (design 6), whatever the workflow calls the status.
  return { key: b.key, done: cat === 'done', ownerAccountId: owner, dueDate: due };
}

const STATE_FIELDS = ['status', 'assignee', 'duedate'];

/** One work item's state, for the trigger when the event payload does not carry it. */
export async function getIssueState(key: string, as: Caller): Promise<IssueState | null> {
  if (!isIssueKey(key)) return null;
  const r = await requester(as).requestJira(route`/rest/api/3/issue/${key}?fields=status,assignee,duedate`, { headers: JSON_HEADERS });
  if (r.status === 404) return null;
  if (r.status !== 200) throw new Error(`jira: work item state read failed (status ${r.status})`);
  return issueStateOf(await r.json());
}

// Why 100: the most /search/jql returns per page; 200 keys (the Recheck cap) take two pages.
const SEARCH_PAGE_SIZE = 100;

/**
 * The state of many work items with one JQL search `key in (...)`, paged with nextPageToken.
 * Keys that are not valid keys never reach the JQL. A key Jira cannot find is simply missing.
 */
export async function searchIssueStates(keys: readonly string[], as: Caller): Promise<IssueState[]> {
  const valid = [...new Set(keys.filter(isIssueKey))];
  if (valid.length === 0) return [];
  const jql = `key in (${valid.join(', ')})`;
  const out: IssueState[] = [];
  let nextPageToken: string | undefined;
  // Bounded: at most one page per 100 keys plus one, whatever the server says.
  for (let page = 0; page <= Math.ceil(valid.length / SEARCH_PAGE_SIZE); page++) {
    const r = await requester(as).requestJira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      headers: { ...JSON_HEADERS, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jql, fields: STATE_FIELDS, maxResults: SEARCH_PAGE_SIZE, ...(nextPageToken ? { nextPageToken } : {}) }),
    });
    if (r.status !== 200) throw new Error(`jira: search failed (status ${r.status})`);
    const body = (await r.json()) as { issues?: unknown[]; nextPageToken?: unknown };
    for (const issue of body.issues ?? []) {
      const s = issueStateOf(issue);
      if (s) out.push(s);
    }
    if (typeof body.nextPageToken !== 'string' || body.nextPageToken === '') break;
    nextPageToken = body.nextPageToken;
  }
  return out;
}

// Why 100: one page of projects covers the small companies Pass Muster is for; Setup lists them by name.
const PROJECT_PAGE_SIZE = 100;

/** The projects the caller can see, for the Setup picker. */
export async function listProjects(as: Caller): Promise<{ key: string; name: string }[]> {
  const r = await requester(as).requestJira(
    route`/rest/api/3/project/search?maxResults=${PROJECT_PAGE_SIZE}&orderBy=name`, { headers: JSON_HEADERS },
  );
  if (r.status !== 200) throw new Error(`jira: project list failed (status ${r.status})`);
  const body = (await r.json()) as { values?: { key?: unknown; name?: unknown }[] };
  return (body.values ?? [])
    .filter((p): p is { key: string; name: string } => typeof p.key === 'string' && typeof p.name === 'string')
    .map((p) => ({ key: p.key, name: p.name }));
}

/** Whether a project with this key exists. Any answer but 200 or 404 is unknown (null). */
export async function projectExists(key: string, as: Caller): Promise<boolean | null> {
  const r = await requester(as).requestJira(route`/rest/api/3/project/${key}`, { headers: JSON_HEADERS });
  if (r.status === 200) return true;
  if (r.status === 404) return false;
  return null;
}

// Why 90: under the bulk user endpoint's limit of 100 ids per call (and well over a fix plan's owners).
const USER_BULK_MAX = 90;

/** Display names by account id. An account Jira does not return is missing from the map. */
export async function displayNames(accountIds: readonly string[], as: Caller): Promise<Map<string, string>> {
  const ids = [...new Set(accountIds.filter((a) => a !== ''))].slice(0, USER_BULK_MAX);
  const names = new Map<string, string>();
  if (ids.length === 0) return names;
  const params = new URLSearchParams();
  for (const id of ids) params.append('accountId', id);
  params.set('maxResults', String(USER_BULK_MAX));
  const r = await requester(as).requestJira(route`/rest/api/3/user/bulk?${params}`, { headers: JSON_HEADERS });
  if (r.status !== 200) throw new Error(`jira: user names failed (status ${r.status})`);
  const body = (await r.json()) as { values?: { accountId?: unknown; displayName?: unknown }[] };
  for (const u of body.values ?? []) {
    if (typeof u.accountId === 'string' && typeof u.displayName === 'string') names.set(u.accountId, u.displayName);
  }
  return names;
}

/**
 * The caller's permissions (design 5). With a project key they are checked on that project;
 * without one only the global ADMINISTER answer is meaningful.
 */
export async function myPermissions(projectKey: string | null): Promise<Record<'BROWSE_PROJECTS' | 'EDIT_ISSUES' | 'ADMINISTER', boolean>> {
  const params = new URLSearchParams();
  if (projectKey) params.set('projectKey', projectKey);
  params.set('permissions', 'BROWSE_PROJECTS,EDIT_ISSUES,ADMINISTER');
  const r = await asUser().requestJira(route`/rest/api/3/mypermissions?${params}`, { headers: JSON_HEADERS });
  if (r.status !== 200) throw new Error(`jira: mypermissions failed (status ${r.status})`);
  const body = (await r.json()) as { permissions?: Record<string, { havePermission?: unknown }> };
  const has = (k: string): boolean => body.permissions?.[k]?.havePermission === true;
  return { BROWSE_PROJECTS: has('BROWSE_PROJECTS'), EDIT_ISSUES: has('EDIT_ISSUES'), ADMINISTER: has('ADMINISTER') };
}
