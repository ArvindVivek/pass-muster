// The seed and unseed job steps (docs/design.md sections 2 and 9). The main session registers them
// with defineJob in src/jobs/register.ts. Every step is idempotent: it can rerun after a crash, and
// loading twice creates nothing new. The kit ensure* functions are keyed by external key, and the
// co_ rows are matched by natural key (requirement, Jira key, requirement plus title) before they
// are written. Every kit call runs inside withSeedTag(SEED_TAG), so removeAll deletes only our objects.
import { asApp, route } from '@forge/api';
import { evidenceInputHash } from '../ai/prompts/evidence';
import { addDays, todayUtc } from '../engine/dates';
import { getRequirement, requirements } from '../engine/table';
import type { ReqId } from '../engine/types';
import { ensureIssue, ensurePage, ensureProject, ensureSpace, removeAll, withSeedTag } from '../kit';
import type { JobStep } from '../kit';
import * as repo from '../store/repo';
import { getSettings, setSeedState, updateSettings } from '../store/settings';
import { EVIDENCE_PAGES, toStorageFormat } from './evidenceTexts';
import { SAMPLE_GAPS, SAMPLE_PROJECT, SAMPLE_SPACE, SAMPLE_SPECIAL, SEED_TAG } from './sampleCompany';

export interface SeedPayload {
  /** The person who pressed Load. The only account we know, so it is the owner placeholder. */
  ownerAccountId: string;
}

/** What the seed job carries from step to step. */
export interface SeedJobState {
  /** UTC date the sample was loaded. Every due date is relative to it. */
  seedDay: string;
  /** Pages in Confluence when true; Jira work items labeled 'evidence' when false. */
  useConfluence: boolean;
  /** Real Jira key of each gap's work item, by requirement. Never assume 'SECFIX-1'. */
  issueKeys: Record<ReqId, string>;
  /** Confluence page id or Jira key of each evidence page, by page slug. */
  evidenceRefs: Record<string, string>;
}

export interface UnseedState {
  kitRemoved: number;
  rows: repo.SeedDeleteCounts | null;
  settingsCleared: boolean;
}

const JIRA_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;

/**
 * The kit's ensureIssue returns the Jira issue id (for example '10042'). Plan items and the
 * Recheck search need the real key, so turn an id into its key. A value that already is a key
 * (the common case in tests) is returned as is.
 */
async function resolveIssueKey(idOrKey: string): Promise<string> {
  if (JIRA_KEY.test(idOrKey)) return idOrKey;
  const r = await asApp().requestJira(route`/rest/api/3/issue/${idOrKey}?fields=summary`, { headers: { Accept: 'application/json' } });
  if (r.status !== 200) throw new Error(`seed: could not read issue ${idOrKey} (status ${r.status})`);
  const body = (await r.json()) as { key?: unknown };
  if (typeof body.key !== 'string') throw new Error(`seed: issue ${idOrKey} has no key`);
  return body.key;
}

function need<S>(state: S | undefined, step: string): S {
  if (!state) throw new Error(`seed: ${step} ran without the state of the earlier steps`);
  return state;
}

function gapDescription(reqId: ReqId): string {
  const req = getRequirement(reqId);
  return [
    `Fix plan item for requirement ${reqId}: ${req?.shortName ?? reqId}.`,
    `${req?.statement ?? ''}`,
    'This work item belongs to the Brightline Precision sample company, a fictional 80-person machine shop. It is sample data and can be removed from Setup.',
  ].join('\n');
}

