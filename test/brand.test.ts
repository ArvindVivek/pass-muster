import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { DAILY_TOKEN_CAP } from '../src/ai/budget';
import { BRAND } from '../src/brand';
import { CALL_PERMISSION } from '../src/contracts';
import * as handlers from '../src/index';
import { appConfig, installTrigger, jobConsumer, reaperTrigger } from '../src/kit';
import { readEnv } from '../src/kit/config';
import { registeredMigrations } from '../src/kit/sql/migrations';
import { APP_MIGRATIONS } from '../src/store/schema';

const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');

describe('brand and manifest', () => {
  it('[ours] the manifest page title, agent name and MCP name equal BRAND.displayName', () => {
    expect(manifest).toMatch(new RegExp(`key: co-home\\n\\s+title: ${BRAND.displayName}\\n`));
    expect(manifest).toMatch(new RegExp(`key: pass-muster-agent\\n\\s+name: ${BRAND.displayName}\\n`));
    expect(manifest).toMatch(new RegExp(`key: co-mcp\\n\\s+name: ${BRAND.displayName}\\n`));
  });

  it('[ours] the in-app title is hidden from sight only, since Jira already shows the page title', () => {
    const app = readFileSync(new URL('../static/co-home/src/App.tsx', import.meta.url), 'utf8');
    const css = readFileSync(new URL('../static/co-home/src/app.css', import.meta.url), 'utf8');
    const shell = readFileSync(new URL('../src/kit/ui/AppShell.tsx', import.meta.url), 'utf8');
    // The kit's hideTitle (v0.2.3) draws no title, and the title still names the page for screen readers.
    expect(app).toMatch(/<AppShell[^>]*\bhideTitle\b[^>]*title=\{BRAND\.displayName\}/);
    expect(shell).toMatch(/aria-label=\{hideTitle \? title : undefined\}|aria-label=\{[^}]*hideTitle[^}]*\}/);
    // No CSS hack is left over from before the kit had the option.
    expect(css).not.toMatch(/data-kit-compact/);
  });

  it('[ours] Jira is required and Confluence optional, so both share one installation and one storage', () => {
    expect(manifest).toMatch(/\n {2}compatibility:\n {4}jira:\n {6}required: true\n {4}confluence:\n {6}required: false\n/);
  });

  it('[ours] the app name never says CMMC', () => {
    expect(BRAND.displayName).not.toMatch(/cmmc/i);
    expect(BRAND.slug).not.toMatch(/cmmc/i);
  });

  it('[ours] every handler named in the manifest is exported from src/index.ts', () => {
    const named = [...manifest.matchAll(/handler: index\.(\w+)/g)].map((m) => m[1]);
    // resolver, trigger, five actions (one function each), the three kit handlers and the
    // weekly personal data report.
    expect(named.length).toBe(11);
    for (const name of named) expect(typeof (handlers as Record<string, unknown>)[name!]).toBe('function');
  });

  it('[ours] the kit handlers are the kit\'s own, and loading src/index.ts registers our tables', () => {
    expect(handlers.kitJobConsumer).toBe(jobConsumer);
    expect(handlers.kitReaper).toBe(reaperTrigger);
    expect(handlers.kitInstall).toBe(installTrigger);
    expect(registeredMigrations()).toEqual(APP_MIGRATIONS);
  });

  it('[design 12] loading src/index.ts gives the kit our daily cap and our name', () => {
    expect(appConfig()).toMatchObject({ dailyTokens: DAILY_TOKEN_CAP, appName: BRAND.displayName });
    expect(readEnv({}).dailyTokensPerInstall).toBe(220_000);
  });

  it('[ours] the manifest declares the llm module and the kit job queue from day one', () => {
    expect(manifest).toMatch(/\n {2}llm:\n/);
    expect(manifest).toMatch(/queue: kit-jobs/);
    expect(manifest).toMatch(/interval: fiveMinute/);
  });

  it('[C20] the weekly personal data report is wired: scope, its own trigger key, and the handler', () => {
    expect(manifest).toMatch(/\n {4}- report:personal-data\n/);
    expect(manifest).toMatch(/- key: kit-personal-data-trigger\n\s+function: kit-personal-data\n\s+interval: week\n/);
    expect(manifest).toMatch(/- key: kit-personal-data\n\s+handler: index\.personalData\n/);
    expect(typeof handlers.personalData).toBe('function');
  });

  it('[ours] every resolver call has a permission', () => {
    // 17 since the app getJob was deleted: job status comes only from kit.getJob.
    expect(Object.keys(CALL_PERMISSION)).toHaveLength(17);
  });
});
