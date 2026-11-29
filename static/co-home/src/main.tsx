import '@atlaskit/css-reset';
import './app.css';
import './print.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

async function start(): Promise<void> {
  if (__CO_MOCK__) {
    // Mock mode: no Jira around us, so the page sets its own color mode.
    const { installMock } = await import('./mock/install');
    await installMock();
  } else {
    const { view } = await import('@forge/bridge');
    await view.theme.enable();
  }
  const el = document.getElementById('root');
  if (!el) throw new Error('root element missing');
  createRoot(el).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

start().catch((err: unknown) => console.error('[co-home] start failed', err));
