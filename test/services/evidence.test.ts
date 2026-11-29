// Weak evidence (docs/design.md section 4) and the draft flag (section 6, "Draft flag").
import { describe, expect, it } from 'vitest';
import { getRequirement, requirements } from '../../src/engine/table';
import type { Requirement, Status } from '../../src/engine/types';
import {
  weakEvidence,
  WHY_DRAFT,
  WHY_NO_EVIDENCE,
  WHY_OFF_TOPIC,
  WHY_PARTLY,
} from '../../src/services/evidence';
import { isDraft, NOT_YET_FETCHERS } from '../../src/services/evidenceText';
import type { EvidenceCheckRow, EvidenceLinkRow, Verdict } from '../../src/store/repo';

const req = (id: string): Requirement => getRequirement(id) as Requirement;

function link(reqId: string, id = `ev-${reqId}`, state: EvidenceLinkRow['state'] = 'confirmed'): EvidenceLinkRow {
  return { id, reqId, kind: 'confluence_page', ref: `page-${id}`, title: id, state, addedBy: 'acc', addedAt: '2026-11-01T00:00:00.000Z', seedTag: null };
}

function check(reqId: string, over: Partial<EvidenceCheckRow> = {}): EvidenceCheckRow {
  return {
    id: `ck-${reqId}-${over.evidenceId ?? ''}`, reqId, evidenceId: `ev-${reqId}`, verdict: 'on_topic' as Verdict,
    quote: 'q', reason: 'r', flagDraft: false, failed: false, checkedAt: '2026-11-02T00:00:00.000Z', inputHash: 'h', ...over,
  };
}

/** The sample shape: every requirement Met and backed on topic, except the three weak ones. */
function sample() {
  const rows = requirements().map((r) => ({ req: r, status: 'met' as Status }));
  const links: EvidenceLinkRow[] = [];
  const checks: EvidenceCheckRow[] = [];
  for (const r of requirements()) {
    if (r.id === 'MP.L2-3.8.9') continue;   // Met, no link
    links.push(link(r.id));
    if (r.id === 'AT.L2-3.2.1') checks.push(check(r.id, { verdict: null, quote: null, reason: null, flagDraft: true }));
    else if (r.id === 'RA.L2-3.11.1') checks.push(check(r.id, { verdict: 'off_topic', quote: '' }));
    else checks.push(check(r.id));
  }
  return { rows, links, checks };
}

