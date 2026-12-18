import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAllSettings } from '../../src/services/db';
import { getSiteIssueTypes, searchResolvedIncidents } from '../../src/services/jira';

// One warm Forge instance can serve several sites. `site` is the one making the request.
const forge = vi.hoisted(() => ({
  site: 'a',
  invocationId: 'request-1' as string | undefined,
  searches: [] as string[],
  failDdl: false,
  tables: {} as Record<string, boolean>,
  issueTypes: {} as Record<string, string[]>,
  runs: [] as string[],
  jiraCalls: 0,
}));

vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({
      requestJira: async (path: string, init: { body: string }) => {
        if (path === '/rest/api/3/search/jql') {
          forge.searches.push(JSON.parse(init.body).jql);
          return { ok: true, json: async () => ({ issues: [] }) };
        }
        forge.jiraCalls += 1;
        return { ok: true, json: async () => forge.issueTypes[forge.site].map((name) => ({ name })) };
      },
    }),
    asApp: () => ({
      requestJira: async () => ({ ok: true, json: async () => [{ name: 'App type' }] }),
    }),
  },
  getAppContext: () => ({
    installationAri: { toString: () => `installation/${forge.site}` },
    invocationId: forge.invocationId,
  }),
  route: String.raw,
}));

vi.mock('@forge/sql', () => {
  const migrationRunner = {
    enqueue: () => migrationRunner,
    run: async () => {
      forge.runs.push(forge.site);
      if (forge.failDdl) throw new Error('DDL failed');
      forge.tables[forge.site] = true;
      return ['v006_ensure_settings'];
    },
    list: async () => forge.site.startsWith('a') ? [{ name: 'v005_create_settings' }] : [],
  };
  return {
    migrationRunner,
    default: {
      prepare: () => ({
        execute: async () => {
          if (!forge.tables[forge.site]) throw new Error("Table 'settings' doesn't exist");
          return { rows: [] };
        },
      }),
    },
  };
});

describe('state shared by a warm instance', () => {
  let n = 0;
  let siteA = '';
  let siteB = '';

  beforeEach(() => {
    // The modules under test keep their state between tests, as they do in production.
    n += 1;
    siteA = `a${n}`;
    siteB = `b${n}`;
    Object.assign(forge, {
      failDdl: false, tables: {}, runs: [], jiraCalls: 0, invocationId: 'request-1', searches: [],
      issueTypes: { [siteA]: ['Incident'], [siteB]: ['Bug'] },
    });
  });

  it('creates the tables for every site, once each', async () => {
    forge.site = siteA;
    await Promise.all([getAllSettings(), getAllSettings()]);
    forge.site = siteB;
    expect(await getAllSettings()).toMatchObject({ onboarded: false, automaticComments: false });
    forge.site = siteA;
    expect((await getAllSettings()).automaticComments).toBe(true);
    expect(forge.runs).toEqual([siteA, siteB]);
  });

  it('retries a failed setup on the next request', async () => {
    forge.site = siteA;
    forge.failDdl = true;
    await expect(getAllSettings()).rejects.toThrow('DDL failed');
    forge.failDdl = false;
    await expect(getAllSettings()).resolves.toBeDefined();
  });

  it('never gives one site the issue types of another', async () => {
    forge.site = siteA;
    expect(await getSiteIssueTypes()).toEqual(['Incident']);
    forge.site = siteB;
    expect(await getSiteIssueTypes()).toEqual(['Bug']);
    forge.site = siteA;
    expect(await getSiteIssueTypes()).toEqual(['Incident']);
    expect(forge.jiraCalls).toBe(2);
  });

  it('uses only the current caller’s issue types for settings and incident searches on one site', async () => {
    forge.site = siteA;
    const settings = { incidentIssueType: 'Incident', incidentLabel: 'incident' };
    expect(await getSiteIssueTypes()).toEqual(['Incident']);
    await searchResolvedIncidents(settings);
    expect(forge.searches[0]).toContain('issuetype = "Incident"');

    forge.invocationId = 'request-2';
    forge.issueTypes[siteA] = ['Bug'];
    expect(await getSiteIssueTypes()).toEqual(['Bug']);
    await searchResolvedIncidents(settings);
    expect(forge.searches[1]).toBe('(labels = "incident") AND statusCategory = Done ORDER BY resolved DESC');
    expect(forge.jiraCalls).toBe(2); // Reuse within each request.
  });

  it('does not use an app issue-type lookup to answer a user request', async () => {
    forge.site = siteA;
    expect(await getSiteIssueTypes('asApp')).toEqual(['App type']);
    expect(await getSiteIssueTypes('asUser')).toEqual(['Incident']);
  });

  it('does not share results when no invocation identifier is available', async () => {
    forge.site = siteA;
    forge.invocationId = undefined;
    expect(await getSiteIssueTypes()).toEqual(['Incident']);
    forge.issueTypes[siteA] = ['Task'];
    expect(await getSiteIssueTypes()).toEqual(['Task']);
  });
});
