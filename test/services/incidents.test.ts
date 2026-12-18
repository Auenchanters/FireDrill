import { beforeEach, describe, expect, it, vi } from 'vitest';
import checkout from '../../src/demo/drills/DRILL-101.json';
import demo from '../../src/demo/incidents.json';
import { getAllSettings, listDrills, listIncidents } from '../../src/services/db';
import { listMergedIncidents } from '../../src/services/incidents';
import { searchResolvedIncidents, UNKNOWN_SERVICE } from '../../src/services/jira';
import type { DrillScenario, IncidentMemory } from '../../src/shared/types';

vi.mock('../../src/services/db', () => ({
  getAllSettings: vi.fn(),
  listDrills: vi.fn(),
  listIncidents: vi.fn(),
}));
vi.mock('../../src/services/jira', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/services/jira')>(),
  searchResolvedIncidents: vi.fn(),
}));

const settings = {
  demoMode: false, automaticComments: false, matchThreshold: 60, incidentIssueType: 'Incident',
  incidentLabel: 'incident', onboarded: true,
};

const visible: IncidentMemory = {
  id: 'OPS-7', jiraIssueKey: 'OPS-7', service: 'search-api',
  title: 'Empty index', symptoms: 'EmptyIndexError', trap: '', verifiedFix: '',
  occurredAt: '2026-12-04T00:00:00Z', resolvedBy: [], isDemo: false,
};
const saved: IncidentMemory = {
  ...visible, title: 'Old title', postmortem: 'Old description',
  resolvedBy: [{ accountId: 'old', displayName: 'Previous assignee' }],
  trap: 'Restart search', verifiedFix: 'Restore the alias',
  drillId: 'DRILL-407', runbookRef: 'Search recovery',
};
const reviewed: DrillScenario = {
  ...checkout as DrillScenario,
  sourceIncidentId: visible.id, drillId: 'DRILL-407', createdBy: 'template', serviceName: visible.service,
  doNotRepeatWarning: saved.trap, verifiedFixSummary: saved.verifiedFix, runbookRef: saved.runbookRef,
};