describe('weakEvidence', () => {
  it('[design 4] the sample reads 9 points with AI on (5 + 3 + 1)', () => {
    const { rows, links, checks } = sample();
    const w = weakEvidence(rows, links, checks);
    expect(w.points).toBe(9);
    expect(w.items).toEqual([
      { reqId: 'AT.L2-3.2.1', points: 5, why: WHY_DRAFT },
      { reqId: 'RA.L2-3.11.1', points: 3, why: WHY_OFF_TOPIC },
      { reqId: 'MP.L2-3.8.9', points: 1, why: WHY_NO_EVIDENCE },
    ]);
    expect(weakEvidence(rows, links, checks, { aiOn: true }).points).toBe(9);
  });

  it('[design 4] the sample reads 6 points with AI off: the off topic rule needs AI', () => {
    const { rows, links, checks } = sample();
    const w = weakEvidence(rows, links, checks, { aiOn: false });
    expect(w.points).toBe(6);
    expect(w.items.map((i) => i.reqId)).toEqual(['AT.L2-3.2.1', 'MP.L2-3.8.9']);
  });

  it('[design 4] only the Met family counts; na and not met are never weak', () => {
    const statuses: Status[] = ['met', 'met_enduring_exception', 'met_temporary_deficiency', 'na', 'not_met', 'not_assessed'];
    const ids = ['AC.L2-3.1.1', 'AC.L2-3.1.2', 'AC.L2-3.1.3', 'AC.L2-3.1.4', 'AC.L2-3.1.5', 'AC.L2-3.1.6'];
    const rows = ids.map((id, i) => ({ req: req(id), status: statuses[i] as Status }));
    expect(weakEvidence(rows, [], []).items.map((i) => i.reqId)).toEqual(['AC.L2-3.1.1', 'AC.L2-3.1.2', 'AC.L2-3.1.3']);
  });

  it('[design 4] a proposed link is not evidence yet', () => {
    const rows = [{ req: req('AC.L2-3.1.1'), status: 'met' as Status }];
    const w = weakEvidence(rows, [link('AC.L2-3.1.1', 'ev-AC.L2-3.1.1', 'proposed')], [check('AC.L2-3.1.1')]);
    expect(w.items).toEqual([{ reqId: 'AC.L2-3.1.1', points: req('AC.L2-3.1.1').points, why: WHY_NO_EVIDENCE }]);
  });

  it('[design 7] a failed check never counts as weak', () => {
    const rows = [{ req: req('AC.L2-3.1.1'), status: 'met' as Status }];
    const failed = check('AC.L2-3.1.1', { verdict: null, failed: true, flagDraft: true });
    expect(weakEvidence(rows, [link('AC.L2-3.1.1')], [failed])).toEqual({ points: 0, items: [] });
  });

  it('[design 4] partly reads "covers only part of it"; the best verdict across links wins', () => {
    const id = 'AC.L2-3.1.1';
    const rows = [{ req: req(id), status: 'met' as Status }];
    const links = [link(id, 'a'), link(id, 'b')];
    const partly = check(id, { id: 'c1', evidenceId: 'a', verdict: 'partly' });
    const off = check(id, { id: 'c2', evidenceId: 'b', verdict: 'off_topic' });
    expect(weakEvidence(rows, links, [partly, off]).items[0]?.why).toBe(WHY_PARTLY);
    const on = check(id, { id: 'c2', evidenceId: 'b', verdict: 'on_topic' });
    expect(weakEvidence(rows, links, [partly, on]).items).toEqual([]);
  });

  it('[design 4] the newest check decides the draft flag', () => {
    const id = 'AC.L2-3.1.1';
    const rows = [{ req: req(id), status: 'met' as Status }];
    const links = [link(id, 'a'), link(id, 'b')];
    const oldDraft = check(id, { id: 'c1', evidenceId: 'a', verdict: null, flagDraft: true, checkedAt: '2026-11-01T00:00:00.000Z' });
    const newOn = check(id, { id: 'c2', evidenceId: 'b', checkedAt: '2026-11-03T00:00:00.000Z' });
    expect(weakEvidence(rows, links, [oldDraft, newOn]).items).toEqual([]);
    const newDraft = { ...oldDraft, checkedAt: '2026-11-04T00:00:00.000Z' };
    expect(weakEvidence(rows, links, [newDraft, newOn]).items[0]?.why).toBe(WHY_DRAFT);
  });

  it('[design 4] the two partial-credit requirements put 5 points at risk', () => {
    const rows = ['IA.L2-3.5.3', 'SC.L2-3.13.11'].map((id) => ({ req: req(id), status: 'met' as Status }));
    const w = weakEvidence(rows, [], []);
    expect(w.items.map((i) => i.points)).toEqual([5, 5]);
    expect(w.points).toBe(10);
  });

  it('[ours] items sort by points, then requirement id', () => {
    const rows = ['MP.L2-3.8.9', 'AC.L2-3.1.1', 'AC.L2-3.1.2'].map((id) => ({ req: req(id), status: 'met' as Status }));
    const ids = weakEvidence(rows, [], []).items.map((i) => i.reqId);
    expect(ids).toEqual(['AC.L2-3.1.1', 'AC.L2-3.1.2', 'MP.L2-3.8.9']);
  });
});

describe('isDraft', () => {
  const t = (over: Partial<Parameters<typeof isDraft>[0]> = {}) => ({ title: 'Access control policy', status: 'current', labels: [], text: 'x', ...over });

  it('[design 6] a published Confluence page with a plain title is not a draft', () => {
    expect(isDraft(t())).toBe(false);
    expect(isDraft(t({ status: 'published' }))).toBe(false);
  });

  it('[design 6] a title starting with the word DRAFT, any case, is a draft', () => {
    expect(isDraft(t({ title: 'DRAFT Security training policy' }))).toBe(true);
    expect(isDraft(t({ title: 'draft: training' }))).toBe(true);
    expect(isDraft(t({ title: 'Drafting standards' }))).toBe(false);
    expect(isDraft(t({ title: 'Training (DRAFT)' }))).toBe(false);
  });

  it('[design 6] a draft label or an unpublished Confluence status is a draft', () => {
    expect(isDraft(t({ labels: ['policy', 'Draft'] }))).toBe(true);
    expect(isDraft(t({ status: 'draft' }))).toBe(true);
    expect(isDraft(t({ status: 'archived' }))).toBe(true);
  });

  it('[design 6] a Jira work item status never makes it a draft; title and label still do', () => {
    expect(isDraft(t({ status: 'In Progress' }), 'jira_issue')).toBe(false);
    expect(isDraft(t({ status: 'Done', title: 'DRAFT Security training policy' }), 'jira_issue')).toBe(true);
    expect(isDraft(t({ status: 'Done', labels: ['draft'] }), 'jira_issue')).toBe(true);
  });

  it('[ours] the stand-in readers reject with a plain message', async () => {
    await expect(NOT_YET_FETCHERS.getPageText('1')).rejects.toThrow(/not built yet/);
    await expect(NOT_YET_FETCHERS.getIssueText('SECFIX-1')).rejects.toThrow(/not built yet/);
  });
});
