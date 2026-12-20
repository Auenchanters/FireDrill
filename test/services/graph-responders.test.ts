import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handler as getReadiness } from '../../src/actions/getServiceReadiness';
import { getRespondersForService } from '../../src/services/incidents';
import checkout from '../../src/demo/drills/DRILL-101.json';
import { getAllSettings, listAttempts, listDrills, listIncidents } from '../../src/services/db';
import type { JiraIssueLike } from '../../src/services/jira';
import type { DrillScenario } from '../../src/shared/types';

const { userJira, appJira, graph } = vi.hoisted(() => ({
  userJira: vi.fn(), appJira: vi.fn(), graph: vi.fn(),
}));

vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({ requestJira: userJira, requestTeamworkGraph: graph }),
    asApp: () => ({ requestJira: appJira }),
  },
  getAppContext: () => ({ installationAri: 'installation/test' }),
  route: String.raw,
}));
vi.mock('../../src/services/db', () => ({
  getAllSettings: vi.fn(),
  listAttempts: vi.fn(),
  listDrills: vi.fn(),
  listIncidents: vi.fn(),
}));

const service = 'search-api';
const user = { allowGraph: true, cloudId: 'site-1' };
const settings = {
  demoMode: false, incidentIssueType: 'Incident', incidentLabel: 'incident',
  automaticComments: false, matchThreshold: 60, onboarded: true,
};
const fallback = { accountId: 'a', displayName: 'Alex', isDemo: false };

function issue(id: string, accountId = 'a', displayName = 'Alex'): JiraIssueLike {
  return { id, key: `OPS-${id}`, fields: { assignee: { accountId, displayName } } };
}

function ok(body: unknown) {
  return { ok: true, json: async () => body };
}

function jiraWith(issues: JiraIssueLike[]) {
  return async (path: string) => {
    if (path === '/rest/api/3/issuetype') return ok([{ name: 'Bug' }]);
    if (path === '/rest/api/3/search/jql') return ok({ issues });
    throw new Error('Unexpected Jira route');
  };
}

