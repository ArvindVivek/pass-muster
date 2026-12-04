// Seam (main session). The page frame: the kit's AppShell, compact and with its title hidden
// (Jira already titles the page "Pass Muster"; the title still names the content for screen readers), four tabs, and at the end of every tab
// the rules line plus the kit's LimitsLine (today's AI use; it shows nothing when AI is off).
// Each tab loads its own data through lib/api.ts. The active tab is the accent's third and last
// use (design.md section 1).
import { useEffect, useState, type KeyboardEvent } from 'react';
import { BRAND } from '@brand';
import { AppShell, LimitsLine } from '@kit/ui';
import { RulesLine } from './components/RulesLine';
import { SettingUp } from './components/SettingUp';
import { BoardTab } from './tabs/BoardTab';
import { MathTab } from './tabs/MathTab';
import { PlanTab } from './tabs/PlanTab';
import { SetupTab } from './tabs/SetupTab';
import type { TabKey } from './tabs/types';
import { ACCENT, applyAccent, color, currentMode, space } from './theme';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'board', label: 'Board' },
  { key: 'plan', label: 'Plan' },
  { key: 'math', label: 'Check the math' },
  { key: 'setup', label: 'Setup' },
];

/** Keeps the accent in step with Jira's light or dark theme. */
function useAccent(): void {
  useEffect(() => {
    const root = document.documentElement;
    applyAccent(root, currentMode(root));
    const obs = new MutationObserver(() => applyAccent(root, currentMode(root)));
    obs.observe(root, { attributes: true, attributeFilter: ['data-color-mode'] });
    return () => obs.disconnect();
  }, []);
}

export function App() {
  useAccent();
  const [tab, setTab] = useState<TabKey>('board');

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = TABS.findIndex((t) => t.key === tab);
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    if (next) {
      setTab(next.key);
      document.getElementById(`tab-${next.key}`)?.focus();
    }
  };

  return (
    <AppShell compact hideTitle accent={ACCENT} title={BRAND.displayName}>
      <div role="tablist" aria-label="Pass Muster sections" onKeyDown={onKey} className="co-tabs"
        style={{ display: 'flex', gap: space.s300, borderBottom: `2px solid ${color.border}`, marginBottom: space.s300 }}>
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <button key={t.key} id={`tab-${t.key}`} role="tab" type="button" className="co-tab" aria-selected={active} aria-controls={`panel-${t.key}`}
              tabIndex={active ? 0 : -1} onClick={() => setTab(t.key)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: `${space.s100} 0`, marginBottom: -2, whiteSpace: 'nowrap',
                font: 'inherit', fontWeight: active ? 653 : 500, fontSize: 14,
                color: active ? ACCENT : color.subtle,
                borderBottom: `2px solid ${active ? ACCENT : 'transparent'}`,
              }}>
              {t.label}
            </button>
          );
        })}
      </div>
      <SettingUp />
      <section role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'board' && <BoardTab go={setTab} />}
        {tab === 'plan' && <PlanTab go={setTab} />}
        {tab === 'math' && <MathTab go={setTab} />}
        {tab === 'setup' && <SetupTab go={setTab} />}
      </section>
      <RulesLine />
      <LimitsLine />
    </AppShell>
  );
}
