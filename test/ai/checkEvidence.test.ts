// checkEvidence (docs/design.md section 7): the request it sends through the kit, the quote guard
// on the answer, and the kit cache, run through the real getLlm on the Forge LLM fakes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LlmProvider, LlmRequest, LlmResult } from '../../src/kit/types';

vi.mock('@forge/llm', async () => (await import('../../src/kit/testing/llm')).llmModule());
vi.mock('@forge/kvs', async () => (await import('../../src/kit/testing/kvs')).kvsModule());
vi.mock('@forge/sql', async () => (await import('../../src/kit/testing/sql')).sqlModule());
vi.mock('@forge/api', () => ({
  default: {},
  getAppContext: () => ({ installationAri: { installationId: 'install-test' } }),
  asUser: vi.fn(),
  asApp: vi.fn(),
  route: vi.fn(),
  fetch: vi.fn(),
}));
// The real kit, with getLlm wrapped so a test can hand in a fake provider for one call.
vi.mock('../../src/kit', async (importOriginal) => {
  const real = await importOriginal<{ getLlm: () => LlmProvider }>();
  return { ...real, getLlm: vi.fn(real.getLlm) };
});

import { checkEvidence, EVIDENCE_JOB } from '../../src/ai/checkEvidence';
import { EVIDENCE_MAX_OUTPUT_TOKENS, evidenceInputHash } from '../../src/ai/prompts/evidence';
import { NO_QUOTE_REASON } from '../../src/ai/quoteGuard';
import { EVIDENCE_SCHEMA } from '../../src/ai/schema';
import { getLlm } from '../../src/kit';
import { fakeKvs } from '../../src/kit/testing/kvs';
import { fakeLlm } from '../../src/kit/testing/llm';
import { fakeSql } from '../../src/kit/testing/sql';

const req = { id: 'SC.L2-3.13.16', shortName: 'Data at Rest', statement: 'Protect the confidentiality of CUI at rest.' };
const TEXT = 'Every laptop uses BitLocker. The IT lead checks recovery keys each quarter.';
const input = { req, title: 'Encryption standard', kind: 'confluence', text: TEXT };
const usage = { provider: 'claude' as const, model: 'm', tokensIn: 10, tokensOut: 5, costUsd: 0, cached: false, ms: 1 };

/** A provider that answers once with `result` and records the request. */
function fakeProvider(result: LlmResult<unknown>): { provider: LlmProvider; calls: LlmRequest[] } {
  const calls: LlmRequest[] = [];
  return {
    calls,
    provider: { generateJSON: async <T>(r: LlmRequest) => { calls.push(r); return result as LlmResult<T>; } },
  };
}

function useProvider(result: LlmResult<unknown>): LlmRequest[] {
  const f = fakeProvider(result);
  vi.mocked(getLlm).mockReturnValueOnce(f.provider);
  return f.calls;
}

describe('checkEvidence', () => {
  it('[design 7] sends co.evidence on the fast tier, 400 tokens, keyed by the input hash', async () => {
    const calls = useProvider({ ok: true, data: { verdict: 'on_topic', quote: 'Every laptop uses BitLocker.', reason: 'Names the tool.' }, usage });
    await checkEvidence(input);
    expect(calls).toHaveLength(1);
    const r = calls[0] as LlmRequest;
    expect(r.job).toBe('co.evidence');
    expect(EVIDENCE_JOB).toBe('co.evidence');
    expect(r.tier).toBe('fast');
    expect(r.maxOutputTokens).toBe(400);
    expect(EVIDENCE_MAX_OUTPUT_TOKENS).toBe(400);
    expect(r.schema).toBe(EVIDENCE_SCHEMA);
    expect(r.cacheKey).toBe(evidenceInputHash(req.id, TEXT));
    expect(r.user).toContain(TEXT);
  });

  it('[design 7] a real quote keeps the verdict', async () => {
    useProvider({ ok: true, data: { verdict: 'partly', quote: 'The IT lead checks recovery keys each quarter.', reason: 'Only keys.' }, usage });
    const res = await checkEvidence(input);
    expect(res).toEqual({ ok: true, usage, data: { verdict: 'partly', quote: 'The IT lead checks recovery keys each quarter.', reason: 'Only keys.' } });
  });

  it('[design 7] the guard overrides a fabricated quote to off_topic', async () => {
    useProvider({ ok: true, data: { verdict: 'on_topic', quote: 'All CUI is encrypted with FIPS modules.', reason: 'Says it.' }, usage });
    const res = await checkEvidence(input);
    expect(res.ok && res.data).toEqual({ verdict: 'off_topic', quote: '', reason: NO_QUOTE_REASON });
  });

  it('[ours] an answer that breaks the contract is invalid_output', async () => {
    useProvider({ ok: true, data: { verdict: 'on_topic', quote: 'x', reason: '' }, usage });
    expect(await checkEvidence(input)).toEqual({ ok: false, reason: 'invalid_output' });
  });

  it('[design 7] a failed call passes its reason through', async () => {
    for (const reason of ['refused', 'cap_reached', 'timeout', 'provider_error', 'ai_off'] as const) {
      useProvider({ ok: false, reason });
      expect(await checkEvidence(input)).toEqual({ ok: false, reason });
    }
  });
});

describe('checkEvidence through the real kit', () => {
  const env = { ...process.env };
  beforeEach(() => {
    fakeLlm.reset();
    fakeKvs.reset();
    fakeSql.reset();
    process.env.LLM_PROVIDER = 'forge-llm';
  });
  afterEach(() => {
    process.env = { ...env };
  });

  const answer = (data: unknown) => ({
    choices: [{
      finish_reason: 'tool_calls',
      message: { role: 'assistant' as const, tool_calls: [{ type: 'function', function: { name: 'answer', arguments: JSON.stringify(data) } }] },
    }],
    usage: { input_tokens: 100, output_tokens: 20 },
  });

  it('[design 7] a cache hit returns the stored answer and makes no call', async () => {
    fakeLlm.reply(answer({ verdict: 'on_topic', quote: 'Every laptop uses BitLocker.', reason: 'Names the tool.' }));
    const first = await checkEvidence(input);
    expect(first.ok).toBe(true);
    expect(fakeLlm.calls).toHaveLength(1);

    const second = await checkEvidence(input);
    expect(fakeLlm.calls).toHaveLength(1);
    expect(second.ok && second.data).toEqual(first.ok && first.data);
    expect(second.ok && second.usage.cached).toBe(true);
  });

  it('[design 7] edited text misses the cache and makes a new call', async () => {
    fakeLlm.reply(answer({ verdict: 'on_topic', quote: 'Every laptop uses BitLocker.', reason: 'Names the tool.' }));
    fakeLlm.reply(answer({ verdict: 'off_topic', quote: '', reason: 'About desks.' }));
    await checkEvidence(input);
    const res = await checkEvidence({ ...input, text: 'Desks move in March.' });
    expect(fakeLlm.calls).toHaveLength(2);
    expect(res.ok && res.data.verdict).toBe('off_topic');
  });
});
