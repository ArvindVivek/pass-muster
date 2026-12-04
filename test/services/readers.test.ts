// The evidence text readers (docs/design.md section 6): Confluence storage format and Jira ADF
// to plain text, cut at 6,144 bytes, read through a faked @forge/api as the user or the app.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@forge/api', async () => (await import('../../src/kit/testing/api')).apiModule());

import { fakeApi } from '../../src/kit/testing/api';
import {
  cutToBytes, decodeEntities, getPageText, pageIdFrom, probeConfluence, spaceExists, storageToText, TEXT_MAX_BYTES,
} from '../../src/services/confluence';
import { adfToText, getIssueState, getIssueText, issueKeyFrom, searchIssueStates } from '../../src/services/jira';
import { evidenceFetchers, isDraft } from '../../src/services/evidenceText';
import { toStorageFormat } from '../../src/seed/evidenceTexts';

const bytes = (s: string): number => new TextEncoder().encode(s).length;

beforeEach(() => fakeApi.reset());

describe('Confluence storage format to text', () => {
  it('[design 6] strips tags and comments, decodes entities, keeps CDATA text and collapses whitespace', () => {
    const storage = '<h1>Access&nbsp;policy</h1><!-- hidden --><p>Only &quot;staff&quot; &amp; guests&#39; badges &#x2014; open</p>'
      + '<ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[x < y]]></ac:plain-text-body></ac:structured-macro>\n\n<p>  End  </p>';
    expect(storageToText(storage)).toBe('Access policy Only "staff" & guests\' badges — open x < y End');
  });

  it('[ours] decodes numeric entities and leaves unknown ones as they are', () => {
    expect(decodeEntities('&#65;&#x42;&bogus;')).toBe('AB&bogus;');
  });

  it('[ours] the seed pages come back as their own text', () => {
    const text = 'First paragraph with <angle> & amp.\n\nSecond paragraph.';
    expect(storageToText(toStorageFormat(text))).toBe('First paragraph with <angle> & amp. Second paragraph.');
  });
});

describe('the 6,144-byte cut', () => {
  it('[design 6] cuts long text to at most 6,144 UTF-8 bytes, on a word boundary', () => {
    const long = 'word '.repeat(3000);
    const cut = cutToBytes(long);
    expect(bytes(cut)).toBeLessThanOrEqual(TEXT_MAX_BYTES);
    expect(bytes(cut)).toBeGreaterThan(TEXT_MAX_BYTES - 10);
    expect(cut.endsWith('word')).toBe(true);
  });

  it('[ours] counts bytes, not characters, and never splits a multi-byte character', () => {
    const cut = cutToBytes('é'.repeat(5000));
    expect(bytes(cut)).toBeLessThanOrEqual(TEXT_MAX_BYTES);
    expect(cut).toBe('é'.repeat(TEXT_MAX_BYTES / 2));
  });

  it('[ours] leaves short text alone', () => {
    expect(cutToBytes('short text')).toBe('short text');
  });
});

