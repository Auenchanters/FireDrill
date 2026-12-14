import { beforeEach, describe, expect, it, vi } from 'vitest';
import drill101Json from '../../src/demo/drills/DRILL-101.json';
import incidents from '../../src/demo/incidents.json';
import { mapJiraIssueToIncident } from '../../src/services/jira';

const insertDrillMock = vi.fn();
const upsertIncidentMock = vi.fn();
const getIncidentMock = vi.fn();
const nextDrillIdMock = vi.fn();
const getJiraIssueMock = vi.fn();
const getAllSettingsMock = vi.fn();

vi.mock('../../src/services/db', () => ({
  getAllSettings: (...args: unknown[]) => getAllSettingsMock(...args),
  nextDrillId: (...args: unknown[]) => nextDrillIdMock(...args),
  insertDrill: (...args: unknown[]) => insertDrillMock(...args),
  upsertIncident: (...args: unknown[]) => upsertIncidentMock(...args),
  getIncident: (...args: unknown[]) => getIncidentMock(...args),
}));

vi.mock('../../src/services/jira', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/services/jira')>(),
  getJiraIssue: (...args: unknown[]) => getJiraIssueMock(...args),
}));

import { saveDraftScenario } from '../../src/services/drafting';
import type { DraftOutcome } from '../../src/services/drafting';

const text = (o: DraftOutcome) => (o.ok ? `Saved draft ${o.drillId}` : o.errors.join('\n'));
const json = (x: unknown) => JSON.parse(JSON.stringify(x)) as Record<string, unknown>;
const saveDrillHandler = async (p: { issueKey: string; scenario: unknown }) =>
  text(await saveDraftScenario(p.issueKey, json(p.scenario), 'template'));

describe('saving a draft drill (FD-033)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    nextDrillIdMock.mockResolvedValue('DRILL-104');
    insertDrillMock.mockResolvedValue(true);
    getIncidentMock.mockResolvedValue(null);
    getJiraIssueMock.mockImplementation(async (key: string) => ({ key, fields: { summary: 'Visible' } }));
    getAllSettingsMock.mockResolvedValue({ demoMode: false });
  });

  it('refuses a source the user cannot open, unless it is an enabled demo incident', async () => {
    getJiraIssueMock.mockResolvedValue(null);
    const save = (issueKey: string) =>
      saveDrillHandler({ issueKey, scenario: drill101Json });

    // An unknown key, a cached real issue after access was revoked, and demo data switched off.
    for (const saved of [null, { ...incidents[0], id: 'OPS-7', isDemo: false }, incidents[0]]) {
      getIncidentMock.mockResolvedValue(saved);
      expect(await save(saved?.id ?? 'OPS-404')).toContain('does not exist or you cannot open it');
    }
    expect(insertDrillMock).not.toHaveBeenCalled();

    getAllSettingsMock.mockResolvedValue({ demoMode: true });
    expect(await save(incidents[0].id)).toContain('Saved draft DRILL-104');
  });

  it('assigns nextDrillId, forces draft/template, validates, and saves the scenario', async () => {
    const raw = json(drill101Json);
    raw.drillId = 'DRILL-000';
    raw.status = 'published'; // must be overridden to draft
    raw.createdBy = 'human'; // must be overridden to template

    const out = await saveDraftScenario('INC-251', raw, 'template');

    expect(out).toEqual({ ok: true, drillId: 'DRILL-104', title: raw.title, serviceName: raw.serviceName });
    expect(insertDrillMock).toHaveBeenCalledTimes(1);
    const saved = insertDrillMock.mock.calls[0][0];
    expect(saved.drillId).toBe('DRILL-104');
    expect(saved.status).toBe('draft');
    expect(saved.createdBy).toBe('template');
    expect(saved.sourceIncidentId).toBe('INC-251');
  });

  it('gives up without claiming success when no drill ID can be reserved', async () => {
    insertDrillMock.mockResolvedValue(false);
    await expect(saveDraftScenario('INC-251', json(drill101Json), 'template')).rejects.toThrow('No free drill ID');
    expect(upsertIncidentMock).not.toHaveBeenCalled();
  });

  it('returns validation errors and does NOT save invalid scenarios', async () => {
    const bad = json(drill101Json) as { nodes: { n2: { choices: { nextNodeId: string }[] } } };
    bad.nodes.n2.choices[0].nextNodeId = 'n9';

    const out = await saveDraftScenario('INC-251', bad as unknown as Record<string, unknown>, 'template');

    expect(out.ok).toBe(false);
    expect(text(out)).toContain("nextNodeId 'n9' does not exist");
    expect(insertDrillMock).not.toHaveBeenCalled();
  });

  it.each([
    ['a demo incident', incidents[0]],
    ['a published drill', { ...incidents[0], id: 'OPS-7', jiraIssueKey: 'OPS-7', isDemo: false }],
  ] as const)('does not replace a link on %s while saving a draft', async (_, incident) => {
    getIncidentMock.mockResolvedValue(incident);
    const out = await saveDrillHandler({ issueKey: incident.id, scenario: drill101Json });
    expect(out).toContain('Saved draft DRILL-104');
    expect(insertDrillMock).toHaveBeenCalledOnce();
    expect(upsertIncidentMock).not.toHaveBeenCalled();
  });

  it('stores only the Jira snapshot for a new source, without proposed guidance or a draft link', async () => {
    const issue = { key: 'OPS-7', fields: {
      summary: 'Indexing stopped', description: 'Trap: Restarting the indexer', created: '2026-12-01T09:00:00Z',
      assignee: { accountId: 'acc-1', displayName: 'Real Person' },
    } };
    getJiraIssueMock.mockResolvedValue(issue);
    const out = await saveDrillHandler({ issueKey: issue.key, scenario: drill101Json });
    expect(out).toContain('Saved draft DRILL-104');
    expect(getJiraIssueMock).toHaveBeenCalledWith(issue.key, 'asUser');
    expect(upsertIncidentMock).toHaveBeenCalledWith({ ...mapJiraIssueToIncident(issue), resolvedBy: [] });
    expect(JSON.stringify(upsertIncidentMock.mock.calls)).not.toMatch(/acc-1|Real Person/);
  });
});
