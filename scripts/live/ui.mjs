// Live-check driver: opens Pass Muster on the build site in the owner's signed-in browser
// profile and runs a list of steps inside the app's iframe.
// Usage: node scripts/live/ui.mjs <outDir> '<json steps>' [dark]
// Steps: {"click":"text"} {"clickRole":["button","name"]} {"wait":ms} {"waitText":"text"}
//        {"shot":"name"} {"text":1} {"goto":"url"} {"fill":["label","value"]}
//        {"download":"button name"} saves the file to outDir; {"evalFrame":"js expression"} logs its value
// Run with /opt/homebrew/opt/node@26/bin/node (Playwright lives in the browser tools folder).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openCopy, BUILD_SITE } from '/Users/arvind/Documents/Hackathons/Codegeist 2026/codegeist-2026/tools/browser/profile.mjs';

// PM_SITE=https://<other>.atlassian.net points the driver at another site with the app installed.
// PM_ENV=production opens the production install (the judge link installs production).
const ENV_IDS = { development: 'f7a2f881-4bc4-473f-803a-560c2a8e9bfc', production: '58dcf1f0-7cd0-4901-a424-63622a998606' };
const APP_URL = `${process.env.PM_SITE ?? BUILD_SITE}/jira/apps/37311162-e7c1-46d8-8efb-522b88da66f1/${ENV_IDS[process.env.PM_ENV ?? 'development']}`;
const [outDir, stepsJson = '[]', scheme = 'light'] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const steps = JSON.parse(stepsJson);

const ctx = await openCopy({ headless: true, colorScheme: scheme === 'dark' ? 'dark' : 'light' });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('[page error]', m.text().slice(0, 300)); });

async function appFrame(timeout = 60000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const f of page.frames()) {
      if (/atlassian-dev\.net|forge/.test(f.url()) && f !== page.mainFrame()) {
        const has = await f.locator('body').count().catch(() => 0);
        if (has) return f;
      }
    }
    await page.waitForTimeout(500);
  }
  throw new Error('app frame not found');
}

try {
  await page.goto(APP_URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  let frame = await appFrame();
  for (const s of steps) {
    if (s.goto) { await page.goto(s.goto, { waitUntil: 'domcontentloaded' }); frame = await appFrame(); }
    else if (s.click) await frame.getByText(s.click, { exact: s.exact ?? false }).first().click({ timeout: 30000 });
    else if (s.clickRole) await frame.getByRole(s.clickRole[0], { name: s.clickRole[1], exact: s.exact ?? false }).nth(s.nth ?? 0).click({ timeout: 30000 });
    else if (s.fill) await frame.getByLabel(s.fill[0]).first().fill(s.fill[1]);
    else if (s.press) await page.keyboard.press(s.press);
    else if (s.type) await page.keyboard.type(s.type);
    else if (s.wait)await page.waitForTimeout(s.wait);
    else if (s.waitText) await frame.getByText(s.waitText).first().waitFor({ timeout: s.timeout ?? 120000 });
    else if (s.download) {
      const [dl] = await Promise.all([
        page.waitForEvent('download', { timeout: 20000 }),
        frame.getByRole('button', { name: s.download }).first().click(),
      ]);
      await dl.saveAs(join(outDir, dl.suggestedFilename()));
      console.log('downloaded', dl.suggestedFilename());
    } else if (s.evalFrame) console.log('eval:', JSON.stringify(await frame.evaluate(s.evalFrame)).slice(0, 500));
    else if (s.shot)await page.screenshot({ path: join(outDir, `${s.shot}.png`), fullPage: false });
    else if (s.text) {
      const t = await frame.locator('body').innerText();
      writeFileSync(join(outDir, `${s.name ?? 'text'}.txt`), t);
      console.log(t.slice(0, s.max ?? 3000));
    }
    console.log('ok', JSON.stringify(s).slice(0, 80));
  }
} catch (e) {
  console.log('STEP FAILED:', e.message.split('\n')[0]);
  await page.screenshot({ path: join(outDir, 'failure.png') }).catch(() => {});
} finally {
  await ctx.close();
}
