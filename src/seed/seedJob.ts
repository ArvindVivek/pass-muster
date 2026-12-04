// The seed and unseed job steps (docs/design.md sections 2 and 9). The main session registers them
// with defineJob in src/jobs/register.ts. Every step is idempotent: it can rerun after a crash, and
// loading twice creates nothing new. The kit ensure* functions are keyed by external key, and the
// co_ rows are matched by natural key (requirement, Jira key, requirement plus title) before they
// are written. Every kit call runs inside withSeedTag(SEED_TAG), so removeAll deletes only our objects.
import { evidenceInputHash } from '../ai/prompts/evidence';
import { addDays, todayUtc } from '../engine/dates';
import { getRequirement, requirements } from '../engine/table';
import type { ReqId } from '../engine/types';
import { BRAND } from '../brand';
import { ensureIssue, ensurePage, ensureProject, ensureSpace, KitHttpError, KitUserError, removeAll, withSeedTag } from '../kit';
import { spaceExists } from '../services/confluence';
import { projectExists } from '../services/jira';
import { confluenceKnown } from '../services/setup';
import type { JobStep } from '../kit';
import * as repo from '../store/repo';
import { getSeedState, getSettings, setSeedState, updateSettings } from '../store/settings';
import { EVIDENCE_PAGES, toStorageFormat } from './evidenceTexts';
import { SAMPLE_GAPS, SAMPLE_PEOPLE, SAMPLE_PROJECT, SAMPLE_SPACE, SAMPLE_SPECIAL, SEED_FIRST_STEP, SEED_TAG, UNSEED_TEXT, type SampleGap } from './sampleCompany';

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
  /** Set by the last step only, which empties issueKeys and evidenceRefs: the finished state kit.getJob shows holds counts only. */
  created?: { workItems: number; evidence: number };
}

export interface UnseedState {
  kitRemoved: number;
  rows: repo.SeedDeleteCounts | null;
  settingsCleared: boolean;
}

/** Shown on the failed job, on the Board and in Setup, until the sample loads. */
export const PROJECT_LEFT_OVER = `A Jira project with the key ${SAMPLE_PROJECT.key} is left from an earlier install of ${BRAND.displayName}. Delete it in Jira (Project settings, then Move to trash and empty the trash), then load the sample again.`;
export const SPACE_LEFT_OVER = `A Confluence space with the key ${SAMPLE_SPACE.key} is left from an earlier install of ${BRAND.displayName}. Delete it in Confluence (Space settings, then Delete space), then load the sample again.`;

/** The HTTP status of a failed kit seed call (KitHttpError, kit v0.2.8); null for any other error. */
export function seedErrorStatus(e: unknown): number | null {
  return e instanceof KitHttpError ? e.status : null;
}

function need<S>(state: S | undefined, step: string): S {
  if (!state) throw new Error(`seed: ${step} ran without the state of the earlier steps`);
  return state;
}

/** The work item's text: the requirement, what is missing, the next step, and who owns it at the sample company. */
function gapDescription(gap: SampleGap): string {
  const req = getRequirement(gap.reqId);
  const person = SAMPLE_PEOPLE[gap.owner];
  return [
    `Fix plan item for requirement ${gap.reqId}: ${req?.shortName ?? gap.reqId}.`,
    `${req?.statement ?? ''}`,
    `What is missing: ${gap.weakness}`,
    `Next step: ${gap.milestone}.`,
    `Owner at Brightline Precision: ${person.name}, ${person.role}. Jira shows the person who loaded the sample as the assignee, because the sample company's people have no Jira accounts.`,
    'This work item belongs to the Brightline Precision sample company, a fictional 80-person machine shop. It is sample data and can be removed from Setup.',
  ].join('\n');
}

