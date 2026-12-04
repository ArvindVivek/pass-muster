// Setup tab (design.md section 1): the Jira project, the AI evidence check switch, the sample
// company, the judge guide, and the steps for connecting an outside AI tool. Two columns from
// 1000 px: what an admin sets on the left, what to read on the right.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Button from '@atlaskit/button/new';
import CopyIcon from '@atlaskit/icon/core/copy';
import InformationIcon from '@atlaskit/icon/core/information';
import Select from '@atlaskit/select';
import { token } from '@atlaskit/tokens';
import type { SetupView } from '@contracts';
import { JobCard } from '../components/JobCard';
import { JudgeGuide } from '../components/JudgeGuide';
import { SEED_FIRST_STEP, UNSEED_FIRST_STEP } from '../../../../src/seed/sampleCompany';
import { SETUP_GRID_CSS, SetupSkeleton } from '../components/Skeletons';
import { ErrorState } from '@kit/ui';
import { invoke, LOAD_FAILED, type FinishedJob } from '../lib/api';
import { color, radius, space } from '../theme';
import type { TabProps } from './types';

export const AI_TEXT =
  "When you press Check evidence, Pass Muster sends the requirement text and up to 6 KB of each linked page or work item to Anthropic's Claude to judge whether it supports the requirement. The score and the plan check never use AI. Turn this off to send nothing.";
export const ADMIN_ONLY = 'Only a Jira admin can change Setup.';
const NO_CONFLUENCE = 'This site has no Confluence, so sample evidence is in Jira work items.';
const SEED_LOADED = 'The sample company is loaded.';
const SEED_NONE = 'Not loaded yet.';
/** What this card is for, before the steps use the word "connector". */
export const OUTSIDE_TEXT = 'Ask an AI tool outside Atlassian about your score. It can read the same answers as the Rovo agent, and it cannot change anything.';

const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';

/** A message beside the control it is about: the Save button or the sample company buttons. */
interface Notice { tone: 'ok' | 'bad'; text: string; at: 'save' | 'sample' }

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      style={{ background: color.surfaceRaised, border: `1px solid ${color.border}`, borderRadius: token('radius.large'), padding: space.s300, display: 'grid', gap: space.s150, minWidth: 0 }}
    >
      <h2 style={{ margin: 0, fontSize: 16, lineHeight: '20px', fontWeight: 653 }}>{title}</h2>
      {children}
    </section>
  );
}

