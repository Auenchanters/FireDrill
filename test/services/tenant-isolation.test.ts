import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getAllSettings } from '../../src/services/db';
import { getSiteIssueTypes } from '../../src/services/jira';

// One warm Forge instance can serve several sites. `site` is the one making the request.
const forge = vi.hoisted(() => ({
  site: 'a',
  failDdl: false,
  tables: {} as Record<string, boolean>,
  issueTypes: {} as Record<string, string[]>,
  runs: [] as string[],
  jiraCalls: 0,
}));

vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({
      requestJira: async () => {
        forge.jiraCalls += 1;
        return { ok: true, json: async () => forge.issueTypes[forge.site].map((name) => ({ name })) };
      },
    }),
  },
  getAppContext: () => ({ installationAri: { toString: () => `installation/${forge.site}` } }),
  route: String.raw,
}));

vi.mock('@forge/sql', () => {
  const migrationRunner = {
    enqueue: () => migrationRunner,
    run: async () => {
      forge.runs.push(forge.site);
      if (forge.failDdl) throw new Error('DDL failed');
      forge.tables[forge.site] = true;
    },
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
      failDdl: false, tables: {}, runs: [], jiraCalls: 0,
      issueTypes: { [siteA]: ['Incident'], [siteB]: ['Bug'] },
    });
  });

  it('creates the tables for every site, once each', async () => {
    forge.site = siteA;
    await Promise.all([getAllSettings(), getAllSettings()]);
    forge.site = siteB;
    expect((await getAllSettings()).onboarded).toBe(false);
    forge.site = siteA;
    await getAllSettings();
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
});
