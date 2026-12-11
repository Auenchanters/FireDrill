import { beforeEach, describe, expect, it, vi } from 'vitest';
import drill101Json from '../../src/demo/drills/DRILL-101.json';

const upsertDrillMock = vi.fn();
const upsertIncidentMock = vi.fn();
const getIncidentMock = vi.fn();
const nextDrillIdMock = vi.fn();
const getJiraIssueMock = vi.fn();

vi.mock('../../src/services/db', () => ({
  nextDrillId: (...args: unknown[]) => nextDrillIdMock(...args),
  upsertDrill: (...args: unknown[]) => upsertDrillMock(...args),
  upsertIncident: (...args: unknown[]) => upsertIncidentMock(...args),
  getIncident: (...args: unknown[]) => getIncidentMock(...args),
}));

vi.mock('../../src/services/jira', () => ({
  getJiraIssue: (...args: unknown[]) => getJiraIssueMock(...args),
  mapJiraIssueToIncident: vi.fn(),
}));

import { handler as saveDrillHandler } from '../../src/actions/saveDrillScenario';

describe('save-drill-scenario action (FD-033)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    nextDrillIdMock.mockResolvedValue('DRILL-104');
    getIncidentMock.mockResolvedValue(null);
    getJiraIssueMock.mockResolvedValue(null);
  });

  it('assigns nextDrillId, forces draft/rovo, validates, and saves valid scenario JSON', async () => {
    const raw = JSON.parse(JSON.stringify(drill101Json));
    raw.drillId = 'DRILL-000';
    raw.status = 'published'; // must be overridden to draft
    raw.createdBy = 'human'; // must be overridden to rovo

    const out = await saveDrillHandler({
      issueKey: 'INC-251',
      scenarioJson: '```json\n' + JSON.stringify(raw) + '\n```',
    });

    expect(out).toContain('Saved draft DRILL-104');
    expect(out).toContain('"ok": true');
    expect(out).toContain('"drillId": "DRILL-104"');
    expect(upsertDrillMock).toHaveBeenCalledTimes(1);
    const saved = upsertDrillMock.mock.calls[0][0];
    expect(saved.drillId).toBe('DRILL-104');
    expect(saved.status).toBe('draft');
    expect(saved.createdBy).toBe('rovo');
    expect(saved.sourceIncidentId).toBe('INC-251');
  });

  it('returns numbered validation errors and does NOT save invalid scenarios', async () => {
    const bad = JSON.parse(JSON.stringify(drill101Json));
    bad.nodes.n2.choices[0].nextNodeId = 'n9';

    const out = await saveDrillHandler({
      issueKey: 'INC-251',
      scenarioJson: JSON.stringify(bad),
    });

    expect(out).toContain('The drill was NOT saved.');
    expect(out).toContain("nextNodeId 'n9' does not exist");
    expect(out).toContain('"ok": false');
    expect(upsertDrillMock).not.toHaveBeenCalled();
  });

  it('returns structured error without throwing on malformed JSON', async () => {
    const out = await saveDrillHandler({
      issueKey: 'INC-251',
      scenarioJson: '{not valid json',
    });

    expect(out).toContain('The drill was NOT saved.');
    expect(out).toContain('not valid JSON');
    expect(upsertDrillMock).not.toHaveBeenCalled();
  });
});
