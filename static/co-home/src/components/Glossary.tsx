// The glossary line shown once per user above the requirement list (design.md section 1,
// "Glossary at first contact"). The Board tab places it. localStorage can be blocked (private
// windows, cleared site data), so every access is wrapped and the line still hides for the session.
import { useState } from 'react';
import Button from '@atlaskit/button/new';
import InformationIcon from '@atlaskit/icon/core/information';
import { color, radius, space } from '../theme';

export const GLOSSARY_KEY = 'pass-muster.glossary.dismissed';

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(GLOSSARY_KEY) === '1';
  } catch {
    return false;
  }
}

export function Glossary() {
  const [hidden, setHidden] = useState<boolean>(wasDismissed);
  if (hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      window.localStorage.setItem(GLOSSARY_KEY, '1');
    } catch {
      /* the line stays hidden for this visit only */
    }
  };

  return (
    <div
      role="note"
      style={{
        display: 'flex', alignItems: 'flex-start', gap: space.s150, background: color.sunken,
        border: `1px solid ${color.border}`, borderRadius: radius, padding: space.s150, marginBottom: space.s200,
      }}
    >
      <span style={{ flex: 'none', display: 'inline-flex', paddingTop: 1 }}>
        <InformationIcon label="" color={color.subtle} />
      </span>
      <p style={{ margin: 0, flex: 1, fontSize: 14, lineHeight: '20px', color: color.text }}>
        Fix plan: what the rules call a POA&amp;M (plan of action and milestones). Conditional status: some small gaps may
        wait on a fix plan, and you then have 180 days to close them. Affirming Official: the senior person who signs.
      </p>
      <Button appearance="subtle" onClick={dismiss}>Dismiss</Button>
    </div>
  );
}
