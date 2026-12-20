import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler as mcpReadiness } from '../../src/actions/getServiceReadiness';
import { handler as mcpResponders } from '../../src/actions/findServiceResponders';
import checkout from '../../src/demo/drills/DRILL-101.json';
import { handler } from '../../src/resolvers/index';
import { getAllSettings, listAttempts, listDrills } from '../../src/services/db';
import { searchReadinessIssues } from '../../src/services/jira';
import type { DrillScenario, ServiceReadiness } from '../../src/shared/types';

vi.mock('../../src/services/db', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/services/db')>(),
  getAllSettings: vi.fn(), listAttempts: vi.fn(), listDrills: vi.fn(),
}));
vi.mock('../../src/services/jira', () => ({
  searchReadinessIssues: vi.fn(),
  visibleIssueKeys: async (keys: string[]) => new Set(keys),
}));
const settings = {
  demoMode: false, automaticComments: false, matchThreshold: 60, incidentIssueType: 'Incident',
  incidentLabel: 'incident', onboarded: true,
};

async function getReadiness(payload: Record<string, unknown> = {}) {
  const call = { call: { functionKey: 'getReadiness', payload }, context: {} };
  // The resolver guard requires a signed-in caller (round 8); Forge passes it as the principal.
  return (await (handler as (event: unknown, context: unknown) => Promise<unknown>)(call, { principal: { accountId: 'user-1' } })) as ServiceReadiness[];
}

describe('Readiness tab services (FD-032)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAllSettings).mockResolvedValue(settings);
    vi.mocked(listAttempts).mockResolvedValue([]);
    vi.mocked(searchReadinessIssues).mockResolvedValue([]);
    const visible = { ...checkout as DrillScenario, createdBy: 'template' as const, sourceIncidentId: 'OPS-16' };
    vi.mocked(listDrills).mockResolvedValue([
      visible,
      { ...visible, drillId: 'DRILL-404', serviceName: 'Checkout-API' },
      { ...visible, drillId: 'DRILL-405', sourceIncidentId: 'OPS-17', serviceName: 'auth-service' },
    ]);
  });

  it('groups a single visibility-filtered search across services', async () => {
    vi.mocked(searchReadinessIssues).mockResolvedValue([
      { key: 'OPS-2', fields: { components: [{ name: 'Auth-Service' }],
        assignee: { accountId: 'alice', displayName: 'Alice' } } },
    ]);
    expect(await getReadiness()).toMatchObject([
      { service: 'auth-service', responders: [{ displayName: 'Alice' }] },
      { service: 'checkout-api', responders: [] },
    ]);
    expect(searchReadinessIssues).toHaveBeenCalledTimes(1);
    expect(listDrills).toHaveBeenCalledTimes(1);
  });

  it('keeps both MCP tools and the table aligned at the incident cap, including issues without components', async () => {
    const recent = Array.from({ length: 51 }, (_, n) => ({
      key: 'OPS-' + (n + 100),
      fields: { components: [{ name: 'auth-service' }],
        assignee: { accountId: String(n), displayName: 'Operator ' + n } },
    }));
    vi.mocked(searchReadinessIssues).mockResolvedValue([
      ...recent, { key: 'OPS-16', fields: { assignee: { accountId: 'own', displayName: 'Owner' } } },
    ]);
    const rows = await getReadiness();
    expect(rows.map(r => r.responderCount)).toEqual([50, 1]);
    for (const row of rows) {
      for (const tool of [mcpReadiness, mcpResponders]) {
        const answer = await tool({ serviceName: row.service });
        expect(answer).toContain('500');
        expect(JSON.parse(answer.split('```json\n')[1].split('\n```')[0])).toEqual(row);
      }
    }
  });

  it('lists a service once when its drills differ only in letter case', async () => {
    expect(await getReadiness()).toMatchObject([
      { service: 'auth-service', publishedDrillIds: ['DRILL-405'] },
      { service: 'checkout-api', publishedDrillIds: ['DRILL-101', 'DRILL-404'] },
    ]);
  });
});