describe('resolved incident responders (FD-004)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(getAllSettings).mockResolvedValue(settings);
    vi.mocked(listIncidents).mockResolvedValue([]);
    vi.mocked(listAttempts).mockResolvedValue([]);
    vi.mocked(listDrills).mockResolvedValue([]);
    userJira.mockImplementation(jiraWith([issue('123')]));
    appJira.mockImplementation(jiraWith([issue('123')]));
  });

  afterEach(() => vi.restoreAllMocks());

  it('reaches Graph from a real action using the same resolved issues as the Readiness tab', async () => {
    const records = [issue('123'), issue('124', 'b', 'Bea')];
    for (const record of records) record.fields!.components = [{ name: service }];
    userJira.mockImplementation(jiraWith([...records, issue('125', 'c', 'Unrelated')]));
    graph.mockResolvedValue(ok({
      data: {
        objects: [
          {
            id: 'ari:cloud:jira:site-1:issue/123',
            data: { issueId: '123', assignee: { accountId: 'a', name: 'Alex from Graph' } },
          },
          null,
        ],
      },
      errors: [{ message: 'private details' }],
    }));

    // The service must be known (a published drill names it), or Readiness skips the site scan.
    vi.mocked(listDrills).mockResolvedValue([{
      ...checkout as DrillScenario & { sampleSource?: boolean }, drillId: 'DRILL-090',
      createdBy: 'template', sampleSource: true, serviceName: service,
    }]);
    const output = await getReadiness({ serviceName: service }, { cloudId: user.cloudId });
    const searches = userJira.mock.calls.filter(([path]) => path === '/rest/api/3/search/jql');
    expect(searches).toHaveLength(1);
    expect(JSON.parse(searches[0][1].body)).toMatchObject({
      jql: '(labels = "incident") AND statusCategory = Done ORDER BY resolved DESC',
      fields: ['assignee', 'components'],
      maxResults: 500,
    });
    expect(appJira).not.toHaveBeenCalled();
    expect(graph).toHaveBeenCalledTimes(1);
    const [query, variables] = graph.mock.calls[0];
    expect(query).toContain('objects(ids: $ids)');
    expect(query).toContain('... on JiraWorkItem');
    expect(query).toContain('... on AtlassianUser');
    expect(query).not.toContain('site-1');
    expect(variables).toEqual({
      ids: [
        'ari:cloud:jira:site-1:issue/123',
        'ari:cloud:jira:site-1:issue/124',
      ],
    });
    expect(output).toContain('0 of 2 responders');
    expect(output).toContain('Alex from Graph');
    expect(output).toContain('Bea');
    expect(console.log).toHaveBeenCalledWith('FireDrill Graph responders', {
      issues: 2, responders: 1, errors: 1,
    });
  });

  it('prefers Graph for the same issue when the REST assignee differs', async () => {
    graph.mockResolvedValue(ok({
      data: {
        objects: [
          {
            id: 'ari:cloud:jira:site-1:issue/123',
            data: { issueId: '123', assignee: { accountId: 'b', name: 'Bea' } },
          },
        ],
      },
    }));
    expect(await getRespondersForService(service, user)).toEqual([
      { accountId: 'b', displayName: 'Bea', isDemo: false },
    ]);
  });

  it('credits a Graph row without issueId to the issue in its ARI, not to its position', async () => {
    userJira.mockImplementation(jiraWith([issue('123'), issue('124', 'b', 'Bea')]));
    graph.mockResolvedValue(ok({
      data: {
        objects: [
          { id: 'ari:cloud:jira:site-1:issue/124', data: { assignee: { accountId: 'c', name: 'Cam' } } },
        ],
      },
    }));
    const people = await getRespondersForService(service, user);
    expect(people).toHaveLength(2);
    expect(people).toEqual(expect.arrayContaining([
      fallback,
      { accountId: 'c', displayName: 'Cam', isDemo: false },
    ]));
  });

  it('keeps both Jira assignees when a partial Graph response cannot identify its issue', async () => {
    userJira.mockImplementation(jiraWith([issue('123'), issue('124', 'b', 'Bea')]));
    graph.mockResolvedValue(ok({
      data: { objects: [{ id: 'not-an-ari', data: { assignee: { accountId: 'c', name: 'Cam' } } }] },
    }));
    const people = await getRespondersForService(service, user);
    expect(people).toHaveLength(2);
    expect(people).toEqual([fallback, { accountId: 'b', displayName: 'Bea', isDemo: false }]);
  });

  it('uses an explicit issue ID for a reordered row and ignores an unidentified sibling', async () => {
    userJira.mockImplementation(jiraWith([issue('123'), issue('124', 'b', 'Bea')]));
    graph.mockResolvedValue(ok({
      data: {
        objects: [
          { data: { issueId: '124', assignee: { accountId: 'c', name: 'Cam' } } },
          { data: { assignee: { accountId: 'd', name: 'Dee' } } },
        ],
      },
    }));
    expect(await getRespondersForService(service, user)).toEqual([
      fallback, { accountId: 'c', displayName: 'Cam', isDemo: false },
    ]);
  });

  it.each([
    ['an ARI from another site', 'ari:cloud:jira:site-2:issue/123', undefined],
    ['a different resource type', 'ari:cloud:jira:site-1:project/123', undefined],
    ['a conflicting issue ID and ARI', 'ari:cloud:jira:site-1:issue/124', '123'],
  ])('keeps the Jira assignee for %s', async (_, id, issueId) => {
    graph.mockResolvedValue(ok({
      data: { objects: [{ id, data: { issueId, assignee: { accountId: 'c', name: 'Cam' } } }] },
    }));
    expect(await getRespondersForService(service, user)).toEqual([fallback]);
  });

  it('keeps Jira for conflicting assignees of one issue without dropping unambiguous siblings', async () => {
    userJira.mockImplementation(jiraWith([issue('123'), issue('124', 'b', 'Bea')]));
    const row = (issueId: string, name: string) => ({ data: { issueId, assignee: { accountId: name, name } } });
    graph.mockResolvedValue(ok({
      data: { objects: [row('123', 'Cam'), row('124', 'Dee'), row('123', 'Eve'), row('123', 'Cam')] },
    }));
    expect(await getRespondersForService(service, user)).toEqual([
      fallback, { accountId: 'Dee', displayName: 'Dee', isDemo: false },
    ]);
  });

  it('ignores Graph rows for issues that were not requested', async () => {
    graph.mockResolvedValue(ok({
      data: {
        objects: [
          { id: 'ari:cloud:jira:site-1:issue/999', data: { issueId: '999', assignee: { accountId: 'z', name: 'Zed' } } },
        ],
      },
    }));
    expect(await getRespondersForService(service, user)).toEqual([fallback]);
  });

  it('uses Graph even for issues without REST assignees and deduplicates accounts', async () => {
    userJira.mockImplementation(jiraWith([{ id: '123', key: 'OPS-1' }, { id: '124', key: 'OPS-2' }]));
    const person = { accountId: 'a', name: 'Alex' };
    graph.mockResolvedValue(ok({
      data: {
        objects: [
          { id: 'ari:cloud:jira:site-1:issue/123', data: { issueId: '123', assignee: person } },
          { id: 'ari:cloud:jira:site-1:issue/124', data: { issueId: '124', assignee: person } },
        ],
      },
    }));
    expect(await getRespondersForService(service, user)).toEqual([fallback]);
  });

  it('bounds Graph work without dropping later REST responders', async () => {
    const issues = Array.from({ length: 16 }, (_, i) => issue(String(100 + i), String(i)));
    userJira.mockImplementation(jiraWith([issues[0], ...issues]));
    graph.mockResolvedValue(ok({ data: { objects: [] } }));
    expect(await getRespondersForService(service, user)).toHaveLength(16);
    expect(graph).toHaveBeenCalledTimes(1);
    const ids = (graph.mock.calls[0][1] as { ids: string[] }).ids;
    expect(new Set(ids).size).toBe(15);
    expect(ids).toHaveLength(15);
    expect(ids).not.toContain('ari:cloud:jira:site-1:issue/115');
  });

  it.each([
    ['HTTP failure', { ok: false, status: 403 }],
    ['GraphQL errors', ok({ errors: [{ message: 'denied' }] })],
    ['null assignee', ok({ data: { objects: [{ id: 'ari:cloud:jira:site-1:issue/123', data: { issueId: '123', assignee: null } }] } })],
    ['invalid user', ok({ data: { objects: [{ id: 'ari:cloud:jira:site-1:issue/123', data: { issueId: '123', assignee: { accountId: 'x' } } }] } })],
    ['invalid JSON', { ok: true, json: async () => { throw new Error('invalid JSON'); } }],
  ])('falls back to Jira on %s', async (_, response) => {
    graph.mockResolvedValue(response);
    expect(await getRespondersForService(service, user)).toEqual([fallback]);
    expect(graph).toHaveBeenCalledTimes(1);
  });

  it('keeps REST responders after a transport failure without logging the exception', async () => {
    graph.mockRejectedValue(new Error('private details'));
    expect(await getRespondersForService(service, user)).toEqual([fallback]);
    expect(console.warn).toHaveBeenCalledWith('FireDrill Graph responders: request or response failed, using Jira');
  });

  it('does not query Graph as the app or without a cloud ID', async () => {
    expect(await getRespondersForService(service, { ...user, allowGraph: false })).toEqual([fallback]);
    expect(appJira).toHaveBeenCalled();
    expect(await getRespondersForService(service, { allowGraph: true })).toEqual([fallback]);
    expect(userJira).toHaveBeenCalled();
    expect(graph).not.toHaveBeenCalled();
  });

  it('ignores missing IDs and issue keys in place of numeric IDs', async () => {
    userJira.mockImplementation(jiraWith([{ key: 'OPS-1' }, issue('OPS-2')]));
    expect(await getRespondersForService(service, user)).toEqual([fallback]);
    expect(graph).not.toHaveBeenCalled();
  });

  it('adds the assignee of a component-less issue whose published drill names the service', async () => {
    const drill = (sourceIncidentId: string, extra: Partial<DrillScenario> = {}): DrillScenario => ({
      ...checkout as DrillScenario, createdBy: 'template', serviceName: 'Search-API', sourceIncidentId, ...extra,
    });
    const searches: string[] = [];
    userJira.mockImplementation(async (path: string, init?: { body: string }) => {
      if (path === '/rest/api/3/issuetype') return ok([{ name: 'Bug' }]);
      const { jql } = JSON.parse(init!.body) as { jql: string };
      searches.push(jql);
      return ok({ issues: jql.includes('component is EMPTY')
        ? [issue('41', 'b', 'Bea'), issue('42', 'c', 'Cam'), issue('43', 'd', 'Dee')]
        : [] });
    });
    graph.mockResolvedValue(ok({ data: {} }));
    vi.mocked(listDrills).mockResolvedValue([
      drill('ops-41'),
      drill('OPS-43'), // Replaced by a published drill correcting the service.
      drill('ops-43', { serviceName: 'billing', drillId: 'DRILL-104' }),
      drill('OPS-99'), // Its issue is hidden from this user or no longer resolved.
    ]);

    expect(await getRespondersForService(service, user)).toEqual([
      { accountId: 'b', displayName: 'Bea', isDemo: false },
    ]);
    expect(listDrills).toHaveBeenCalledWith({ status: 'published' });
    expect(searches).toHaveLength(2);
    expect(searches[1]).toBe('(labels = "incident") AND statusCategory = Done AND component is EMPTY ORDER BY resolved DESC');
    expect((graph.mock.calls[0][1] as { ids: string[] }).ids).toEqual(['ari:cloud:jira:site-1:issue/41']);
  });

  it('does not search again when the component search already found the drill source', async () => {
    graph.mockResolvedValue(ok({ data: {} }));
    vi.mocked(listDrills).mockResolvedValue([{
      ...checkout as DrillScenario, createdBy: 'template', serviceName: service, sourceIncidentId: 'OPS-123',
    }]);
    expect(await getRespondersForService(service, user)).toEqual([fallback]);
    expect(userJira.mock.calls.filter(([path]) => path === '/rest/api/3/search/jql')).toHaveLength(1);
  });

  it('keeps demo responders on an empty site without pulling cached private assignees', async () => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    userJira.mockImplementation(jiraWith([]));
    const people = await getRespondersForService('checkout-api', user);
    expect(people).toHaveLength(5);
    expect(people.every((person) => person.isDemo)).toBe(true);
    expect(graph).not.toHaveBeenCalled();
    expect(listIncidents).not.toHaveBeenCalled();
  });
});
