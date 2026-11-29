// Kill-gate step 3, the paper test (docs/design.md section 7): runs the evidence prompt on the
// 10 paper pairs with a direct Messages API call shaped like the kit's fast tier, applies the
// quote guard, and prints a table. Pass: at most 1 wrong of 10, and no Off topic called On topic.
// Run: ANTHROPIC_API_KEY=... npx tsx scripts/paper-test.ts   (the key is read from the
// environment only and never printed). Exit 0 on pass, 1 on fail, 2 when it could not run.
import { readFileSync } from 'node:fs';
import { requirements } from '../src/engine';
import {
  buildEvidenceUser, EVIDENCE_MAX_OUTPUT_TOKENS, EVIDENCE_MODEL, EVIDENCE_SYSTEM,
} from '../src/ai/prompts/evidence';
import { applyQuoteGuard } from '../src/ai/quoteGuard';
import { parseVerdict, wireSchema, type EvidenceVerdict, type Verdict } from '../src/ai/schema';

interface PaperItem { id: string; reqId: string; evidenceTitle: string; evidenceKind: string; evidenceText: string; label: Verdict }

// The same request the kit's Claude adapter sends for the fast tier (forge-agent-kit
// src/llm/claude.ts buildRequest): structured outputs, low effort, thinking off.
const ENDPOINT = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2023-06-01';
const EFFORT = 'low';
// Why 4: the same parallelism the evidence job uses (design.md section 7).
const CONCURRENCY = 4;
// Why these: Claude Haiku 5.5 list prices, $0.10 in and $0.50 out per million tokens.
const USD_PER_TOKEN_IN = 0.1 / 1e6;
const USD_PER_TOKEN_OUT = 0.5 / 1e6;

type Outcome = { ok: true; v: EvidenceVerdict; tokensIn: number; tokensOut: number } | { ok: false; why: string; tokensIn: number; tokensOut: number };

async function check(item: PaperItem, key: string): Promise<Outcome> {
  const req = requirements().find((r) => r.id === item.reqId);
  if (!req) return { ok: false, why: `unknown requirement ${item.reqId}`, tokensIn: 0, tokensOut: 0 };
  const body = {
    model: EVIDENCE_MODEL,
    max_tokens: EVIDENCE_MAX_OUTPUT_TOKENS,
    system: EVIDENCE_SYSTEM,
    messages: [{ role: 'user', content: buildEvidenceUser({ req, kind: item.evidenceKind, title: item.evidenceTitle, text: item.evidenceText }) }],
    output_config: { effort: EFFORT, format: { type: 'json_schema', schema: wireSchema() } },
    thinking: { type: 'disabled' },
  };
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': API_VERSION },
    body: JSON.stringify(body),
  });
  const reply = (await res.json()) as {
    stop_reason?: string; content?: { type: string; text?: string }[];
    usage?: { input_tokens?: number; output_tokens?: number }; error?: { type?: string; message?: string };
  };
  const tokensIn = reply.usage?.input_tokens ?? 0;
  const tokensOut = reply.usage?.output_tokens ?? 0;
  if (!res.ok) return { ok: false, why: `HTTP ${res.status} ${reply.error?.type ?? ''}`.trim(), tokensIn, tokensOut };
  if (reply.stop_reason === 'refusal') return { ok: false, why: 'refused', tokensIn, tokensOut };
  if (reply.stop_reason === 'max_tokens') return { ok: false, why: 'cut off', tokensIn, tokensOut };
  const text = (reply.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, why: 'not JSON', tokensIn, tokensOut }; }
  const v = parseVerdict(raw);
  if (!v) return { ok: false, why: 'invalid answer', tokensIn, tokensOut };
  return { ok: true, v: applyQuoteGuard(v, item.evidenceText), tokensIn, tokensOut };
}

async function main(): Promise<number> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) { console.error('ANTHROPIC_API_KEY is not set.'); return 2; }
  const items = JSON.parse(readFileSync(new URL('../eval/paper-test-10.json', import.meta.url), 'utf8')) as PaperItem[];
  if (items.length !== 10) { console.error(`Expected 10 paper pairs, found ${items.length}.`); return 2; }

  const results: Outcome[] = new Array<Outcome>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (next < items.length) {
      const i = next++;
      const item = items[i] as PaperItem;
      try { results[i] = await check(item, key); } catch (e) {
        results[i] = { ok: false, why: e instanceof Error ? e.name : 'error', tokensIn: 0, tokensOut: 0 };
      }
    }
  }));

  let wrong = 0, offCalledOn = 0, failed = 0, tin = 0, tout = 0;
  console.log('| id | requirement | label | answer | right | quote |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  items.forEach((item, i) => {
    const r = results[i] as Outcome;
    tin += r.tokensIn; tout += r.tokensOut;
    if (!r.ok) {
      failed++; wrong++;
      console.log(`| ${item.id} | ${item.reqId} | ${item.label} | failed (${r.why}) | no | |`);
      return;
    }
    const right = r.v.verdict === item.label;
    if (!right) wrong++;
    if (item.label === 'off_topic' && r.v.verdict === 'on_topic') offCalledOn++;
    const quote = r.v.quote.length > 60 ? `${r.v.quote.slice(0, 57)}...` : r.v.quote;
    console.log(`| ${item.id} | ${item.reqId} | ${item.label} | ${r.v.verdict} | ${right ? 'yes' : 'no'} | ${quote.replace(/\|/g, '/')} |`);
  });
  const cost = tin * USD_PER_TOKEN_IN + tout * USD_PER_TOKEN_OUT;
  const pass = wrong <= 1 && offCalledOn === 0;
  console.log(`\nWrong: ${wrong} of 10 (${failed} failed calls). Off topic called On topic: ${offCalledOn}.`);
  console.log(`Model ${EVIDENCE_MODEL}, ${tin} tokens in, ${tout} out, about $${cost.toFixed(4)}.`);
  console.log(pass ? 'PASS' : 'FAIL');
  return pass ? 0 : 1;
}

main().then((code) => { process.exitCode = code; }, (e: unknown) => { console.error(e instanceof Error ? e.message : 'paper test failed'); process.exitCode = 2; });
