// avi:jira:updated:issue (docs/design.md, Events and jobs): when a fix work item changes in Jira,
// its plan item follows. Only items Pass Muster knows by jira_key are touched. The event can arrive
// minutes late, which is why Recheck exists; this handler never throws, so a bad event is logged
// and dropped instead of retried forever.
import { applyIssueStates } from '../services/plan';
import { getIssueState, isIssueKey, issueStateOf, type IssueState } from '../services/jira';
import { listPlanItems } from '../store/repo';

interface ChangeItem { field?: unknown; fieldId?: unknown }
export interface IssueUpdatedEvent {
  issue?: { key?: unknown; fields?: unknown };
  changelog?: { items?: ChangeItem[] } | null;
}

// The fields a plan item copies from Jira. A change to anything else (a comment, a label) needs
// no read at all.
const WATCHED = new Set(['status', 'assignee', 'duedate']);

function touchesPlan(changelog: IssueUpdatedEvent['changelog']): boolean {
  if (!changelog || !Array.isArray(changelog.items)) return true;
  return changelog.items.some((i) => {
    const id = typeof i.fieldId === 'string' ? i.fieldId : typeof i.field === 'string' ? i.field : '';
    return WATCHED.has(id.toLowerCase());
  });
}

export async function onIssueUpdated(event: IssueUpdatedEvent): Promise<void> {
  try {
    const key = typeof event?.issue?.key === 'string' ? event.issue.key.toUpperCase() : '';
    if (!isIssueKey(key)) return;
    if (!(await listPlanItems()).some((p) => p.jiraKey === key)) return;
    const hasChangelog = !!event.changelog && Array.isArray(event.changelog.items);
    if (hasChangelog && !touchesPlan(event.changelog)) return;

    // With a changelog, the payload's own fields are current. Without one, the event does not
    // say what changed, so read the work item as the app (no person is behind an event).
    let state: IssueState | null = hasChangelog ? issueStateOf({ key, fields: event.issue?.fields }) : null;
    if (!state) state = await getIssueState(key, 'app');
    if (!state) return;
    await applyIssueStates([state]);
  } catch (e) {
    console.error('[trigger] issue update failed', e);
  }
}