describe('getPageText', () => {
  it('[design 6] reads the page in storage format as the caller, with its labels and status', async () => {
    fakeApi.on('GET', /^\/wiki\/api\/v2\/pages\/123\?/, () => ({
      status: 200,
      body: {
        title: 'DRAFT Access policy', status: 'current',
        labels: { results: [{ name: 'policy' }] },
        body: { storage: { value: `<p>${'x '.repeat(4000)}</p>` } },
      },
    }));
    const page = await getPageText('123', 'user');
    expect(page.title).toBe('DRAFT Access policy');
    expect(page.status).toBe('current');
    expect(page.labels).toEqual(['policy']);
    expect(bytes(page.text)).toBeLessThanOrEqual(TEXT_MAX_BYTES);
    const [call] = fakeApi.find('GET', /^\/wiki\/api\/v2\/pages\/123/);
    expect(call!.as).toBe('user');
    expect(call!.product).toBe('confluence');
    expect(call!.path).toContain('body-format=storage');
  });

  it('[ours] rejects an id that is not a page number, before any call', async () => {
    await expect(getPageText('12/../34', 'user')).rejects.toThrow();
    expect(fakeApi.requests).toHaveLength(0);
  });

  it('[ours] a page the caller cannot open throws', async () => {
    fakeApi.on('GET', /^\/wiki\/api\/v2\/pages\//, () => ({ status: 403, body: {} }));
    await expect(getPageText('9', 'user')).rejects.toThrow();
  });

  it('[ours] page ids come from a number, a pageId= link or a /pages/ link', () => {
    expect(pageIdFrom('42')).toBe('42');
    expect(pageIdFrom('https://x.atlassian.net/wiki/pages/viewpage.action?pageId=77')).toBe('77');
    expect(pageIdFrom('https://x.atlassian.net/wiki/spaces/SECEV/pages/88/Access+policy')).toBe('88');
    expect(pageIdFrom('no page here')).toBeNull();
  });

  it('[design 6] the Confluence probe: 200 yes, 404 or 403 no, anything else unknown', async () => {
    const spaces = /^\/wiki\/api\/v2\/spaces\?limit=1$/;
    fakeApi.on('GET', spaces, () => ({ status: 200, body: { results: [] } }));
    expect(await probeConfluence('app')).toBe(true);
    fakeApi.on('GET', spaces, () => ({ status: 404 }));
    expect(await probeConfluence('app')).toBe(false);
    fakeApi.on('GET', spaces, () => ({ status: 403 }));
    expect(await probeConfluence('app')).toBe(false);
    fakeApi.on('GET', spaces, () => ({ status: 500 }));
    expect(await probeConfluence('app')).toBeNull();
  });

  it('[ours] finds a space left from an earlier install by its key, and says null when it cannot tell', async () => {
    const lookup = /^\/wiki\/api\/v2\/spaces\?keys=SECEV$/;
    fakeApi.on('GET', lookup, () => ({ status: 200, body: { results: [{ key: 'SECEV' }] } }));
    expect(await spaceExists('SECEV', 'app')).toBe(true);
    fakeApi.on('GET', lookup, () => ({ status: 200, body: { results: [] } }));
    expect(await spaceExists('SECEV', 'app')).toBe(false);
    fakeApi.on('GET', lookup, () => ({ status: 403 }));
    expect(await spaceExists('SECEV', 'app')).toBeNull();
  });
});

describe('Jira ADF to text', () => {
  const adf = {
    type: 'doc', version: 1,
    content: [
      { type: 'heading', content: [{ type: 'text', text: 'Badge policy' }] },
      { type: 'paragraph', content: [
        // Inline nodes join as they are (ADF keeps spaces inside text nodes); a hard break is a space.
        { type: 'text', text: 'Ask ' }, { type: 'mention', attrs: { text: '@Pat' } }, { type: 'text', text: ' first.' },
        { type: 'hardBreak' }, { type: 'emoji', attrs: { shortName: ':smile:' } }, { type: 'text', text: 'See ' },
        { type: 'inlineCard', attrs: { url: 'https://example.com/x' } },
      ] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One' }] }] }] },
    ],
  };

  it('[design 6] flattens headings, paragraphs, lists, mentions and cards; drops emoji', () => {
    expect(adfToText(adf)).toBe('Badge policy Ask @Pat first. See https://example.com/x One');
  });

  it('[ours] a plain string passes through and junk reads as empty', () => {
    expect(adfToText('plain  text')).toBe('plain text');
    expect(adfToText(null)).toBe('');
    expect(adfToText({ type: 'doc', content: 'nope' })).toBe('');
  });

  it('[design 6] getIssueText reads summary, description, labels and status', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\/SECEV-3\?/, () => ({
      status: 200,
      body: { key: 'SECEV-3', fields: { summary: 'Badge policy', description: adf, labels: ['draft'], status: { name: 'To Do' } } },
    }));
    const t = await getIssueText('SECEV-3', 'app');
    expect(t).toMatchObject({ title: 'Badge policy', status: 'To Do', labels: ['draft'] });
    expect(t.text).toContain('Badge policy Ask @Pat');
    expect(fakeApi.find('GET', /SECEV-3/)[0]!.as).toBe('app');
  });

  it('[ours] work item keys come from a key or a /browse/ link', () => {
    expect(issueKeyFrom('secfix-12')).toBe('SECFIX-12');
    expect(issueKeyFrom('https://x.atlassian.net/browse/SECFIX-9?focus=1')).toBe('SECFIX-9');
    expect(issueKeyFrom('not a key')).toBeNull();
  });
});

