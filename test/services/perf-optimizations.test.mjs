import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import drill101 from '../../src/demo/drills/DRILL-101.json';
import drill102 from '../../src/demo/drills/DRILL-102.json';

const world = vi.hoisted(() => ({
  site: 'site-1',
  invocationId: 'inv-1',
  sqlCount: 0,
  jiraCount: 0,
  confCount: 0,
  confBodyCount: 0,
  db: null,
  history: new Set(),
}));

vi.mock('@forge/sql', () => {
  const toSqlite = (query) => query
    .replace('ON DUPLICATE KEY UPDATE', 'ON CONFLICT DO UPDATE SET')
    .replace(/ = VALUES\((\w+)\)/g, ' = excluded.$1');
  const migrations = new Map();
  const migrationRunner = {
    enqueue(name, ddl) { migrations.set(name, ddl); return migrationRunner; },
    async run() {
      for (const [name, ddl] of migrations) {
        if (world.history.has(name)) continue;
        world.db.exec(ddl);
        world.history.add(name);
      }
    },
    async list() {
      return [...world.history].map((name) => ({ name }));
    },
  };
  return {
    migrationRunner,
    default: {
      prepare(query) {
        let params = [];
        const stmt = {
          bindParams(...values) { params = values; return stmt; },
          async execute() {
            world.sqlCount += 1;
            const prepared = world.db.prepare(toSqlite(query));
            if (/^UPDATE drills SET status/.test(query)) {
              return { rows: { affectedRows: prepared.run(...params).changes } };
            }
            return { rows: prepared.all(...params) };
          },
        };
        return stmt;
      },
    },
  };
});

vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({
      requestJira: async (path, init) => {
        world.jiraCount += 1;
        if (path.includes('/mypermissions')) {
          return { ok: true, json: async () => ({ permissions: { ADMINISTER: { havePermission: true } } }) };
        }
        if (path.includes('/issuetype')) {
          return { ok: true, json: async () => [{ name: 'Incident' }, { name: 'Bug' }] };
        }
        if (path.includes('/search/jql')) {
          const { jql } = JSON.parse(init?.body ?? '{}');
          const m = /^key in \((.+)\)$/.exec(jql ?? '');
          if (m) {
            return { ok: true, json: async () => ({ issues: m[1].split(',').map((key) => ({ key })) }) };
          }
          return {
            ok: true,
            json: async () => ({
              issues: [
                {
                  id: '9001',
                  key: 'OPS-204',
                  fields: {
                    summary: 'Checkout RedisTimeoutError retry storm',
                    description: 'Wrong move: Restart primary DB.\nVerified fix: Set RETRY_JITTER=true.',
                    issuetype: { name: 'Incident' },
                    labels: ['incident'],
                    components: [{ name: 'checkout-api' }],
                    status: { statusCategory: { key: 'done' } },
                    resolutiondate: '2026-12-10T00:00:00Z',
                  },
                },
              ],
            }),
          };
        }
        if (path.includes('/issue/OPS-204')) {
          return {
            ok: true,
            json: async () => ({
              id: '9001',
              key: 'OPS-204',
              fields: {
                summary: 'Checkout RedisTimeoutError retry storm',
                description: 'Wrong move: Restart primary DB.\nVerified fix: Set RETRY_JITTER=true.',
                issuetype: { name: 'Incident' },
                labels: ['incident'],
                components: [{ name: 'checkout-api' }],
                status: { statusCategory: { key: 'done' } },
              },
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      },
      requestConfluence: async (path) => {
        world.confCount += 1;
        if (path.includes('expand=body.storage')) world.confBodyCount += 1;
        return { ok: true, json: async () => ({ results: [{ id: '101', title: 'PM' }], _links: { base: 'https://t.atlassian.net/wiki' } }) };
      },
    }),
    asApp: () => ({ requestJira: async () => ({ ok: true, json: async () => [] }) }),
  },
  getAppContext: () => ({
    appAri: 'ari:cloud:ecosystem::app/test',
    installationAri: `installation/${world.site}`,
    invocationId: world.invocationId,
  }),
  route: (parts, ...values) => String.raw(parts, ...values.map(encodeURIComponent)),
}));

import { handler as resolver } from '../../src/resolvers/index';
import {
  getAllSettings,
  listDrills,
  listFeedbackSummaries,
  setSettingsBatch,
  upsertFeedback,
} from '../../src/services/db';
import { loadDemo } from '../../src/services/demo';
import { visiblePageIds } from '../../src/services/confluence';
import { isJudgeEdition } from '../../src/services/editionFlags';

let siteSeq = 0;

function invoke(functionKey, payload = {}) {
  return resolver(
    { call: { functionKey, payload }, context: { cloudId: 'cloud-1' } },
    { principal: { accountId: 'admin-1' } },
  );
}

