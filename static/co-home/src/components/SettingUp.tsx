// The line a fresh install shows while its tables are being created (lib/api.ts asks again every
// few seconds). The tab below keeps its skeleton, so nothing jumps when the data lands.
import { useEffect, useState } from 'react';
import { BRAND } from '@brand';
import { onSettingUp } from '../lib/api';
import { color, space } from '../theme';

export const SETTING_UP_TITLE = `Setting up ${BRAND.displayName}…`;
export const SETTING_UP_BODY = 'This takes about a minute on a new site. The page loads by itself when it is ready.';

export function SettingUp() {
  const [on, setOn] = useState(false);
  useEffect(() => onSettingUp(setOn), []);
  if (!on) return null;
  return (
    <div role="status" className="co-setting-up"
      style={{ display: 'flex', alignItems: 'center', gap: space.s150, padding: `${space.s150} ${space.s200}`, marginBottom: space.s300,
        background: color.sunken, borderRadius: 8, border: `1px solid ${color.border}` }}>
      <span aria-hidden className="co-setting-up-dot" />
      <span>
        <strong style={{ color: color.text }}>{SETTING_UP_TITLE}</strong>{' '}
        <span style={{ color: color.subtle }}>{SETTING_UP_BODY}</span>
      </span>
    </div>
  );
}