describe('the draft flag', () => {
  const base = { title: 'Access policy', status: 'current', labels: [] as string[], text: '' };

  it('[design 6] a draft status, a DRAFT title or a draft label each mark a draft', () => {
    expect(isDraft(base)).toBe(false);
    expect(isDraft({ ...base, status: 'draft' })).toBe(true);
    expect(isDraft({ ...base, title: 'DRAFT Access policy' })).toBe(true);
    expect(isDraft({ ...base, labels: ['Draft'] })).toBe(true);
  });

  it('[ours] a Jira status is never a draft by itself', () => {
    expect(isDraft({ ...base, status: 'To Do' }, 'jira_issue')).toBe(false);
  });

  it('[ours] the real fetchers read with the caller given', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\//, () => ({ status: 200, body: { fields: { summary: 'S', labels: [], status: { name: 'Done' } } } }));
    fakeApi.on('GET', /^\/wiki\/api\/v2\/pages\//, () => ({ status: 200, body: { title: 'P', status: 'current', body: { storage: { value: '<p>x</p>' } } } }));
    const f = evidenceFetchers('app');
    expect((await f.getIssueText('A-1')).title).toBe('S');
    expect((await f.getPageText('5')).text).toBe('x');
    expect(fakeApi.requests.every((c) => c.as === 'app')).toBe(true);
  });
});

describe('Jira work item state', () => {
  it('[design 6] statusCategory done means done; owner and due date come along', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\/SECFIX-41\?/, () => ({
      status: 200,
      body: { key: 'SECFIX-41', fields: { status: { statusCategory: { key: 'done' } }, assignee: { accountId: 'acc-9' }, duedate: '2026-12-20' } },
    }));
    expect(await getIssueState('SECFIX-41', 'app')).toEqual({ key: 'SECFIX-41', done: true, ownerAccountId: 'acc-9', dueDate: '2026-12-20' });
  });

  it('[ours] a work item that is gone reads as null', async () => {
    fakeApi.on('GET', /^\/rest\/api\/3\/issue\/SECFIX-404\?/, () => ({ status: 404 }));
    expect(await getIssueState('SECFIX-404', 'app')).toBeNull();
  });

  it('[design 2] one JQL search for the keys, following nextPageToken', async () => {
    let page = 0;
    fakeApi.on('POST', '/rest/api/3/search/jql', (call) => {
      page++;
      const body = call.body as { jql: string; nextPageToken?: string };
      if (page === 1) {
        expect(body.jql).toBe('key in (SECFIX-41, SECFIX-42)');
        return { status: 200, body: { issues: [{ key: 'SECFIX-41', fields: { status: { statusCategory: { key: 'indeterminate' } } } }], nextPageToken: 't2' } };
      }
      expect(body.nextPageToken).toBe('t2');
      return { status: 200, body: { issues: [{ key: 'SECFIX-42', fields: { status: { statusCategory: { key: 'done' } } } }] } };
    });
    const states = await searchIssueStates(['SECFIX-41', 'SECFIX-42', 'bad key'], 'user');
    expect(states.map((s) => [s.key, s.done])).toEqual([['SECFIX-41', false], ['SECFIX-42', true]]);
    expect(fakeApi.requests.every((c) => c.as === 'user')).toBe(true);
  });
});
