// Confluence reads (docs/design.md section 6). Evidence pages are read as plain text, cut to a size
// one evidence check can afford, and URLs are never fetched. asUser() in the resolver, asApp()
// only in jobs a person started.
import { asApp, asUser, route } from '@forge/api';
import type { EvidenceText } from './evidenceText';

export type Caller = 'user' | 'app';

// Why 6,144 bytes (design 6): about 1,500 tokens of page text, enough for a policy's working
// paragraphs while one evidence check stays inside the per-pair token budget in src/ai/budget.ts.
export const TEXT_MAX_BYTES = 6144;

function requester(as: Caller) {
  return as === 'user' ? asUser() : asApp();
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-', hellip: '...',
  lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"', bull: '*', middot: '*', copy: '(c)', reg: '(R)', trade: '(TM)',
};

/** Decodes the entities storage format uses: the named ones above and every numeric one. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return NAMED_ENTITIES[name.toLowerCase()] ?? whole;
  });
}

export function collapseWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Storage format (XHTML) to plain text: tags become word breaks, CDATA keeps its text (code
 * blocks), entities are decoded after the tags are gone, and whitespace collapses to one space.
 */
export function storageToText(storage: string): string {
  const noCdata = storage.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_m, inner: string) => ` ${inner.replace(/</g, '&lt;')} `);
  const noTags = noCdata.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ');
  return collapseWhitespace(decodeEntities(noTags));
}

function utf8Bytes(codePoint: number): number {
  return codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
}

/**
 * Cuts text to at most `maxBytes` of UTF-8 on a word boundary. A single word longer than the
 * limit is cut at the last whole character instead.
 */
export function cutToBytes(text: string, maxBytes = TEXT_MAX_BYTES): string {
  let bytes = 0;
  let end = 0;
  for (const ch of text) {
    const b = utf8Bytes(ch.codePointAt(0)!);
    if (bytes + b > maxBytes) break;
    bytes += b;
    end += ch.length;
  }
  if (end >= text.length) return text;
  const head = text.slice(0, end);
  if (/\s/.test(text[end]!)) return head.trimEnd();
  const lastSpace = head.search(/\s\S*$/);
  return lastSpace > 0 ? head.slice(0, lastSpace).trimEnd() : head;
}

interface PageBody {
  title?: unknown; status?: unknown;
  body?: { storage?: { value?: unknown } };
  labels?: { results?: { name?: unknown }[] };
}

/**
 * One page as evidence text. `include-labels` is added to the design's request because the draft
 * rule reads the label `draft`. Throws on any non-200, so the evidence job marks that pair failed.
 */
export async function getPageText(id: string, as: Caller): Promise<EvidenceText> {
  if (!/^\d{1,20}$/.test(id)) throw new Error('confluence: a page id is digits only');
  const r = await requester(as).requestConfluence(
    route`/wiki/api/v2/pages/${id}?body-format=storage&include-labels=true`,
    { headers: { Accept: 'application/json' } },
  );
  if (r.status !== 200) throw new Error(`confluence: page read failed (status ${r.status})`);
  const page = (await r.json()) as PageBody;
  const storage = typeof page.body?.storage?.value === 'string' ? page.body.storage.value : '';
  return {
    title: typeof page.title === 'string' ? page.title : '',
    status: typeof page.status === 'string' ? page.status : '',
    labels: (page.labels?.results ?? []).map((l) => (typeof l.name === 'string' ? l.name : '')).filter((n) => n !== ''),
    text: cutToBytes(storageToText(storage)),
  };
}

/** Pulls a page id out of what a person pasted: the id itself or a page URL. Null when none. */
export function pageIdFrom(ref: string): string | null {
  const s = ref.trim();
  if (/^\d{1,20}$/.test(s)) return s;
  const m = /[?&]pageId=(\d{1,20})\b/.exec(s) ?? /\/pages\/(\d{1,20})(?:[/?#]|$)/.exec(s);
  return m?.[1] ?? null;
}

/**
 * Whether this site has Confluence (design 6): a 404 or 403 on the cheapest list call means no.
 * Any other failure is unknown, so it returns null and Setup asks again next time.
 */
export async function probeConfluence(as: Caller): Promise<boolean | null> {
  const r = await requester(as).requestConfluence(route`/wiki/api/v2/spaces?limit=1`, { headers: { Accept: 'application/json' } });
  if (r.status === 200) return true;
  if (r.status === 404 || r.status === 403) return false;
  return null;
}

/** Whether a space with this key is on the site (v2 lookup, as the kit's seeder does it); null when unknown. */
export async function spaceExists(key: string, as: Caller): Promise<boolean | null> {
  const r = await requester(as).requestConfluence(route`/wiki/api/v2/spaces?keys=${key}`, { headers: { Accept: 'application/json' } });
  if (r.status !== 200) return null;
  const body = (await r.json().catch(() => null)) as { results?: { key?: unknown }[] } | null;
  return Array.isArray(body?.results) ? body.results.some((s) => s.key === key) : null;
}