describe('performance optimizations & cache invariants', () => {
  beforeEach(() => {
    siteSeq += 1;
    world.site = `perf-site-${siteSeq}`;
    world.invocationId = `inv-${siteSeq}-1`;
    world.sqlCount = 0;
    world.jiraCount = 0;
    world.confCount = 0;
    world.confBodyCount = 0;
    world.db = new DatabaseSync(':memory:');
    world.history = new Set();
  });

  it('coalesces parallel getAllSettings and listDrills inside one invocation and invalidates on write', async () => {
    await getAllSettings(); // initialize schema
    world.invocationId = `inv-${siteSeq}-coalesce`;
    world.sqlCount = 0;

    const [s1, s2, d1, d2] = await Promise.all([
      getAllSettings(),
      getAllSettings(),
      listDrills(),
      listDrills(),
    ]);
    expect(s1).toEqual(s2);
    expect(d1).toEqual(d2);
    // 1 SQL for settings + 1 SQL for drills (coalesced from 4 calls to 2).
    expect(world.sqlCount).toBe(2);

    // Batch write invalidates settings cache immediately.
    await setSettingsBatch([
      ['matchThreshold', '75'],
      ['incidentLabel', 'sev-incident'],
    ]);
    const updated = await getAllSettings();
    expect(updated.matchThreshold).toBe(75);
    expect(updated.incidentLabel).toBe('sev-incident');

    // New invocationId never reuses previous invocation's cache.
    world.invocationId = `inv-${siteSeq}-2`;
    world.sqlCount = 0;
    await getAllSettings();
    expect(world.sqlCount).toBe(1);
  });

  it('loads demo fixtures in 4 batched SQL statements and returns exact counts via getProjectBootstrap', async () => {
    await getAllSettings(); // warm migrations
    world.sqlCount = 0;

    const counts = await loadDemo();
    expect(counts).toEqual({ drills: 3, incidents: 4 });
    // 1 drills batch + 1 incidents batch + 1 attempts batch + 1 demoMode setting.
    expect(world.sqlCount).toBe(4);

    world.invocationId = `inv-${siteSeq}-boot`;
    const boot = await invoke('getProjectBootstrap');
    expect(boot.settings.demoMode).toBe(true);
    expect(boot.settings.canManage).toBe(true);
    expect(boot.drills.map((d) => d.drillId)).toEqual(['DRILL-101', 'DRILL-102', 'DRILL-103']);
  });

  it('aggregates feedback summaries in SQL with identical counts, averages, and needsReview flag', async () => {
    await upsertFeedback({
      feedbackId: 'f1', targetKind: 'drill', targetId: drill101.drillId,
      vote: 1, reason: 'helpful', confidence: 5, actorHash: 'a1', createdAt: '2026-12-20T00:00:00Z',
    });
    await upsertFeedback({
      feedbackId: 'f2', targetKind: 'drill', targetId: drill101.drillId,
      vote: -1, reason: 'outdated', confidence: 2, actorHash: 'a2', createdAt: '2026-12-20T00:01:00Z',
    });
    await upsertFeedback({
      feedbackId: 'f3', targetKind: 'drill', targetId: drill101.drillId,
      vote: -1, reason: 'outdated', confidence: null, actorHash: 'a3', createdAt: '2026-12-20T00:02:00Z',
    });
    await upsertFeedback({
      feedbackId: 'f4', targetKind: 'match', targetId: drill102.sourceIncidentId,
      vote: -1, reason: 'wrong_match', confidence: 1, actorHash: 'a1', createdAt: '2026-12-20T00:03:00Z',
    });

    const drillSums = await listFeedbackSummaries('drill');
    expect(drillSums).toEqual([
      {
        targetKind: 'drill',
        targetId: drill101.drillId,
        upvotes: 1,
        downvotes: 2,
        outdatedCount: 2,
        wrongMatchCount: 0,
        avgConfidence: 3.5,
        needsReview: true,
      },
    ]);

    const matchSums = await listFeedbackSummaries('match');
    expect(matchSums[0]).toMatchObject({
      targetKind: 'match',
      wrongMatchCount: 1,
      needsReview: false,
    });
  });

  it('returns settings, match, and linked pages in one getIssuePanelData call without body expansion on page ACL', async () => {
    await loadDemo();
    world.invocationId = `inv-${siteSeq}-panel`;
    const panel = await invoke('getIssuePanelData', { issueKey: 'OPS-204' });
    expect(panel.settings.canManage).toBe(true);
    expect(panel.match.isIncident).toBe(true);
    expect(panel.match.isResolved).toBe(true);

    if (isJudgeEdition()) {
      world.confCount = 0;
      world.confBodyCount = 0;
      const pages = await visiblePageIds(['101']);
      expect(pages.has('101')).toBe(true);
      expect(world.confCount).toBe(1);
      expect(world.confBodyCount).toBe(0);
    }
  });
});
