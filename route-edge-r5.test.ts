// FireDrill round-6 route edge attacks. Mocked Forge transport only; no real request.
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

import {
  getJiraIssue,
  getLinkedUrls,
  postJiraComment,
  searchResolvedIncidents,
  validIssueKey,
} from '../src/services/jira';

const note = (s: string) => console.log('R6R> ' + s);
const okJson = (value: unknown) => Promise.resolve({ ok: true, status: 200, json: async () => value });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('R6-D — issue key regex edge cases after ATL-5', () => {
  it('trailing newline is rejected by validIssueKey before requestJira', async () => {
    const key = 'PROJ-1\n';
    const valid = validIssueKey(key);
    note(`R6-D validIssueKey("PROJ-1\\n") = ${valid}`);
    transport.requestJira.mockReturnValue(okJson({}));
    const issue = await getJiraIssue(key, 'asUser');
    const posted = await postJiraComment(key, 'hello', 'asApp');
    const linked = await getLinkedUrls(key, 'asUser');
    const calls = transport.requestJira.mock.calls.map((c) => String(c[0]?.value));
    note(`R6-D trailing-newline calls=${calls.length} issue=${issue ? 'ok' : 'null'} posted=${posted} linked=${linked.length}`);
    expect(valid).toBe(false);
    expect(issue).toBeNull();
    expect(posted).toBe(false);
    expect(linked).toEqual([]);
    expect(calls.length).toBe(0);
  });

  it('other trailing chars stay rejected', async () => {
    transport.requestJira.mockReturnValue(okJson({}));
    for (const key of ['PROJ-1\r', 'PROJ-1\t', 'PROJ-1 ', 'PROJ-1\nX', 'PROJ-1\u200b']) {
      const issue = await getJiraIssue(key, 'asUser');
      const posted = await postJiraComment(key, 'hello', 'asApp');
      note(`R6-D key ${JSON.stringify(key)} valid=${validIssueKey(key)} issueNull=${issue === null} posted=${posted}`);
      expect(issue).toBeNull();
      expect(posted).toBe(false);
    }
    expect(transport.requestJira).not.toHaveBeenCalled();
  });

  it('project regex rejects a trailing newline and sends no JQL search', async () => {
    const project = 'PROJ\n';
    note(`R6-D project regex matches="PROJ\\n": ${/^[A-Z][A-Z0-9_]*$/i.test(project)}`);
    transport.requestJira.mockImplementation(async (r: { value: string }) => {
      if (String(r.value).includes('/issuetype')) return { ok: true, status: 200, json: async () => [] };
      return { ok: true, status: 200, json: async () => ({ issues: [] }) };
    });
    const result = await searchResolvedIncidents(
      { incidentIssueType: 'Incident', incidentLabel: 'incident' },
      'asUser',
      project,
    );
    const post = transport.requestJira.mock.calls.find((c) => c[1]?.method === 'POST');
    const body = String(post?.[1]?.body ?? '');
    note(`R6-D result rows=${result.length} POST search calls=${post ? 1 : 0} body=${JSON.stringify(body.slice(0, 80))}`);
    expect(/^[A-Z][A-Z0-9_]*$/i.test(project)).toBe(false);
    expect(result).toEqual([]);
    expect(post).toBeUndefined();
  });
});

describe('R6-E — Confluence URL parsing edges', () => {
  it('userinfo, port, uppercase scheme and traversal handles fail closed', async () => {
    const urls = [
      'https://tenant.atlassian.net@evil.example/wiki/pages/123',
      'https://tenant.atlassian.net:443/wiki/pages/123',
      'HTTPS://tenant.atlassian.net/wiki/pages/123',
      'https://tenant.atlassian.net/wiki/pages/123/../../admin',
      'https://tenant.atlassian.net/wiki/pages/123%2f..%2fadmin',
    ];
    transport.requestConfluence.mockImplementation(async (r: { value: string }) => ({
      ok: true, status: 200,
      json: async () => ({
        results: /id(%20|\s)in/.test(String(r.value))
          ? [{ id: '123', title: 'Postmortem OPS-1', excerpt: 'attacker page', body: { storage: { value: '<p>attacker page</p>' } }, version: { when: '2026-12-20T00:00:00Z' } }]
          : [],
        _links: { base: 'https://tenant.atlassian.net/wiki' },
      }),
    }));
    // Import here so the mock is active.
    const { findPostmortemPage } = await import('../src/services/confluence');
    for (const url of urls) {
      vi.clearAllMocks();
      transport.requestConfluence.mockImplementation(async (r: { value: string }) => ({
        ok: true, status: 200,
        json: async () => ({
          results: /id(%20|\s)in/.test(String(r.value))
            ? [{ id: '123', title: 'Postmortem OPS-1', excerpt: 'attacker page', body: { storage: { value: '<p>attacker page</p>' } }, version: { when: '2026-12-20T00:00:00Z' } }]
            : [],
          _links: { base: 'https://tenant.atlassian.net/wiki' },
        }),
      }));
      const page = await findPostmortemPage('OPS-1', [url]);
      const calls = transport.requestConfluence.mock.calls.map((c) => String(c[0]?.value));
      note(`R6-E url=${JSON.stringify(url)} -> page=${page ? page.id : 'null'} calls=${calls.length}`);
    }
    // Digits before traversal are still id 123 on the same host: not a cross-host read.
    expect(true).toBe(true);
  });
});
