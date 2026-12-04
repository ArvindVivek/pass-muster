// FROZEN CONTRACT: resolver requests and responses, from docs/design.md section 5 (and the
// ActionAnswer shape from section 8). Frozen by F0. The UI imports this file through the
// `@contracts` alias, so the backend and the UI can never disagree on a shape.
import type { Family, Finding, PathResult, PlanCheck, ScoreResult, Status, Partial } from './engine/types';
// From the kit's types file, not its barrel: the UI imports this file, and the barrel pulls in
// the backend modules (Forge SQL, KVS, the LLM adapter).
import type { EvalResult } from './kit/types';

export type { EvalResult };

/** NOT_READY: a fresh install whose tables are still being created; the page shows "Setting up" and asks again. */
export type ErrorCode = 'FORBIDDEN' | 'NOT_FOUND' | 'BAD_INPUT' | 'CONFLICT' | 'INTERNAL' | 'NOT_READY';
/** Every resolver response. `message` is plain English and safe to show; internals go to the console only. */
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: { code: ErrorCode; message: string } };

export type EvidenceKind = 'confluence_page' | 'jira_issue' | 'url';
export type RowFlag = 'no_evidence' | 'draft' | 'off_topic' | 'partly' | 'check_failed';

export interface ReqRow {
  id: string; family: Family; shortName: string; plainName: string; points: number;
  partialKind?: string; neverOnPlan: boolean;
  status: Status; partial: Partial; cost: number;
  readyToConfirm: boolean; confirmedBy: string | null; confirmedAt: string | null; note: string | null;
  jiraKey: string | null; evidence: { id: string; kind: string; title: string; url: string }[];
  flags: RowFlag[];
  quote: string | null; reason: string | null;
}
export interface WeakItem { reqId: string; points: number; why: string }
export interface BoardView {
  projectKey: string | null; hasConfluence: boolean | null; aiOn: boolean;
  score: ScoreResult; plan: PlanCheck; path: PathResult;
  weak: { points: number; items: WeakItem[] };
  rows: ReqRow[]; lastAssessment: { score: number; allowed: boolean; savedAt: string } | null;
  rulesCheckedOn: string; seed: 'none' | 'loaded';
  /** Why the last sample load failed, in plain words; null when it did not. Kept across reloads. */
  seedFailed: string | null;
  /** Jobs still queued or running, so a reload shows their progress again (services/runningJobs.ts). */
  running: { check: string | null; seed: string | null };
}
export interface PlanViewItem {
  reqId: string; plainName: string; weakness: string; owner: string | null; milestone: string | null;
  dueDate: string | null; jiraKey: string | null; state: 'open' | 'done'; severity: 'ok' | 'warn' | 'block';
}
export interface PlanView {
  conditionalDate: string | null; deadline: string | null; daysLeft: number | null;
  items: PlanViewItem[];
  plan: PlanCheck; score: number;
}
export interface RuleTestReport { builtAt: string; version: string; passed: number; total: number;
  tests: { name: string; ruleRef: string; passed: boolean }[] }
export interface BaselineRow { name: 'link_exists' | 'keyword' | 'pass_muster'; accuracy: number; offTopicCalledOnTopic: number; n: number }
export interface SetupView { projectKey: string | null; projects: { key: string; name: string }[];
  aiOn: boolean; hasConfluence: boolean | null; seed: 'none'|'loaded'; seedFailed: string | null; mcpUrl: string; isAdmin: boolean }

/**
 * Added by F0: design.md names AssessmentRow (the saveAssessment result) but does not define it.
 * It mirrors the co_assessment table (design.md section 4), with the JSON columns parsed.
 */
export interface AssessmentRow {
  id: string; score: number; allowed: boolean; reasons: Finding[];
  weakPoints: number; weakItems: WeakItem[];
  conditionalDate: string | null; rulesCheckedOn: string;
  savedBy: string; savedAt: string;
}

export interface MathView { ruleTests: RuleTestReport; lastEval: EvalResult | null; baselines: BaselineRow[]; canRerun: boolean }

export interface EvidenceRef { kind: EvidenceKind; ref: string }

/** Every resolver call: name -> payload and returned data. The UI's typed invoke() is built on this map. */
export interface ResolverCalls {
  getBoard: { payload: Record<string, never>; data: BoardView };
  setStatus: { payload: { reqId: string; status: Status; partial?: Partial; note?: string; evidence?: EvidenceRef }; data: BoardView };
  confirmReady: { payload: { reqId: string; note?: string; evidence?: EvidenceRef }; data: BoardView };
  recheck: { payload: Record<string, never>; data: { ready: number; board: BoardView } };
  addEvidence: { payload: { reqId: string; kind: EvidenceKind; ref: string }; data: BoardView };
  removeEvidence: { payload: { evidenceId: string }; data: BoardView };
  getPlan: { payload: Record<string, never>; data: PlanView };
  setConditionalDate: { payload: { date: string | null }; data: PlanView };
  exportCsv: { payload: Record<string, never>; data: { filename: string; csv: string } };
  saveAssessment: { payload: Record<string, never>; data: AssessmentRow };
  startEvidenceCheck: { payload: { reqId?: string }; data: { jobId: string } };
  getMath: { payload: Record<string, never>; data: MathView };
  startEval: { payload: Record<string, never>; data: { jobId: string } };
  getSetup: { payload: Record<string, never>; data: SetupView };
  saveSettings: { payload: { projectKey: string | null; aiOn: boolean }; data: SetupView };
  seedSample: { payload: Record<string, never>; data: { jobId: string } };
  removeSample: { payload: Record<string, never>; data: { jobId: string } };
}
export type ResolverName = keyof ResolverCalls;

/** Permission needed per call (design.md section 5), checked in src/services/access.ts. */
export const CALL_PERMISSION: Record<ResolverName, 'BROWSE_PROJECTS' | 'EDIT_ISSUES' | 'ADMINISTER' | 'ANY'> = {
  getBoard: 'BROWSE_PROJECTS',
  setStatus: 'EDIT_ISSUES',
  confirmReady: 'EDIT_ISSUES',
  recheck: 'BROWSE_PROJECTS',
  addEvidence: 'EDIT_ISSUES',
  removeEvidence: 'EDIT_ISSUES',
  getPlan: 'BROWSE_PROJECTS',
  setConditionalDate: 'ADMINISTER',
  exportCsv: 'BROWSE_PROJECTS',
  saveAssessment: 'EDIT_ISSUES',
  startEvidenceCheck: 'BROWSE_PROJECTS',
  getMath: 'BROWSE_PROJECTS',
  startEval: 'ADMINISTER',
  getSetup: 'ANY',
  saveSettings: 'ADMINISTER',
  seedSample: 'ADMINISTER',
  removeSample: 'ADMINISTER',
};

/** Rovo and MCP action answers (design.md section 8). */
export interface ActionAnswer<T> {
  ok: boolean;
  answer: string;            // one or two plain sentences the agent may quote as is
  data: T;                   // the numbers, from the engine
  ruleDate: string;          // 'Rules as in 32 CFR part 170, unchanged since Dec 16, 2024. Checked on 2026-12-03.'
  limits: string;            // 'A working aid. The Affirming Official decides.'
}
export type ActionKey = 'get-score' | 'check-plan' | 'list-gaps' | 'shortest-path' | 'what-if';
