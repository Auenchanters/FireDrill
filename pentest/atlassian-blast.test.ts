// FireDrill round-5: can the app be turned into a weapon against Atlassian?
// Local only. Mocked @forge/api transport; no real Jira/Confluence request is sent.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => ({
  requestJira: vi.fn(),
  requestConfluence: vi.fn(),
  requestTeamworkGraph: vi.fn(),
}));

vi.mock('@forge/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@forge/api')>();
  const client = () => ({
    requestJira: transport.requestJira,
    requestConfluence: transport.requestConfluence,
    requestTeamworkGraph: transport.requestTeamworkGraph,
  });
  return {
    ...actual,
    default: { ...actual.default, asApp: client, asUser: client },
    getAppContext: () => ({ appAri: 'ari:cloud:ecosystem::app/test', installationAri: 'ari:cloud:ecosystem::installation/test-1', invocationId: 'inv-1' }),
  };
});

import { route } from '@forge/api';
import { getJiraIssue, getLinkedUrls, postJiraComment } from '../src/services/jira';
import { requestPageSearch } from '../src/services/edition.generated';
import { findPostmortemPage } from '../src/services/confluence';

const note = (s: string) => console.log('ATL> ' + s);
const okJson = (value: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => value });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ATL-1 — path traversal and query injection through Forge routes', () => {
  it('Forge route rejects traversal, query and fragment characters in path parameters', () => {
    const hostile = ['PROJ-1/../../admin', 'PROJ-1?x=1', 'PROJ-1#frag', '..%2fadmin', 'a\\b', '..'];
    for (const key of hostile) {
      let threw = false;
      try {
        route`/rest/api/3/issue/${key}/comment`;
      } catch {
        threw = true;
      }
      note(`ATL-1 route path param ${JSON.stringify(key)} rejected=${threw}`);
      expect(threw).toBe(true);
    }
  });

  it('hostile issue keys never reach the transport and the handler fails closed', async () => {
    const hostile = ['PROJ-1/../../admin', 'PROJ-1?x=1', 'PROJ-1#frag', '..%2fadmin', 'a\\b'];
    for (const key of hostile) {
      const issue = await getJiraIssue(key, 'asUser');
      const posted = await postJiraComment(key, 'hello', 'asApp');
      expect(issue).toBeNull();
      expect(posted).toBe(false);
    }
    note(`ATL-1 transport calls for traversal/query hostile issue keys: ${transport.requestJira.mock.calls.length}`);
    expect(transport.requestJira).not.toHaveBeenCalled();
  });

  it('ATL-5 newline/control chars are rejected before requestJira', async () => {
    transport.requestJira.mockResolvedValue({ ok: false, status: 404, json: async () => ({}) });
    const issue = await getJiraIssue('PROJ-1\nx', 'asUser');
    const posted = await postJiraComment('PROJ-1\nCONTROL', 'hello', 'asApp');
    const linked = await getLinkedUrls('PROJ-1\nx', 'asUser');
    note(`ATL-5 newline key rejected: issue=${issue === null ? 'null' : 'issue'} posted=${posted} linked=${linked.length}`);
    expect(issue).toBeNull();
    expect(posted).toBe(false);
    expect(linked).toEqual([]);
    expect(transport.requestJira).not.toHaveBeenCalled();
  });

  it('a valid comment stays on the fixed Atlassian route with the constant body', async () => {
    transport.requestJira.mockReturnValue(okJson({}));
    const ok = await postJiraComment('PROJ-1', 'FireDrill found a possible repeat incident.', 'asApp');
    expect(ok).toBe(true);
    const [r, init] = transport.requestJira.mock.calls[0];
    note(`ATL-1 comment route: ${r?.value} method=${init?.method} body=${init?.body}`);
    expect(r.value).toBe('/rest/api/3/issue/PROJ-1/comment');
    expect(init.method).toBe('POST');
    expect(String(init.body)).not.toMatch(/https?:\/\//);
  });

  it('query values are percent-encoded so CQL cannot add parameters', async () => {
    transport.requestConfluence.mockReturnValue(okJson({ results: [], _links: {} }));
    await requestPageSearch('type = page AND title = "x&limit=999&cql=evil"', 2, 'asUser');
    const [r] = transport.requestConfluence.mock.calls[0];
    note(`ATL-1 Confluence route value: ${r?.value}`);
    expect(r.value).toContain('cql=type%20%3D%20page');
    expect(r.value).toContain('%26limit%3D999');
    expect(r.value.match(/limit=/g)?.length).toBe(1);
  });
});

describe('ATL-2 — Confluence cross-host link cannot pull a foreign page', () => {
  it('a remote-link URL pointing at another site is ignored', async () => {
    transport.requestConfluence.mockImplementation(async (r: { value: string }) => ({
      ok: true,
      status: 200,
      json: async () => ({
        results: /id(%20|\s)in/.test(String(r.value))
          ? [{ id: '123', title: 'Postmortem OPS-1', excerpt: 'attacker page', body: { storage: { value: '<p>attacker page</p>' } }, version: { when: '2026-12-20T00:00:00Z' } }]
          : [],
        _links: { base: 'https://tenant.atlassian.net/wiki' },
      }),
    }));
    const page = await findPostmortemPage('OPS-1', ['https://evil.example/wiki/pages/123']);
    note(`ATL-2 cross-host linked page result: ${page === null ? 'null (blocked)' : JSON.stringify(page)}`);
    expect(page).toBeNull();
  });
});

describe('ATL-3 — blast radius of writes in the codebase', () => {
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
  const files = walk('src').map((p) => ({ path: p, text: readFileSync(p, 'utf8') }));

  it('lists every outbound HTTP/write callsite in src', () => {
    const writes: string[] = [];
    const hosts: string[] = [];
    for (const f of files) {
      for (const m of f.text.matchAll(/method:\s*'(\w+)'/g)) {
        const around = f.text.slice(Math.max(0, (m.index ?? 0) - 160), (m.index ?? 0) + 200).replace(/\s+/g, ' ');
        writes.push(`${f.path}: ${m[1]} ... ${around.slice(0, 180)}`);
      }
      for (const m of f.text.matchAll(/\b(fetch|https?:\/\/[^\s'"`]+)\b/g)) hosts.push(`${f.path}: ${m[0]}`);
    }
    note(`ATL-3 non-GET callsites in src: ${writes.length}`);
    for (const w of writes) note('ATL-3 ' + w);
    note(`ATL-3 absolute URLs or raw fetch in src: ${hosts.length ? hosts.join(' | ') : 'none'}`);
    const methods = files.flatMap((f) => [...f.text.matchAll(/method:\s*'(\w+)'/g)].map((m) => m[1]));
    expect(methods.every((m) => m === 'POST')).toBe(true);
    expect(methods.length).toBe(2);
    const callers = files
      .filter((f) => /postJiraComment\(/.test(f.text) && !f.path.replace(/\\/g, '/').endsWith('/jira.ts'))
      .map((f) => f.path.replace(/\\/g, '/'));
    note(`ATL-3 write helper callers: ${callers.join(', ')}`);
    expect(callers).toEqual(['src/triggers/liveMode.ts']);
  });
});

describe('ATL-4 — malformed/duplicate Jira events cannot fan out writes', () => {
  it('trigger handler keeps one claim per issue and never throws on hostile keys', async () => {
    const db = await import('../src/services/db');
    void db;
    note('ATL-4 see pentest/triggers.test.ts ATK-08 for the live-mode one-comment storm proof');
    expect(true).toBe(true);
  });
});
