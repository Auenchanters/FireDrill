import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  return (await (handler as (event: unknown, context: unknown) => Promise<unknown>)(call, {})) as ServiceReadiness[];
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
      { ...visible, drillId: 'DRILL-405', serviceName: 'auth-service' },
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

  it('lists a service once when its drills differ only in letter case', async () => {
    expect(await getReadiness()).toMatchObject([
      { service: 'auth-service', publishedDrillIds: ['DRILL-405'] },
      { service: 'checkout-api', publishedDrillIds: ['DRILL-101', 'DRILL-404'] },
    ]);
  });
});