export function SetupTab(_props: TabProps) {
  const [view, setView] = useState<SetupView | null>(null);
  const [failed, setFailed] = useState(false);
  const [projectKey, setProjectKey] = useState<string | null>(null);
  const [aiOn, setAiOn] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Which sample job ran last: it names the waiting bar's first step, and a failed removal gets its
  // own notice (a failed load shows view.seedFailed). Set before jobId, so the render reads it.
  const lastKind = useRef<'seedSample' | 'removeSample'>('seedSample');

  const adopt = useCallback((v: SetupView) => {
    setView(v);
    setProjectKey(v.projectKey);
    setAiOn(v.aiOn);
  }, []);

  const load = useCallback(async () => {
    setFailed(false);
    const res = await invoke('getSetup', {});
    if (res.ok) adopt(res.data);
    else { console.error('[setup] getSetup failed', res.error); setFailed(true); }
  }, [adopt]);

  useEffect(() => { void load(); }, [load]);

  if (failed) return <ErrorState title={LOAD_FAILED} onRetry={() => { setView(null); void load(); }} />;
  if (!view) return <SetupSkeleton />;

  const admin = view.isAdmin;
  const dirty = projectKey !== view.projectKey || aiOn !== view.aiOn;
  const options = view.projects.map((p) => ({ value: p.key, label: `${p.name} (${p.key})` }));
  const selected = options.find((o) => o.value === projectKey) ?? null;

  const onSave = async () => {
    setSaving(true);
    setNotice(null);
    const res = await invoke('saveSettings', { projectKey, aiOn });
    setSaving(false);
    if (res.ok) { adopt(res.data); setNotice({ tone: 'ok', text: 'Saved.', at: 'save' }); }
    else { console.error('[setup] saveSettings failed', res.error); setNotice({ tone: 'bad', text: res.error.message, at: 'save' }); }
  };

  const startSeed = async (kind: 'seedSample' | 'removeSample') => {
    setNotice(null);
    const res = await invoke(kind, {});
    if (res.ok) { lastKind.current = kind; setJobId(res.data.jobId); }
    else { console.error(`[setup] ${kind} failed`, res.error); setNotice({ tone: 'bad', text: res.error.message, at: 'sample' }); }
  };

  const onJobDone = (job: FinishedJob) => {
    setJobId(null);
    // A failed load comes back with the view (seedFailed), so it also shows after a reload.
    if (job.status === 'failed' && lastKind.current === 'removeSample') setNotice({ tone: 'bad', text: 'That did not finish. Try again.', at: 'sample' });
    void invoke('getSetup', {}).then((res) => {
      if (res.ok) adopt(res.data);
      else console.error('[setup] reload failed', res.error);
    });
  };

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(view.mcpUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('[setup] copy failed', err);
    }
  };

  const note = (at: Notice['at']) => (notice && notice.at === at ? (
    <span role="status" style={{ fontSize: 14, lineHeight: '20px', color: notice.tone === 'ok' ? color.success : color.danger }}>{notice.text}</span>
  ) : null);
  const label = { fontSize: 14, lineHeight: '20px', fontWeight: 653 } as const;
  const help = { margin: 0, fontSize: 14, lineHeight: '20px', color: color.subtle } as const;

  return (
    <div style={{ display: 'grid', gap: space.s200 }}>
      <style>{SETUP_GRID_CSS + SETUP_CSS}</style>
      {!admin ? (
        <p role="note" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: space.s100, fontSize: 14, lineHeight: '20px', color: color.text }}>
          <InformationIcon label="" color={color.subtle} />
          {ADMIN_ONLY}
        </p>
      ) : null}

      <div className="co-setup">
        <div className="co-setup-col">
          <Section title="Settings">
            <div style={{ display: 'grid', gap: space.s050 }}>
              <label htmlFor="co-project" style={label}>Jira project</label>
              <Select
                inputId="co-project"
                options={options}
                value={selected}
                isDisabled={!admin}
                isClearable
                placeholder="Pick a project"
                onChange={(o) => setProjectKey(o ? (o as { value: string }).value : null)}
              />
              <p style={{ ...help, fontSize: 12, lineHeight: '16px' }}>The project that holds your security fix work.</p>
            </div>

            <div style={{ display: 'grid', gap: space.s050, borderTop: `1px solid ${color.border}`, paddingTop: space.s200, marginTop: space.s050 }}>
              <label style={{ ...label, display: 'flex', alignItems: 'center', gap: space.s100 }}>
                <input
                  type="checkbox"
                  role="switch"
                  className="co-switch"
                  checked={aiOn}
                  disabled={!admin}
                  onChange={(e) => setAiOn(e.target.checked)}
                />
                AI evidence check: {aiOn ? 'On' : 'Off'}
              </label>
              <p style={help}>{AI_TEXT}</p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: space.s150, marginTop: space.s050 }}>
              <Button appearance="primary" isDisabled={!admin || !dirty} isLoading={saving} onClick={() => void onSave()}>Save</Button>
              {note('save')}
            </div>
          </Section>

          <Section title="Sample company">
            <p style={help}>
              A made-up defense supplier with fix work in Jira, so you can try Pass Muster without your own data.
            </p>
            {view.hasConfluence === false ? <p style={{ margin: 0, fontSize: 14, lineHeight: '20px' }}>{NO_CONFLUENCE}</p> : null}
            {jobId ? (
              <JobCard
                inline
                jobId={jobId}
                onDone={onJobDone}
                firstStep={lastKind.current === 'removeSample' ? UNSEED_FIRST_STEP : SEED_FIRST_STEP}
              />
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: space.s100 }}>
                <Button isDisabled={!admin || view.seed === 'loaded'} onClick={() => void startSeed('seedSample')}>{view.seedFailed ? 'Try again' : 'Load sample company'}</Button>
                <Button isDisabled={!admin || view.seed === 'none'} onClick={() => void startSeed('removeSample')}>Remove sample data</Button>
                {view.seedFailed
                  ? <span role="alert" style={{ fontSize: 14, lineHeight: '20px', color: color.danger }}>{view.seedFailed}</span>
                  : <span style={{ fontSize: 14, lineHeight: '20px', color: color.subtle }}>{view.seed === 'loaded' ? SEED_LOADED : SEED_NONE}</span>}
              </div>
            )}
            {note('sample')}
          </Section>
        </div>

        <div className="co-setup-col">
          <Section title="Judge guide">
            <JudgeGuide />
          </Section>

          <Section title="Connect an outside AI tool">
            <p style={help}>{OUTSIDE_TEXT}</p>
            <ol style={{ margin: 0, paddingLeft: space.s300, display: 'grid', gap: space.s100, fontSize: 14, lineHeight: '20px' }}>
              <li>A Jira admin turns on outside access for Pass Muster in Connected apps.</li>
              <li>
                In your AI tool, add a connector with this address. Most tools call it an MCP server.
                <div style={{ display: 'flex', alignItems: 'center', gap: space.s100, marginTop: space.s050 }}>
                  <code
                    data-testid="mcp-url"
                    style={{ flex: 1, minWidth: 0, fontFamily: mono, fontSize: 12, lineHeight: '16px', background: color.sunken, border: `1px solid ${color.border}`, borderRadius: radius, padding: `${space.s100} ${space.s150}`, wordBreak: 'break-all', userSelect: 'all' }}
                  >
                    {view.mcpUrl}
                  </code>
                  <Button iconBefore={CopyIcon} onClick={() => void onCopy()}>{copied ? 'Copied' : 'Copy'}</Button>
                </div>
              </li>
              <li>Sign in with your Atlassian account when asked, then ask &quot;What is our working score?&quot;</li>
            </ol>
          </Section>
        </div>
      </div>
    </div>
  );
}

// The switch is a plain checkbox drawn as an Atlassian toggle (32 by 16, green when on), so the
// keyboard, the label and the disabled state are the browser's own.
const SETUP_CSS = `
.co-switch {
  appearance: none; -webkit-appearance: none; flex: none; position: relative; width: 32px; height: 16px; margin: 0;
  border-radius: 8px; background: ${token('color.background.neutral.bold')}; cursor: pointer; transition: background-color 150ms ease;
}
.co-switch::after {
  content: ""; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%;
  background: ${token('color.icon.inverse')}; transition: transform 150ms ease;
}
.co-switch:checked { background: ${token('color.background.success.bold')}; }
.co-switch:checked::after { transform: translateX(16px); }
.co-switch:disabled { opacity: 0.5; cursor: not-allowed; }
.co-switch:focus-visible { outline: 2px solid ${token('color.border.focused')}; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .co-switch, .co-switch::after { transition: none; } }
`;