describe('Jira visibility in incident memory (FD-025)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAllSettings).mockResolvedValue(settings);
    vi.mocked(listIncidents).mockResolvedValue([saved, demo[0]]);
    vi.mocked(listDrills).mockResolvedValue([reviewed, checkout as DrillScenario]);
    vi.mocked(searchResolvedIncidents).mockResolvedValue([]);
  });

  it.each(['asUser', 'asApp'] as const)('excludes cached real issues absent from the %s search', async (mode) => {
    // Jira also returns an empty list on a failed search.
    expect(await listMergedIncidents(mode)).toEqual([]);
    expect(searchResolvedIncidents).toHaveBeenCalledWith(settings, mode);
  });

  it('enables only synthetic fallback when Jira returns nothing in demo mode', async () => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    expect(await listMergedIncidents()).toEqual([demo[0]]);
  });

  it('keeps only visible keys, enriches them once and sorts by current resolution date', async () => {
    const newer = {
      ...visible, id: 'OPS-9', jiraIssueKey: 'OPS-9', occurredAt: '2026-12-06T00:00:00Z',
    };
    const hidden = { ...saved, id: 'OPS-8', jiraIssueKey: 'OPS-8' };
    vi.mocked(listIncidents).mockResolvedValue([hidden, saved]);
    vi.mocked(searchResolvedIncidents).mockResolvedValue([visible, newer]);
    expect(await listMergedIncidents()).toEqual([newer, {
      ...visible, trap: saved.trap, verifiedFix: saved.verifiedFix,
      drillId: saved.drillId, runbookRef: saved.runbookRef,
    }]);
  });

  it('uses the current Jira warning, fix and assignee when they have changed', async () => {
    const updated = {
      ...visible, trap: 'Current trap', verifiedFix: 'Current fix', postmortem: 'Current description',
      resolvedBy: [{ accountId: 'new', displayName: 'Current assignee' }],
    };
    vi.mocked(searchResolvedIncidents).mockResolvedValue([updated]);
    expect(await listMergedIncidents()).toEqual([{
      ...updated, drillId: saved.drillId, runbookRef: saved.runbookRef,
    }]);
  });

  it('does not restore lines removed from Jira while preserving separately saved drill guidance', async () => {
    vi.mocked(listIncidents).mockResolvedValue([{
      ...saved, postmortem: `Wrong move: ${saved.trap}`,
    }]);
    vi.mocked(searchResolvedIncidents).mockResolvedValue([visible]);
    expect(await listMergedIncidents()).toEqual([{
      ...visible, verifiedFix: saved.verifiedFix, drillId: saved.drillId, runbookRef: saved.runbookRef,
    }]);
  });

  it('never attaches stored data from a different Jira key to a visible issue', async () => {
    vi.mocked(listIncidents).mockResolvedValue([{ ...saved, jiraIssueKey: 'PRIVATE-1' }]);
    vi.mocked(listDrills).mockResolvedValue([{ ...reviewed, sourceIncidentId: 'PRIVATE-1' }]);
    vi.mocked(searchResolvedIncidents).mockResolvedValue([visible]);
    expect(await listMergedIncidents()).toEqual([visible]);
  });

  it('prefers a visible real issue over demo data with the same key', async () => {
    const real = { ...visible, id: demo[0].id, jiraIssueKey: demo[0].id };
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    vi.mocked(searchResolvedIncidents).mockResolvedValue([real]);
    expect(await listMergedIncidents()).toEqual([real]);
  });

  it.each(['asUser', 'asApp'] as const)('ignores legacy draft advice for %s, even if the drill ID exists for another source', async (mode) => {
    vi.mocked(searchResolvedIncidents).mockResolvedValue([visible]);
    vi.mocked(listDrills).mockResolvedValue([{ ...reviewed, sourceIncidentId: 'OTHER-1' }]);
    expect(await listMergedIncidents(mode)).toEqual([visible]);
    expect(listDrills).toHaveBeenCalledWith({ status: 'published', includeRetired: true });
  });

  it('chooses the highest numbered published drill for the visible source, even with a newer draft in memory', async () => {
    vi.mocked(searchResolvedIncidents).mockResolvedValue([visible]);
    vi.mocked(listIncidents).mockResolvedValue([{ ...saved, drillId: 'DRILL-1001', verifiedFix: 'Unreviewed' }]);
    vi.mocked(listDrills).mockResolvedValue([
      { ...reviewed, drillId: 'DRILL-1000', sourceIncidentId: 'ops-7', verifiedFixSummary: 'Reviewed' },
      { ...reviewed, drillId: 'DRILL-999' },
    ]);
    expect(await listMergedIncidents()).toMatchObject([{ drillId: 'DRILL-1000', verifiedFix: 'Reviewed' }]);
  });

  it('uses a published drill even when no incident snapshot was created', async () => {
    vi.mocked(listIncidents).mockResolvedValue([]);
    vi.mocked(searchResolvedIncidents).mockResolvedValue([visible]);
    expect(await listMergedIncidents()).toMatchObject([{
      id: visible.id, drillId: reviewed.drillId, trap: reviewed.doNotRepeatWarning,
      verifiedFix: reviewed.verifiedFixSummary, runbookRef: reviewed.runbookRef,
    }]);
  });

  it('takes the service from the published drill only when Jira has no component', async () => {
    const unlabelled = { ...visible, service: UNKNOWN_SERVICE };
    vi.mocked(searchResolvedIncidents).mockResolvedValue([unlabelled]);
    expect(await listMergedIncidents()).toMatchObject([{ id: visible.id, service: 'search-api' }]);

    vi.mocked(searchResolvedIncidents).mockResolvedValue([{ ...visible, service: 'search-web' }]);
    expect(await listMergedIncidents()).toMatchObject([{ id: visible.id, service: 'search-web' }]);

    // A draft is not reviewed yet, so its service name stays out as well.
    vi.mocked(listDrills).mockResolvedValue([{ ...reviewed, status: 'draft' }]);
    vi.mocked(searchResolvedIncidents).mockResolvedValue([unlabelled]);
    expect(await listMergedIncidents()).toEqual([unlabelled]);
  });

  it('restores the published demo link after a legacy save and removes draft-only links', async () => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    vi.mocked(listIncidents).mockResolvedValue([
      { ...demo[0], drillId: 'DRILL-408' }, { ...demo[3], drillId: 'DRILL-409' },
    ]);
    expect(await listMergedIncidents()).toEqual([demo[3], demo[0]]);
  });

  it('links a newly published demo drill without replacing the seeded incident’s own guidance', async () => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    vi.mocked(listIncidents).mockResolvedValue([demo[3]]);
    vi.mocked(listDrills).mockResolvedValue([{
      ...reviewed, createdBy: 'demo', sourceIncidentId: demo[3].id, serviceName: demo[3].service,
    }]);
    expect(await listMergedIncidents()).toEqual([{ ...demo[3], drillId: reviewed.drillId }]);
  });
});
