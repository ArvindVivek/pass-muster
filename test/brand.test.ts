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

  it('[ours] the app name never says CMMC', () => {
    expect(BRAND.displayName).not.toMatch(/cmmc/i);
    expect(BRAND.slug).not.toMatch(/cmmc/i);
  });

  it('[ours] every handler named in the manifest is exported from src/index.ts', () => {
    const named = [...manifest.matchAll(/handler: index\.(\w+)/g)].map((m) => m[1]);
    // resolver, trigger, five actions (one function each) and the three kit handlers.
    expect(named.length).toBe(10);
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

  it('[ours] every resolver call has a permission', () => {
    // 17 since the app getJob was deleted: job status comes only from kit.getJob.
    expect(Object.keys(CALL_PERMISSION)).toHaveLength(17);
  });
});