export const seedJobSteps: JobStep<SeedPayload, SeedJobState>[] = [
  {
    name: 'Creating the Jira project',
    async run(ctx) {
      const settings = await getSettings();
      await withSeedTag(SEED_TAG, () => ensureProject(SAMPLE_PROJECT.key, SAMPLE_PROJECT.name, 'software'));
      await ctx.progress('Created the Jira project.');
      return {
        seedDay: todayUtc(),
        // null means Setup has not probed the site yet. Try Confluence; only a known "no" avoids it.
        useConfluence: settings.hasConfluence !== false,
        issueKeys: {},
        evidenceRefs: {},
      };
    },
  },
  {
    name: 'Creating the fix plan work items',
    async run(ctx) {
      const state = need(ctx.state, 'work items');
      const issueKeys: Record<ReqId, string> = { ...state.issueKeys };
      for (const gap of SAMPLE_GAPS) {
        const req = getRequirement(gap.reqId);
        const created = await withSeedTag(SEED_TAG, () => ensureIssue(`gap:${gap.reqId}`, {
          projectKey: SAMPLE_PROJECT.key,
          issueType: 'Task',
          summary: `${req?.plainName ?? gap.reqId} (${gap.reqId})`,
          description: gapDescription(gap.reqId),
          labels: ['fix-plan'],
          extra: {
            assignee: { accountId: ctx.payload.ownerAccountId },
            duedate: addDays(state.seedDay, gap.dueInDays),
          },
        }));
        issueKeys[gap.reqId] = await resolveIssueKey(created);
        await ctx.progress(`Created ${Object.keys(issueKeys).length} of ${SAMPLE_GAPS.length} work items.`);
      }
      return { ...state, issueKeys };
    },
  },
  {
    name: 'Creating the evidence',
    async run(ctx) {
      const state = need(ctx.state, 'evidence');
      const evidenceRefs: Record<string, string> = { ...state.evidenceRefs };
      if (state.useConfluence) {
        await withSeedTag(SEED_TAG, () => ensureSpace(SAMPLE_SPACE.key, SAMPLE_SPACE.name));
      }
      for (const page of EVIDENCE_PAGES) {
        evidenceRefs[page.id] = state.useConfluence
          ? await withSeedTag(SEED_TAG, () => ensurePage(`page:${page.id}`, SAMPLE_SPACE.key, page.title, toStorageFormat(page.text)))
          : await resolveIssueKey(await withSeedTag(SEED_TAG, () => ensureIssue(`evidence:${page.id}`, {
            projectKey: SAMPLE_PROJECT.key,
            issueType: 'Task',
            summary: page.title,
            description: page.text,
            labels: ['evidence'],
          })));
        await ctx.progress(`Created ${Object.keys(evidenceRefs).length} of ${EVIDENCE_PAGES.length} evidence ${state.useConfluence ? 'pages' : 'work items'}.`);
      }
      return { ...state, evidenceRefs };
    },
  },
  {
    name: 'Writing statuses, plan items and links',
    async run(ctx) {
      const state = need(ctx.state, 'statuses');
      const owner = ctx.payload.ownerAccountId;
      const now = new Date().toISOString();

      // Statuses and plan items are written only when absent, so loading again never undoes
      // what a person has confirmed or changed since.
      const haveStatus = new Set((await repo.listStatuses()).map((s) => s.reqId));
      const special = new Map(SAMPLE_SPECIAL.map((s) => [s.reqId, s]));
      const gaps = new Map(SAMPLE_GAPS.map((g) => [g.reqId, g]));
      for (const r of requirements()) {
        if (haveStatus.has(r.id)) continue;
        const gap = gaps.get(r.id);
        const sp = special.get(r.id);
        if (gap) {
          await repo.upsertStatus({ reqId: r.id, status: 'not_met', partial: gap.partial, seedTag: SEED_TAG });
        } else if (sp) {
          await repo.upsertStatus({ reqId: r.id, status: sp.status, note: sp.note, confirmedBy: owner, confirmedAt: now, seedTag: SEED_TAG });
        } else {
          await repo.upsertStatus({ reqId: r.id, status: 'met', confirmedBy: owner, confirmedAt: now, seedTag: SEED_TAG });
        }
      }
      await ctx.progress('Wrote the 110 statuses.');

      const haveKeys = new Set((await repo.listPlanItems()).map((p) => p.jiraKey));
      for (const gap of SAMPLE_GAPS) {
        const jiraKey = state.issueKeys[gap.reqId];
        if (!jiraKey || haveKeys.has(jiraKey)) continue;
        await repo.upsertPlanItem({
          reqId: gap.reqId,
          jiraKey,
          weakness: `Not in place yet: ${getRequirement(gap.reqId)?.plainName ?? gap.reqId}`,
          ownerAccountId: owner,
          dueDate: addDays(state.seedDay, gap.dueInDays),
          state: 'open',
          seedTag: SEED_TAG,
        });
      }
      await ctx.progress('Wrote the 12 fix plan items.');

      const kind = state.useConfluence ? 'confluence_page' : 'jira_issue';
      const existing = await repo.listEvidence();
      for (const page of EVIDENCE_PAGES) {
        const ref = state.evidenceRefs[page.id];
        if (!ref) throw new Error(`seed: no reference for evidence page ${page.id}`);
        for (const reqId of page.reqIds) {
          const found = existing.find((e) => e.seedTag === SEED_TAG && e.reqId === reqId && e.title === page.title);
          let link = found;
          if (found && found.ref !== ref) {
            await repo.removeEvidence(found.id);
            link = undefined;
          }
          link ??= await repo.addEvidence({ reqId, kind, ref, title: page.title, addedBy: owner, seedTag: SEED_TAG });
          if (page.draft) {
            // The board shows the draft before any AI run: code already decided this pair.
            await repo.upsertCheck({
              reqId, evidenceId: link.id, verdict: null, quote: null, reason: 'The title starts with DRAFT.',
              flagDraft: true, failed: false, inputHash: evidenceInputHash(reqId, page.text),
            });
          }
        }
      }
      await ctx.progress('Linked the evidence.');
      return state;
    },
  },
  {
    name: 'Saving settings',
    async run(ctx) {
      const state = need(ctx.state, 'settings');
      await updateSettings({
        projectKey: SAMPLE_PROJECT.key,
        ...(state.useConfluence ? { confluenceSpaceKey: SAMPLE_SPACE.key } : {}),
      });
      await setSeedState({ state: 'loaded', loadedAt: new Date().toISOString(), jobId: ctx.jobId });
      return state;
    },
  },
];

export const unseedJobSteps: JobStep<Record<string, never>, UnseedState>[] = [
  {
    name: 'Removing the sample Jira and Confluence objects',
    async run() {
      const { removed } = await withSeedTag(SEED_TAG, () => removeAll(SEED_TAG));
      return { kitRemoved: removed, rows: null, settingsCleared: false };
    },
  },
  {
    name: 'Removing the sample rows',
    async run(ctx) {
      const state = need(ctx.state, 'row removal');
      return { ...state, rows: await repo.deleteBySeedTag(SEED_TAG) };
    },
  },
  {
    name: 'Clearing the settings',
    async run(ctx) {
      const state = need(ctx.state, 'settings reset');
      const settings = await getSettings();
      const patch: { projectKey?: null; confluenceSpaceKey?: null } = {};
      if (settings.projectKey === SAMPLE_PROJECT.key) patch.projectKey = null;
      if (settings.confluenceSpaceKey === SAMPLE_SPACE.key) patch.confluenceSpaceKey = null;
      if (Object.keys(patch).length > 0) await updateSettings(patch);
      await setSeedState({ state: 'none', loadedAt: null, jobId: null });
      return { ...state, settingsCleared: Object.keys(patch).length > 0 };
    },
  },
];
