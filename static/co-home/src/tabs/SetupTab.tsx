// Setup tab (design.md section 1): the Jira project, the AI evidence check switch, the sample
// company, the judge guide, and the steps for connecting an outside AI tool.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Button from '@atlaskit/button/new';
import CopyIcon from '@atlaskit/icon/core/copy';
import InformationIcon from '@atlaskit/icon/core/information';
import Select from '@atlaskit/select';
import type { SetupView } from '@contracts';
import { JudgeGuide } from '../components/JudgeGuide';
import { ErrorState, JobProgress, LoadingState } from '@kit/ui';
import { invoke, LOAD_FAILED, type FinishedJob } from '../lib/api';
import { color, radius, space } from '../theme';
import type { TabProps } from './types';

export const AI_TEXT =
  "When you press Check evidence, Pass Muster sends the requirement text and up to 6 KB of each linked page or work item to Anthropic's Claude to judge whether it supports the requirement. The score and the plan check never use AI. Turn this off to send nothing.";
export const ADMIN_ONLY = 'Only a Jira admin can change Setup.';
const NO_CONFLUENCE = 'This site has no Confluence, so sample evidence is in Jira work items.';

const mono = 'ui-monospace, SFMono-Regular, Menlo, monospace';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      style={{ background: color.surfaceRaised, border: `1px solid ${color.border}`, borderRadius: radius, padding: space.s300, display: 'grid', gap: space.s150 }}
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
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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
  if (!view) return <LoadingState layout="list" rows={6} />;

  const admin = view.isAdmin;
  const dirty = projectKey !== view.projectKey || aiOn !== view.aiOn;
  const options = view.projects.map((p) => ({ value: p.key, label: `${p.name} (${p.key})` }));
  const selected = options.find((o) => o.value === projectKey) ?? null;

  const onSave = async () => {
    setSaving(true);
    setNotice(null);
    const res = await invoke('saveSettings', { projectKey, aiOn });
    setSaving(false);
    if (res.ok) { adopt(res.data); setNotice({ tone: 'ok', text: 'Saved.' }); }
    else { console.error('[setup] saveSettings failed', res.error); setNotice({ tone: 'bad', text: res.error.message }); }
  };

  const startSeed = async (kind: 'seedSample' | 'removeSample') => {
    setNotice(null);
    const res = await invoke(kind, {});
    if (res.ok) setJobId(res.data.jobId);
    else { console.error(`[setup] ${kind} failed`, res.error); setNotice({ tone: 'bad', text: res.error.message }); }
  };

  const onJobDone = (job: FinishedJob) => {
    setJobId(null);
    if (job.status === 'failed') setNotice({ tone: 'bad', text: 'That did not finish. Try again.' });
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

  const busy = jobId !== null;

  return (
    <div style={{ display: 'grid', gap: space.s300, maxWidth: 820 }}>
      {!admin ? (
        <p role="note" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: space.s100, background: color.sunken, border: `1px solid ${color.border}`, borderRadius: radius, padding: space.s150, fontSize: 14 }}>
          <InformationIcon label="" color={color.subtle} />
          {ADMIN_ONLY}
        </p>
      ) : null}

      <Section title="Jira project">
        <div style={{ display: 'grid', gap: space.s050, maxWidth: 420 }}>
          <label htmlFor="co-project" style={{ fontSize: 14, fontWeight: 653 }}>The project that holds your security fix work</label>
          <Select
            inputId="co-project"
            options={options}
            value={selected}
            isDisabled={!admin}
            isClearable
            placeholder="Pick a project"
            onChange={(o) => setProjectKey(o ? (o as { value: string }).value : null)}
          />
        </div>
      </Section>

      <Section title="AI evidence check">
        <div style={{ display: 'grid', gap: space.s050 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: space.s100, fontSize: 14, fontWeight: 653 }}>
            <input
              type="checkbox"
              role="switch"
              checked={aiOn}
              disabled={!admin}
              onChange={(e) => setAiOn(e.target.checked)}
              style={{ width: 18, height: 18, margin: 0 }}
            />
            AI evidence check: {aiOn ? 'On' : 'Off'}
          </label>
          <p style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: color.subtle, maxWidth: 640 }}>{AI_TEXT}</p>
        </div>
      </Section>

      <div style={{ display: 'flex', alignItems: 'center', gap: space.s150 }}>
        <Button appearance="primary" isDisabled={!admin || !dirty} isLoading={saving} onClick={() => void onSave()}>Save</Button>
        {notice ? (
          <span role="status" style={{ fontSize: 14, color: notice.tone === 'ok' ? color.success : color.danger }}>{notice.text}</span>
        ) : null}
      </div>

      <Section title="Sample company">
        <p style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: color.subtle }}>
          A made-up defense supplier with fix work in Jira, so you can try Pass Muster without your own data.
        </p>
        {view.hasConfluence === false ? <p style={{ margin: 0, fontSize: 14 }}>{NO_CONFLUENCE}</p> : null}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: space.s100 }}>
          <Button isDisabled={!admin || busy || view.seed === 'loaded'} onClick={() => void startSeed('seedSample')}>Load sample company</Button>
          <Button isDisabled={!admin || busy || view.seed === 'none'} onClick={() => void startSeed('removeSample')}>Remove sample data</Button>
        </div>
        {jobId ? <JobProgress jobId={jobId} onDone={onJobDone} /> : null}
      </Section>

      <Section title="Judge guide">
        <JudgeGuide />
      </Section>

      <Section title="Connect an outside AI tool">
        <ol style={{ margin: 0, paddingLeft: space.s300, display: 'grid', gap: space.s100, fontSize: 14, lineHeight: '20px' }}>
          <li>A Jira admin turns on outside access for Pass Muster in Connected apps.</li>
          <li>
            In your AI tool, add an MCP server with this address:
            <div style={{ display: 'flex', alignItems: 'center', gap: space.s100, marginTop: space.s050 }}>
              <code
                data-testid="mcp-url"
                style={{ flex: 1, fontFamily: mono, fontSize: 12, background: color.sunken, border: `1px solid ${color.border}`, borderRadius: radius, padding: `${space.s100} ${space.s150}`, wordBreak: 'break-all', userSelect: 'all' }}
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
  );
}
