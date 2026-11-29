// Checks that nothing jumps when a tab's data lands: it measures where the main parts of each tab
// sit in the loading skeleton and in the loaded page, at 1280 px and 390 px wide, and exits 1 if
// any part starts more than 2 px away from where its skeleton stood. The sizes it protects are in
// SKELETON_CSS (src/components/Skeletons.tsx); after changing a real part, run this and copy the
// new height there.
// Run: NODE_PATH="/Users/arvind/Documents/Kitchen Labs/kitchenlabs/node_modules" node <this file>
// Like screens.mjs, it builds mock mode (the sample company) and serves it with Vite preview.
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';

// An ES `import` ignores NODE_PATH; a CommonJS require honors it, so playwright resolves from the Kitchen Labs install.
const { chromium } = createRequire(import.meta.url)('playwright');

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOADING = '[role="status"][aria-label="Loading"]';
// Why 2 px: a table box and the table inside it differ by their 1 px border, and positions round.
const TOLERANCE = 2;
const same = (sel) => [sel, sel];
// Per tab: part name -> [selector in the skeleton, selector in the loaded page].
const MARKS = {
  Board: {
    card1: same('.co-score-row > :nth-child(1)'),
    card2: same('.co-score-row > :nth-child(2)'),
    card3: same('.co-score-row > :nth-child(3)'),
    strip: ['.co-skel-strip', 'section[aria-label="Weak evidence"]'],
    glossary: same('.co-glossary'),
    filters: ['.co-skel-filters', 'section[aria-label="Requirements"] > div:nth-of-type(1)'],
    listHead: ['.co-skel-listhead', '.co-group-head'],
    firstRow: ['[data-testid="co-skeleton-row"]', '.co-row'],
  },
  Plan: {
    head: ['.co-skel-planhead', '.co-plan-head'],
    date: ['.co-skel-date', '.co-plan-date'],
    table: ['.co-skel-planbox', '.co-plan-box'],
    firstRow: ['[data-testid="co-skeleton-row"]', '.co-plan-table tbody tr'],
  },
  'Check the math': {
    status: ['.co-skel-status', 'section[aria-labelledby="co-math-rules"] > div > p'],
    firstTable: ['.co-skel-table', '.co-math-table'],
    firstRow: ['[data-testid="co-skeleton-row"]', '.co-math-table tbody tr'],
    secondHead: same('#co-math-ai'),
    secondTable: ['.co-skel-table2', '.co-eval-table'],
    pageEnd: same('[role="tabpanel"] + *'),
  },
  Setup: {
    card1: same('.co-setup-col:nth-child(1) > :nth-child(1)'),
    card2: same('.co-setup-col:nth-child(1) > :nth-child(2)'),
    card3: same('.co-setup-col:nth-child(2) > :nth-child(1)'),
    card4: same('.co-setup-col:nth-child(2) > :nth-child(2)'),
    pageEnd: same('[role="tabpanel"] + *'),
  },
};

const buildDir = mkdtempSync(path.join(tmpdir(), 'pass-muster-jump-'));
const configFile = path.join(appRoot, 'vite.config.ts');
let server;
let browser;
let failed = 0;
try {
  await build({ root: appRoot, configFile, mode: 'mock', logLevel: 'error', build: { outDir: buildDir, emptyOutDir: true } });
  server = await preview({ root: appRoot, configFile, mode: 'mock', logLevel: 'error', build: { outDir: buildDir }, preview: { port: 0, host: '127.0.0.1' } });
  const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
  browser = await chromium.launch();
  for (const width of [1280, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    // The skeleton is on the page for a moment only, so the page itself records it when it appears.
    await page.addInitScript(({ marks, loading }) => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return [Math.round(r.top + window.scrollY), Math.round(r.height)];
      };
      window.__measure = (tab, which) => Object.fromEntries(Object.entries(marks[tab]).map(([k, pair]) => [k, box(pair[which])]));
      window.__skeleton = {};
      window.__tab = 'Board';
      new MutationObserver(() => {
        if (document.querySelector(loading) && !window.__skeleton[window.__tab]) window.__skeleton[window.__tab] = window.__measure(window.__tab, 0);
      }).observe(document, { childList: true, subtree: true });
    }, { marks: MARKS, loading: LOADING });
    await page.goto(`${base}?theme=light`, { waitUntil: 'networkidle' });
    for (const tab of Object.keys(MARKS)) {
      if (tab !== 'Board') {
        await page.evaluate((t) => { window.__tab = t; }, tab);
        await page.getByRole('tab', { name: tab, exact: true }).click();
      }
      await page.waitForFunction((sel) => !document.querySelector(sel), LOADING);
      await page.waitForTimeout(600);
      const skeleton = await page.evaluate((t) => window.__skeleton[t] ?? null, tab);
      const loaded = await page.evaluate((t) => window.__measure(t, 1), tab);
      for (const part of Object.keys(MARKS[tab])) {
        const a = skeleton?.[part];
        const b = loaded[part];
        const moved = a && b ? b[0] - a[0] : null;
        const ok = moved !== null && Math.abs(moved) <= TOLERANCE;
        if (!ok) failed += 1;
        const note = moved === null ? 'NOT FOUND' : ok ? 'ok' : `MOVED ${moved > 0 ? '+' : ''}${moved} px`;
        console.log(`${String(width).padStart(4)} px  ${tab.padEnd(15)} ${part.padEnd(12)} skeleton top ${a ? a[0] : '-'}  loaded top ${b ? b[0] : '-'}  ${note}`);
      }
    }
    await context.close();
  }
} finally {
  await browser?.close();
  await new Promise((r) => (server ? server.httpServer.close(r) : r()));
  rmSync(buildDir, { recursive: true, force: true });
}
console.log(failed ? `${failed} part(s) moved or were not found` : 'nothing moved');
process.exit(failed ? 1 : 0);
