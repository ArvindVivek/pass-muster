// Fake @forge/api (ours, A2): asUser() and asApp() with requestJira and requestConfluence, the
// real route`` tag (so path checks and query encoding match production), getAppContext(), a
// scripted response table and a record of every call.
//
// Use in a test file:
//   vi.mock('@forge/api', async () => (await import('../kit-fakes/api')).apiModule());
//   import { fakeApi } from '../kit-fakes/api';
//   beforeEach(() => fakeApi.reset());
//
//   fakeApi.on('GET', '/rest/api/3/issue/SECFIX-1', { status: 200, body: {...} });   // exact path and query
//   fakeApi.on('GET', /^\/wiki\/api\/v2\/pages\/\d+/, (call) => ({ status: 200, body: {...} }));
//   fakeApi.calls        // every request in order: { as, product, method, path, body }
//
// The newest matching rule wins. A request no rule matches gets a 404 with an empty body, so a
// test that forgets a rule fails on the assertion, not on a crash.
import { route } from '@forge/api/out/safeUrl';

export type FakeAs = 'user' | 'app';
export type FakeProduct = 'jira' | 'confluence';

export interface FakeCall { as: FakeAs; product: FakeProduct; method: string; path: string; body: unknown }
export interface FakeReply { status: number; body?: unknown }
type Reply = FakeReply | ((call: FakeCall) => FakeReply);
interface Rule { method: string; match: string | RegExp; product: FakeProduct | null; as: FakeAs | null; reply: Reply }

export const FAKE_APP_ID = 'fake-app-id';
export const FAKE_INSTALL_ID = 'fake-install-id';

function response(r: FakeReply): Response {
  const text = r.body === undefined ? '' : typeof r.body === 'string' ? r.body : JSON.stringify(r.body);
  return {
    status: r.status,
    ok: r.status >= 200 && r.status < 300,
    statusText: String(r.status),
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => (text === '' ? {} : JSON.parse(text)),
    text: async () => text,
  } as unknown as Response;
}

export class FakeApi {
  calls: FakeCall[] = [];
  rules: Rule[] = [];
  installId = FAKE_INSTALL_ID;

  reset(): void {
    this.calls = [];
    this.rules = [];
    this.installId = FAKE_INSTALL_ID;
  }

  /** Script a reply. `opts` narrows the rule to one product or one identity. */
  on(method: string, match: string | RegExp, reply: Reply, opts?: { product?: FakeProduct; as?: FakeAs }): void {
    this.rules.unshift({ method: method.toUpperCase(), match, product: opts?.product ?? null, as: opts?.as ?? null, reply });
  }

  callsTo(match: string | RegExp): FakeCall[] {
    return this.calls.filter((c) => matches(match, c.path));
  }

  async request(as: FakeAs, product: FakeProduct, path: { value: string } | string, init?: RequestInit): Promise<Response> {
    const p = typeof path === 'string' ? path : path.value;
    const method = (init?.method ?? 'GET').toUpperCase();
    let body: unknown = init?.body ?? null;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { /* keep the raw string */ }
    }
    const call: FakeCall = { as, product, method, path: p, body };
    this.calls.push(call);
    const rule = this.rules.find((r) => r.method === method && (r.product === null || r.product === product)
      && (r.as === null || r.as === as) && matches(r.match, p));
    if (!rule) return response({ status: 404, body: {} });
    return response(typeof rule.reply === 'function' ? rule.reply(call) : rule.reply);
  }
}

function matches(match: string | RegExp, path: string): boolean {
  return typeof match === 'string' ? match === path : match.test(path);
}

export const fakeApi = new FakeApi();

function requester(as: FakeAs) {
  return {
    requestJira: (path: { value: string }, init?: RequestInit) => fakeApi.request(as, 'jira', path, init),
    requestConfluence: (path: { value: string }, init?: RequestInit) => fakeApi.request(as, 'confluence', path, init),
  };
}

export function apiModule() {
  const asUser = () => requester('user');
  const asApp = () => requester('app');
  const getAppContext = () => ({
    appAri: { appId: FAKE_APP_ID, toString: () => `ari:cloud:ecosystem::app/${FAKE_APP_ID}` },
    installationAri: { installationId: fakeApi.installId },
    environmentAri: { environmentId: 'fake-env' },
    environmentType: 'DEVELOPMENT',
    invocationId: 'fake-invocation',
  });
  const api = { asUser, asApp, getAppContext };
  return { default: api, ...api, route };
}
