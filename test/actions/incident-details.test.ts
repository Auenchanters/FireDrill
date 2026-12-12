import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler as details } from '../../src/actions/getIncidentDetails';
import demo from '../../src/demo/incidents.json';
import { findConfluencePage } from '../../src/services/confluence';
import { getAllSettings, getIncident, listDrills } from '../../src/services/db';
import { isJudgeEdition } from '../../src/services/editionFlags';
import { findLinkedPagesViaGraph } from '../../src/services/graph';
import { getJiraIssue, textToAdf } from '../../src/services/jira';
import type { IncidentMemory } from '../../src/shared/types';

vi.mock('../../src/services/db', () => ({
  getAllSettings: vi.fn(), getIncident: vi.fn(), listDrills: vi.fn(),
}));
vi.mock('../../src/services/jira', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/services/jira')>(),
  getJiraIssue: vi.fn(),
}));
vi.mock('../../src/services/confluence', () => ({ findConfluencePage: vi.fn() }));
vi.mock('../../src/services/graph', () => ({ findLinkedPagesViaGraph: vi.fn() }));
vi.mock('../../src/services/editionFlags', () => ({ isJudgeEdition: vi.fn() }));

const settings = {
  demoMode: false, matchThreshold: 60, incidentIssueType: 'Incident',
  incidentLabel: 'incident', onboarded: true,
};
const saved: IncidentMemory = {
  id: 'OPS-7', jiraIssueKey: 'OPS-7', service: 'search-api',
  title: 'Stored title', symptoms: 'Stored symptoms', postmortem: 'Fix: Stored fix',
  trap: 'Stored warning', verifiedFix: 'Stored fix', drillId: 'DRILL-407',
  resolvedBy: [], occurredAt: '2026-12-04T00:00:00Z', isDemo: false,
};
const issue = {
  key: saved.id, id: '121', fields: {
    summary: 'Visible issue', description: textToAdf('Verified fix: Current fix'),
    components: [{ name: 'search-api' }],
  },
};

function unpack(output: string) {
  const json = output.split('```json\n')[1]?.split('\n```')[0];
  if (!json) throw new Error(`Expected incident details, got ${output}`);
  return JSON.parse(json) as { incident: IncidentMemory; postmortem: string };
}

describe('get-incident-details visibility (FD-033)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getAllSettings).mockResolvedValue(settings);
    vi.mocked(getIncident).mockResolvedValue(saved);
    vi.mocked(getJiraIssue).mockResolvedValue(null);
    vi.mocked(listDrills).mockResolvedValue([]);
    vi.mocked(isJudgeEdition).mockReturnValue(true);
    vi.mocked(findLinkedPagesViaGraph).mockResolvedValue([]);
    vi.mocked(findConfluencePage).mockResolvedValue(null);
  });

  it.each([true, false])('treats an inaccessible real issue like a missing issue with demoMode=%s', async (demoMode) => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode });
    const payload = { inputs: { issueKey: saved.id }, context: { cloudId: 'site' } };
    const hidden = await details(payload);
    vi.mocked(getIncident).mockResolvedValue(null);
    expect(hidden).toEqual(await details(payload));
    expect(hidden).toContain("couldn't find incident");
    expect(hidden).not.toMatch(/Stored|DRILL-407|```json/);
    expect(getJiraIssue).toHaveBeenCalledWith(saved.id, 'asUser');
    expect(listDrills).not.toHaveBeenCalled();
    expect(findLinkedPagesViaGraph).not.toHaveBeenCalled();
    expect(findConfluencePage).not.toHaveBeenCalled();
  });

  it('returns a stored demo incident only while demo mode is enabled', async () => {
    vi.mocked(getIncident).mockResolvedValue(demo[0]);
    const payload = { issueKey: demo[0].id };
    expect(await details(payload)).toContain("couldn't find incident");
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    expect(unpack(await details(payload)).incident).toEqual(demo[0]);
  });

  it('retains saved drill guidance on a visible issue and uses its current Jira text', async () => {
    vi.mocked(getJiraIssue).mockResolvedValue(issue);
    const result = unpack(await details({ issueKey: saved.id }));
    expect(result.incident).toMatchObject({
      id: saved.id, title: issue.fields.summary, trap: saved.trap,
      verifiedFix: 'Current fix', drillId: saved.drillId, isDemo: false,
    });
    expect(result.postmortem).toBe('Verified fix: Current fix');
  });

  it('does not attach a different issue’s stored data when Jira resolves another key', async () => {
    vi.mocked(getJiraIssue).mockResolvedValue({ ...issue, key: 'NEW-2' });
    const output = await details({ issueKey: saved.id });
    expect(unpack(output).incident.id).toBe('NEW-2');
    expect(output).not.toMatch(/Stored|DRILL-407/);
  });

  it('does not mix demo guidance into a visible Jira issue with the same key', async () => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    vi.mocked(getIncident).mockResolvedValue(demo[0]);
    vi.mocked(getJiraIssue).mockResolvedValue({ ...issue, key: demo[0].id });
    const result = unpack(await details({ issueKey: demo[0].id }));
    expect(result.incident).toMatchObject({ isDemo: false, trap: '', verifiedFix: 'Current fix' });
    expect(result.incident.drillId).toBeUndefined();
  });

  it('checks a linked page as the user instead of restoring deleted Jira text', async () => {
    vi.mocked(getJiraIssue).mockResolvedValue({ ...issue, fields: { summary: 'Visible' } });
    vi.mocked(findLinkedPagesViaGraph).mockResolvedValue([{ id: '8', title: 'Search report' }]);
    vi.mocked(findConfluencePage).mockResolvedValue({
      id: '8', title: 'Search report', excerpt: 'Current page', lastUpdated: null,
    });
    const result = unpack(await details({ issueKey: saved.id }, { cloudId: 'site' }));
    expect(findLinkedPagesViaGraph).toHaveBeenCalledWith('ari:cloud:jira:site:issue/121');
    expect(findConfluencePage).toHaveBeenCalledWith('Search report', 'asUser');
    expect(result.postmortem).toBe('Current page');
    expect(result.incident.verifiedFix).toBe('');
  });
});
