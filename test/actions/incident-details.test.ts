import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handler as details } from '../../src/actions/getIncidentDetails';
import { handler as match } from '../../src/actions/matchPastIncident';
import checkout from '../../src/demo/drills/DRILL-101.json';
import demo from '../../src/demo/incidents.json';
import { findConfluencePage } from '../../src/services/confluence';
import { getAllSettings, getIncident, listDrills, listIncidents } from '../../src/services/db';
import { isJudgeEdition } from '../../src/services/editionFlags';
import { findLinkedPagesViaGraph } from '../../src/services/graph';
import { listMergedIncidents } from '../../src/services/incidents';
import { textToAdf } from '../../src/services/jira';
import type { DrillScenario, IncidentMemory } from '../../src/shared/types';

const { userJira, appJira } = vi.hoisted(() => ({ userJira: vi.fn(), appJira: vi.fn() }));
vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({ requestJira: userJira }),
    asApp: () => ({ requestJira: appJira }),
  },
  getAppContext: () => ({ installationAri: 'installation/test' }),
  route: String.raw,
}));
vi.mock('../../src/services/db', () => ({
  getAllSettings: vi.fn(), getIncident: vi.fn(), listDrills: vi.fn(), listIncidents: vi.fn(),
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

function ok(body: unknown) {
  return { ok: true, json: async () => body };
}

function allowed(path: string) {
  if (path.endsWith('/issuetype')) return ok([{ name: 'Bug' }]);
  if (path.endsWith('/search/jql')) return ok({ issues: [issue] });
  if (path.includes(`/issue/${issue.key}?`)) return ok(issue);
  throw new Error('Unexpected Jira route');
}

function unpack(output: string) {
  const json = output.split('```json\n')[1]?.split('\n```')[0];
  if (!json) throw new Error(`Expected incident details, got ${output}`);
  return JSON.parse(json) as { incident: IncidentMemory; postmortem: string; services: string[] };
}

describe('get-incident-details visibility (FD-033)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.mocked(getAllSettings).mockResolvedValue(settings);
    vi.mocked(getIncident).mockResolvedValue(saved);
    vi.mocked(listIncidents).mockResolvedValue([saved]);
    userJira.mockResolvedValue({ ok: false, status: 404 });
    appJira.mockImplementation(allowed);
    vi.mocked(listDrills).mockResolvedValue([]);
    vi.mocked(isJudgeEdition).mockReturnValue(true);
    vi.mocked(findLinkedPagesViaGraph).mockResolvedValue([]);
    vi.mocked(findConfluencePage).mockResolvedValue(null);
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([401, 403, 404, 500])('never reuses app access after a user HTTP %i', async (status) => {
    expect(await listMergedIncidents('asApp')).toMatchObject([{ id: issue.key }]);
    appJira.mockClear();
    userJira.mockResolvedValue({ ok: false, status });
    expect(await details({ issueKey: issue.key })).toContain("couldn't find incident");
    expect(await match({ symptom: 'Visible issue search-api' })).toContain('0 incidents in memory');
    expect(appJira).not.toHaveBeenCalled();

    userJira.mockImplementation(allowed);
    expect(unpack(await details({ issueKey: issue.key })).incident.id).toBe(issue.key);
    expect(await match({ symptom: 'Visible issue search-api' })).toContain(issue.key);
  });

  it.each([true, false])('treats an inaccessible real issue like a missing issue with demoMode=%s', async (demoMode) => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode });
    const payload = { inputs: { issueKey: saved.id }, context: { cloudId: 'site' } };
    const hidden = await details(payload);
    vi.mocked(getIncident).mockResolvedValue(null);
    expect(hidden).toEqual(await details(payload));
    expect(hidden).toContain("couldn't find incident");
    expect(hidden).not.toMatch(/Stored|DRILL-407|```json/);
    expect(userJira).toHaveBeenCalledWith(expect.stringContaining(`/issue/${saved.id}?`), expect.anything());
    expect(appJira).not.toHaveBeenCalled();
    expect(listDrills).not.toHaveBeenCalled();
    expect(findLinkedPagesViaGraph).not.toHaveBeenCalled();
    expect(findConfluencePage).not.toHaveBeenCalled();
  });

  it('returns a stored demo incident only while demo mode is enabled', async () => {
    vi.mocked(getIncident).mockResolvedValue(demo[0]);
    vi.mocked(listDrills).mockResolvedValue([checkout as DrillScenario]);
    const payload = { issueKey: demo[0].id };
    expect(await details(payload)).toContain("couldn't find incident");
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    expect(unpack(await details(payload)).incident).toEqual(demo[0]);
  });

  it('retains saved drill guidance on a visible issue and uses its current Jira text', async () => {
    userJira.mockImplementation(allowed);
    vi.mocked(listDrills).mockResolvedValue([{
      ...checkout as DrillScenario, drillId: 'DRILL-407', sourceIncidentId: issue.key,
      createdBy: 'rovo', doNotRepeatWarning: saved.trap, verifiedFixSummary: 'Published fix',
    }]);
    const result = unpack(await details({ issueKey: saved.id }));
    expect(result.incident).toMatchObject({
      id: saved.id, title: issue.fields.summary, trap: saved.trap,
      verifiedFix: 'Current fix', drillId: saved.drillId, isDemo: false,
    });
    expect(result.postmortem).toBe('Verified fix: Current fix');
  });

  it('omits cached draft links and proposals while retaining Jira guidance', async () => {
    userJira.mockImplementation(allowed);
    const result = unpack(await details({ issueKey: saved.id }));
    expect(result.incident).toMatchObject({ id: saved.id, verifiedFix: 'Current fix', trap: '' });
    expect(result.incident.drillId).toBeUndefined();
  });

  it('does not show a draft link on a demo source that has never had a published drill', async () => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    vi.mocked(getIncident).mockResolvedValue({ ...demo[3], drillId: 'DRILL-407' });
    expect(unpack(await details({ issueKey: demo[3].id })).incident).toEqual(demo[3]);
  });

  it('does not reveal services from unrelated drafts when describing a visible issue', async () => {
    userJira.mockImplementation(allowed);
    const published = checkout as DrillScenario;
    const draft: DrillScenario = {
      ...published, sourceIncidentId: 'HIDDEN-1', status: 'draft',
      services: [{ name: 'unreviewed-service', dependsOn: [] }],
    };
    vi.mocked(listDrills).mockImplementation(async (filter) =>
      [draft, published].filter((drill) => !filter?.status || drill.status === filter.status));
    const result = unpack(await details({ issueKey: saved.id }));
    expect(result.services).toContain(saved.service);
    expect(result.services).toContain(published.serviceName);
    expect(result.services).not.toContain('unreviewed-service');
  });

  it('does not attach a different issue’s stored data when Jira resolves another key', async () => {
    userJira.mockResolvedValue(ok({ ...issue, key: 'NEW-2' }));
    const output = await details({ issueKey: saved.id });
    expect(unpack(output).incident.id).toBe('NEW-2');
    expect(output).not.toMatch(/Stored|DRILL-407/);
  });

  it('does not mix demo guidance into a visible Jira issue with the same key', async () => {
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    vi.mocked(getIncident).mockResolvedValue(demo[0]);
    vi.mocked(listDrills).mockResolvedValue([checkout as DrillScenario]);
    userJira.mockResolvedValue(ok({ ...issue, key: demo[0].id }));
    const result = unpack(await details({ issueKey: demo[0].id }));
    expect(result.incident).toMatchObject({ isDemo: false, trap: '', verifiedFix: 'Current fix' });
    expect(result.incident.drillId).toBeUndefined();
  });

  it('checks a linked page as the user instead of restoring deleted Jira text', async () => {
    userJira.mockResolvedValue(ok({ ...issue, fields: { summary: 'Visible' } }));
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