export const seedJobSteps: JobStep<SeedPayload, SeedJobState>[] = [
  {
    name: SEED_FIRST_STEP,
    async run(ctx) {
      // Said first, so the Board never shows a blank line while the project is made (3 to 12 s).
      await ctx.progress(`${SEED_FIRST_STEP}…`);
      const settings = await getSettings();
      try {
        await withSeedTag(SEED_TAG, () => ensureProject(SAMPLE_PROJECT.key, SAMPLE_PROJECT.name, 'software', ctx.payload.ownerAccountId));
      } catch (e) {
        // The kit only knows objects it recorded, and an uninstall empties that record but leaves
        // the project in Jira. Creating it again then fails with 400 (seen live, Dec 4).
        if (seedErrorStatus(e) === 400 && (await projectExists(SAMPLE_PROJECT.key, 'app').catch(() => null)) === true) {
          throw new KitUserError(PROJECT_LEFT_OVER);
        }
        throw e;
      }
      await ctx.progress('Created the Jira project.');
      // Board loads never ask whether the site has Confluence, so a site that never opened Setup
      // still has null here. Ask now: a Jira-only site would otherwise try Confluence and fail.
      const hasConfluence = await confluenceKnown(settings.hasConfluence);
      return {
        seedDay: todayUtc(),
        // An unclear answer still tries Confluence; the evidence step falls back on a 403 or 404.
        useConfluence: hasConfluence !== false,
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
          description: gapDescription(gap),
          labels: ['fix-plan'],
          extra: {
            assignee: { accountId: ctx.payload.ownerAccountId },
            duedate: addDays(state.seedDay, gap.dueInDays),
          },
        }));
        // ensureIssue gives { id, key }; plan items and the Recheck search need the key.
        issueKeys[gap.reqId] = created.key;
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
      let useConfluence = state.useConfluence;
      if (useConfluence) {
        try {
          await withSeedTag(SEED_TAG, () => ensureSpace(SAMPLE_SPACE.key, SAMPLE_SPACE.name));
        } catch (e) {
          // No Confluence for this app on the site: a Jira-only install gets 403 (seen live, Dec 4).
          // Load the evidence as Jira work items instead, and remember the answer.
          const status = seedErrorStatus(e);
          // After a reinstall the kit has no record of the old space, so it creates it again and the key is taken.
          if (status === 400 && (await spaceExists(SAMPLE_SPACE.key, 'app').catch(() => null)) === true) {
            throw new KitUserError(SPACE_LEFT_OVER);
          }
          if (status !== 403 && status !== 404) throw e;
          console.warn('[seed] Confluence refused the sample space; loading the evidence as Jira work items', { status });
          await updateSettings({ hasConfluence: false });
          useConfluence = false;
        }
      }
      for (const page of EVIDENCE_PAGES) {
        evidenceRefs[page.id] = useConfluence
          ? await withSeedTag(SEED_TAG, () => ensurePage(`page:${page.id}`, SAMPLE_SPACE.key, page.title, toStorageFormat(page.text)))
          : (await withSeedTag(SEED_TAG, () => ensureIssue(`evidence:${page.id}`, {
            projectKey: SAMPLE_PROJECT.key,
            issueType: 'Task',
            summary: page.title,
            description: page.text,
            labels: ['evidence'],
          }))).key;
        await ctx.progress(`Created ${Object.keys(evidenceRefs).length} of ${EVIDENCE_PAGES.length} evidence ${useConfluence ? 'pages' : 'work items'}.`);
      }
      return { ...state, useConfluence, evidenceRefs };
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
          weakness: gap.weakness,
          milestone: gap.milestone,
          // The Jira assignee. The Plan shows the sample company's owner of the gap instead,
          // for as long as this placeholder is still the assignee (src/services/plan.ts).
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
      // Loading again keeps the first loader: the work items already exist and are assigned to that account.
      const before = await getSeedState();
      const loadedBy = before.state === 'loaded' && before.loadedBy ? before.loadedBy : ctx.payload.ownerAccountId;
      await setSeedState({ state: 'loaded', loadedAt: new Date().toISOString(), jobId: ctx.jobId, loadedBy });
      return {
        seedDay: state.seedDay, useConfluence: state.useConfluence, issueKeys: {}, evidenceRefs: {},
        created: { workItems: Object.keys(state.issueKeys).length, evidence: Object.keys(state.evidenceRefs).length },
      };
    },
  },
];

// Each step says what it does as it starts (UNSEED_TEXT), so Setup never shows a blank line.
export const unseedJobSteps: JobStep<Record<string, never>, UnseedState>[] = [
  {
    name: 'Removing the sample Jira and Confluence objects',
    async run(ctx) {
      await ctx.progress(UNSEED_TEXT[0]);
      const { removed } = await withSeedTag(SEED_TAG, () => removeAll(SEED_TAG));
      return { kitRemoved: removed, rows: null, settingsCleared: false };
    },
  },
  {
    name: 'Removing the sample rows',
    async run(ctx) {
      await ctx.progress(UNSEED_TEXT[1]);
      const state = need(ctx.state, 'row removal');
      return { ...state, rows: await repo.deleteBySeedTag(SEED_TAG) };
    },
  },
  {
    name: 'Clearing the settings',
    async run(ctx) {
      await ctx.progress(UNSEED_TEXT[2]);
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
