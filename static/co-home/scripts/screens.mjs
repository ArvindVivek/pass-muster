// Captures every state of the Pass Muster page in mock mode, in light and dark, at devicePixelRatio 2, into
// docs/screens/app-<scene>-<theme>.png, and measures the text contrast of each capture (WCAG ratio, bar 4.5:1
// for all text). Modeled on why-red/static/app/scripts/screens.mjs.
// Run: NODE_PATH="/Users/arvind/Documents/Kitchen Labs/kitchenlabs/node_modules" node <this file> [--only=board,plan]
// It builds the page with `--mode mock` (the in-memory sample backend, src/mock/backend.ts), serves it with
// Vite preview on localhost and exits 1 if a page threw, the page scrolls sideways, or any enabled text is
// under the contrast bar.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';

// An ES `import` ignores NODE_PATH; a CommonJS require honors it, so playwright resolves from the Kitchen Labs install.
const { chromium } = createRequire(import.meta.url)('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, '..');
const repoRoot = path.resolve(appRoot, '..', '..');
const outDir = path.join(repoRoot, 'docs', 'screens');
const BAR = 4.5;
// A Jira global page on a laptop is about 1280 px wide; 390 is a phone.
const WIDE = 1280;
const NARROW = 390;
const THEMES = ['light', 'dark'];
const LOADING = '[role="status"][aria-label="Loading"]';

const settle = async (page) => {
  await page.waitForFunction((sel) => !globalThis.document.querySelector(sel), LOADING);
  await page.waitForTimeout(500);
};
const tab = (name) => async (page) => {
  await page.getByRole('tab', { name, exact: true }).click();
  await settle(page);
};
const click = (name, wait = 700) => async (page) => {
  await page.getByRole('button', { name, exact: typeof name === 'string' }).first().click();
  await page.waitForTimeout(wait);
};

/** name: file name part. query: the mock URL switches. steps: what to do before the capture. dialog: capture the viewport only. */
const SCENES = [
  // The board opens on its gaps; "All 110" is the long view with every family.
  { name: 'board', query: '' },
  { name: 'board-narrow', query: '', width: NARROW },
  { name: 'board-all', query: '', steps: [click('All 110')] },
  { name: 'loading', query: '', loading: true },
  { name: 'loading-narrow', query: '', width: NARROW, loading: true },
  { name: 'board-empty', query: 'state=empty' },
  { name: 'board-unassessed', query: 'state=unassessed' },
  { name: 'board-ai-off', query: 'ai=off&state=unassessed' },
  { name: 'board-error', query: 'fail=getBoard' },
  { name: 'board-weak-open', query: '', steps: [click('Show')] },
  { name: 'board-status-menu', query: '', steps: [click(/^Status of /)] },
  { name: 'board-confirm', query: '', dialog: true, steps: [click('Recheck Jira', 2500), click('Show them'), click(/^Confirm [A-Z]/)] },
  { name: 'board-rechecked', query: '', steps: [click('Recheck Jira', 2500)] },
  { name: 'board-checking', query: '', steps: [click('Check evidence', 1500)] },
  { name: 'plan', query: '', steps: [tab('Plan')] },
  { name: 'plan-narrow', query: '', width: NARROW, steps: [tab('Plan')] },
  { name: 'plan-save', query: '', dialog: true, steps: [tab('Plan'), click('Save as assessment')] },
  { name: 'math', query: '', steps: [tab('Check the math')] },
  { name: 'math-narrow', query: '', width: NARROW, steps: [tab('Check the math')] },
  { name: 'math-running', query: '', steps: [tab('Check the math'), click('Run again', 1500)] },
  { name: 'setup', query: '', steps: [tab('Setup')] },
  { name: 'setup-empty', query: 'state=empty', steps: [tab('Setup')] },
  { name: 'setup-narrow', query: '', width: NARROW, steps: [tab('Setup')] },
];

/** Runs in the page: one entry per visible text run under the bar, plus elements whose text is cut off. */
function measure(bar) {
  const doc = globalThis.document;
  const css = (el) => globalThis.getComputedStyle(el);
  const canvas = doc.createElement('canvas');
  canvas.width = 1; canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const parse = (value) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = value;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3]));
  const lum = (c) => {
    const f = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
  const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  const backgroundOf = (el) => {
    const layers = [];
    let solid = null;
    for (let n = el; n; n = n.parentElement) {
      const c = parse(css(n).backgroundColor);
      if (c[3] >= 0.999) { solid = c; break; }
      if (c[3] > 0) layers.push(c);
    }
    let color = solid ? solid.slice(0, 3) : [255, 255, 255];
    for (const l of layers.reverse()) color = over(l, color);
    return color;
  };
  const where = (el) => {
    const t = el.closest('[data-testid], [aria-label]');
    const label = t ? t.getAttribute('data-testid') ?? t.getAttribute('aria-label') : null;
    return `${el.tagName.toLowerCase()}${label ? ` in ${label}` : ''}`;
  };
  const low = [];
  const cut = [];
  const walker = doc.createTreeWalker(doc.body, globalThis.NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue.replace(/\s+/g, ' ').trim();
    const el = node.parentElement;
    if (!text || !el || ['SCRIPT', 'STYLE', 'TEXTAREA'].includes(el.tagName)) continue;
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    range.selectNodeContents(node);
    if (![...range.getClientRects()].some((r) => r.width > 1 && r.height > 1)) continue;
    const cs = css(el);
    let opacity = 1;
    for (let n = el; n; n = n.parentElement) opacity *= parseFloat(css(n).opacity);
    const fg = parse(cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color ? cs.webkitTextFillColor : cs.color);
    const bg = backgroundOf(el);
    const painted = over([fg[0], fg[1], fg[2], fg[3] * opacity], bg);
    const r = ratio(painted, bg);
    const disabled = Boolean(el.closest('button:disabled, input:disabled, [aria-disabled="true"], [disabled]'));
    if (r < bar) low.push({ text: text.slice(0, 40), ratio: Math.round(r * 100) / 100, fg: hex(painted), bg: hex(bg), where: where(el), disabled });
    // Text cut off by its own box; a 1 px screen-reader-only span is hidden on purpose, not cut off.
    const box = el.getBoundingClientRect();
    if (box.width > 1 && el.scrollWidth > el.clientWidth + 1 && ['hidden', 'clip'].includes(cs.overflowX)) cut.push(`${text.slice(0, 40)} (${where(el)})`);
  }
  const sideways = doc.documentElement.scrollWidth > globalThis.innerWidth + 1;
  return { low, cut: [...new Set(cut)], sideways, width: doc.documentElement.scrollWidth, height: doc.documentElement.scrollHeight };
}

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const scenes = only ? SCENES.filter((s) => only.some((o) => s.name.includes(o))) : SCENES;
mkdirSync(outDir, { recursive: true });
const configFile = path.join(appRoot, 'vite.config.ts');
const buildDir = mkdtempSync(path.join(tmpdir(), 'pass-muster-screens-'));
let server;
let browser;
let failed = 0;
try {
  await build({ root: appRoot, configFile, mode: 'mock', logLevel: 'error', build: { outDir: buildDir, emptyOutDir: true } });
  server = await preview({ root: appRoot, configFile, mode: 'mock', logLevel: 'error', build: { outDir: buildDir }, preview: { port: 0, host: '127.0.0.1' } });
  const address = server.httpServer.address();
  const base = `http://127.0.0.1:${address.port}/`;
  browser = await chromium.launch();
  for (const scene of scenes) {
    for (const theme of THEMES) {
      const context = await browser.newContext({
        viewport: { width: scene.width ?? WIDE, height: 800 }, deviceScaleFactor: 2, colorScheme: theme,
        locale: 'en-US', timezoneId: 'UTC', reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      const problems = [];
      page.on('pageerror', (e) => problems.push(String(e)));
      const query = [`theme=${theme}`, scene.query].filter(Boolean).join('&');
      await page.goto(`${base}?${query}`, { waitUntil: scene.loading ? 'domcontentloaded' : 'networkidle' });
      let stepFailed = null;
      if (scene.loading) await page.locator(LOADING).first().waitFor();
      else {
        await settle(page);
        try {
          for (const step of scene.steps ?? []) await step(page);
        } catch (err) {
          stepFailed = String(err).split('\n')[0];
        }
      }
      const file = path.join(outDir, `app-${scene.name}-${theme}.png`);
      // A fixed dialog blanket covers only the viewport, so a full-page capture of a dialog shows a half-dimmed page.
      await page.screenshot({ path: file, fullPage: !scene.dialog });
      const m = await page.evaluate(measure, BAR);
      const enabledLow = m.low.filter((l) => !l.disabled);
      console.log(`${path.relative(repoRoot, file)}  ${m.width}x${m.height}  low ${enabledLow.length}${m.low.length > enabledLow.length ? ` (+${m.low.length - enabledLow.length} disabled)` : ''}`);
      for (const l of m.low) console.log(`  ${l.disabled ? 'disabled ' : ''}${l.ratio}:1 ${l.fg} on ${l.bg}  "${l.text}"  ${l.where}`);
      for (const c of m.cut) console.log(`  cut off: ${c}`);
      if (m.sideways) console.log('  the page scrolls sideways');
      if (stepFailed) console.log(`  step failed: ${stepFailed.slice(0, 200)}`);
      if (problems.length > 0) console.log(`  page errors: ${problems.join(' | ').slice(0, 400)}`);
      if (enabledLow.length > 0 || m.sideways || problems.length > 0 || stepFailed) failed += 1;
      await context.close();
    }
  }
} finally {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
  rmSync(buildDir, { recursive: true, force: true });
}
if (failed > 0) { console.error(`${failed} capture(s) need a look.`); process.exit(1); }
