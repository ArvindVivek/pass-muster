// The glossary line shown once per user above the requirement list (design.md section 1,
// "Glossary at first contact"). The Board tab places it, and so does the Board's loading
// skeleton: the line needs no data, so it is real from the first paint. localStorage can be blocked (private
// windows, cleared site data), so every access is wrapped and the line still hides for the session.
import { useState } from 'react';
import Button from '@atlaskit/button/new';
import InformationIcon from '@atlaskit/icon/core/information';
import { color, space } from '../theme';

export const GLOSSARY_KEY = 'pass-muster.glossary.dismissed';

function glossaryDismissed(): boolean {
  try {
    return window.localStorage.getItem(GLOSSARY_KEY) === '1';
  } catch {
    return false;
  }
}

export function Glossary() {
  const [hidden, setHidden] = useState<boolean>(glossaryDismissed);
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
    // A quiet help line, not a second boxed strip: the weak evidence strip sits right above it.
    <div
      role="note"
      className="co-glossary"
      style={{ display: 'flex', alignItems: 'flex-start', gap: space.s100, marginBottom: space.s150 }}
    >
      <span style={{ flex: 'none', display: 'inline-flex', paddingTop: 6 }}>
        <InformationIcon label="" color={color.subtle} />
      </span>
      <p style={{ margin: 0, flex: 1, padding: '4px 0', fontSize: 13, lineHeight: '20px', color: color.subtle }}>
        Fix plan: what the rules call a POA&amp;M (plan of action and milestones). Conditional status: some small gaps may
        wait on a fix plan, and you then have 180 days to close them. Affirming Official: the senior person who signs.
        CUI: controlled unclassified information, the government data these rules protect.
      </p>
      <Button appearance="subtle" spacing="compact" onClick={dismiss}>Dismiss</Button>
    </div>
  );
}
