import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handler as match } from '../../src/actions/matchPastIncident';
import checkout from '../../src/demo/drills/DRILL-101.json';
import demo from '../../src/demo/incidents.json';
import { getAllSettings, getIncident, listDrills, listIncidents } from '../../src/services/db';
import { isJudgeEdition } from '../../src/services/editionFlags';
import { loadIncidentDetails } from '../../src/services/drafting';
import { listMergedIncidents } from '../../src/services/incidents';
import { textToAdf } from '../../src/services/jira';
import type { DrillScenario, IncidentMemory } from '../../src/shared/types';

const { userJira, appJira, userConfluence } = vi.hoisted(() => ({
  userJira: vi.fn(), appJira: vi.fn(), userConfluence: vi.fn(),
}));
vi.mock('@forge/api', () => ({
  default: {
    asUser: () => ({ requestJira: userJira, requestConfluence: userConfluence }),
    asApp: () => ({ requestJira: appJira }),
  },
  getAppContext: () => ({ installationAri: 'installation/test' }),
  // Like the real one, encodes values but not the address itself.
  route: (parts: TemplateStringsArray, ...values: string[]) =>
    String.raw(parts, ...values.map(encodeURIComponent)),
}));
vi.mock('../../src/services/db', () => ({
  getAllSettings: vi.fn(), getIncident: vi.fn(), listDrills: vi.fn(), listIncidents: vi.fn(),
}));
// Exercise the shared parser with synthetic Judge responses even in the Marketplace matrix job.
// The integration suite and deploy-editions tests use the actual edition transport.
vi.mock('../../src/services/edition.generated', () => ({
  requestPageSearch: (cql: string) => userConfluence(`/search?cql=${encodeURIComponent(cql)}`),
}));
vi.mock('../../src/services/editionFlags', () => ({ isJudgeEdition: vi.fn() }));

const settings = {
  demoMode: false, automaticComments: false, matchThreshold: 60, incidentIssueType: 'Incident',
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
  if (path.endsWith('/remotelink')) return ok([]);
  throw new Error('Unexpected Jira route');
}

// A short text form of the result, so each visibility rule below reads the same as before.
async function details(payload: { issueKey?: string; inputs?: { issueKey?: string }; context?: unknown }) {
  const found = await loadIncidentDetails(payload.issueKey ?? payload.inputs?.issueKey ?? '');
  return found ? `FOUND\n${JSON.stringify(found)}` : "FireDrill couldn't find incident";
}

function unpack(output: string) {
  if (!output.startsWith('FOUND\n')) throw new Error(`Expected incident details, got ${output}`);
  return JSON.parse(output.slice(6)) as { incident: IncidentMemory; postmortem: string; services: string[] };
}

describe('incident details for drafting: visibility (FD-033)', () => {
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
    userConfluence.mockResolvedValue({ ok: false, status: 404 });
  });

  afterEach(() => vi.restoreAllMocks());

  it.each([401, 403, 404, 500])('never reuses app access after a user HTTP %i', async (status) => {
    expect(await listMergedIncidents('asApp')).toMatchObject([{ id: issue.key }]);
    appJira.mockClear();
    userJira.mockResolvedValue({ ok: false, status });
    expect(await details({ issueKey: issue.key })).toContain("couldn't find incident");
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failed = await match({ symptom: 'Visible issue search-api' });
    expect(failed).toContain("couldn't search past incidents");
    expect(failed).not.toMatch(/0 incidents in memory|Stored|DRILL-407|FOUND/);
    expect(failed).not.toContain(issue.key);
    expect(log).toHaveBeenCalledWith('match-past-incident failed:', expect.any(Error));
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
    expect(hidden).not.toMatch(/Stored|DRILL-407|FOUND/);
    expect(userJira).toHaveBeenCalledWith(expect.stringContaining(`/issue/${saved.id}?`), expect.anything());
    expect(appJira).not.toHaveBeenCalled();
    expect(listDrills).not.toHaveBeenCalled();
    expect(userConfluence).not.toHaveBeenCalled();
  });

  it('returns a stored demo incident only while demo mode is enabled', async () => {
    vi.mocked(getIncident).mockResolvedValue(demo[0]);
    vi.mocked(listDrills).mockResolvedValue([checkout as DrillScenario]);
    const payload = { issueKey: demo[0].id };
    expect(await details(payload)).toContain("couldn't find incident");
    vi.mocked(getAllSettings).mockResolvedValue({ ...settings, demoMode: true });
    expect(unpack(await details(payload)).incident).toEqual(demo[0]);
    expect(userConfluence).not.toHaveBeenCalled();
  });

  it('retains saved drill guidance on a visible issue and uses its current Jira text', async () => {
    userJira.mockImplementation(allowed);
    vi.mocked(listDrills).mockResolvedValue([{
      ...checkout as DrillScenario, drillId: 'DRILL-407', sourceIncidentId: issue.key,
      createdBy: 'template', doNotRepeatWarning: saved.trap, verifiedFixSummary: 'Published fix',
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
    expect(result.services).not.toContain(published.serviceName);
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

  describe('Confluence postmortem (FD-024)', () => {
    const SITE = 'https://team.atlassian.net/wiki';
    const page = (id: string, title: string, text: string) =>
      ({ id, title, body: { storage: { value: `<p>${text}</p>` } } });

    // Answers like Confluence: an ID search finds those pages, a title search finds anything similar.
    function connect(opts: { links?: string[]; pages: ReturnType<typeof page>[]; description?: boolean }) {
      userJira.mockImplementation((path: string) => {
        if (path.endsWith('/remotelink')) return ok((opts.links ?? []).map((url) => ({ object: { url } })));
        if (opts.description === false) return ok({ ...issue, fields: { summary: 'Visible' } });
        return allowed(path);
      });
      userConfluence.mockImplementation((path: string) => {
        const cql = decodeURIComponent(/cql=([^&]*)/.exec(path)?.[1] ?? '');
        const ids = /id in \(([^)]*)\)/.exec(cql)?.[1].split(', ');
        return ok({ results: opts.pages.filter((p) => !ids || ids.includes(p.id)), _links: { base: SITE } });
      });
    }
    const read = async () => unpack(await details({ issueKey: saved.id }));

    it('gives the drafter the Jira text and the linked postmortem together', async () => {
      connect({
        links: ['https://example.com/ticket/1', `${SITE}/spaces/OPS/pages/7/Design`, `${SITE}/spaces/OPS/pages/8/Report`],
        pages: [page('7', 'Search design', 'Not this'), page('8', 'Postmortem: empty index', 'The alias &amp; rebuild raced')],
      });
      const result = await read();
      expect(result.postmortem).toBe(
        'Verified fix: Current fix\n\nConfluence page "Postmortem: empty index": The alias & rebuild raced');
      expect(result.incident.verifiedFix).toBe('Current fix');
      expect(appJira).not.toHaveBeenCalled();
    });

    it('uses a linked page alone when Jira has no text, and never restores deleted Jira text', async () => {
      connect({
        links: [`${SITE}/pages/viewpage.action?pageId=8`], pages: [page('8', 'Search report', 'Current page')],
        description: false,
      });
      const result = await read();
      expect(result.postmortem).toBe('Confluence page "Search report": Current page');
      expect(result.incident.verifiedFix).toBe('');
    });

    it('otherwise finds a page by the exact issue key in its title', async () => {
      connect({ pages: [page('1', 'Postmortem OPS-70', 'Wrong'), page('2', 'DEVOPS-7 notes', 'Wrong'),
        page('3', 'Postmortem for another team', 'Wrong'), page('4', 'Postmortem ops-7: search', 'Right')] });
      expect((await read()).postmortem).toContain('Right');
      connect({ pages: [page('1', 'Postmortem OPS-70', 'Wrong'), page('3', 'Postmortem for another team', 'Wrong')] });
      expect((await read()).postmortem).toBe('Verified fix: Current fix');
    });

    it('ignores a link to another site, where the same number is a different page', async () => {
      connect({ links: ['https://other.atlassian.net/wiki/spaces/X/pages/8/Report'], pages: [page('8', 'Holiday plan', 'Wrong')] });
      expect((await read()).postmortem).toBe('Verified fix: Current fix');
    });

    it('keeps the Jira text when links or Confluence are unavailable', async () => {
      userJira.mockImplementation((path: string) =>
        path.endsWith('/remotelink') ? { ok: false, status: 403 } : allowed(path));
      userConfluence.mockRejectedValue(new Error('not installed'));
      expect((await read()).postmortem).toBe('Verified fix: Current fix');
    });

    it('never calls Confluence or reads links in the Marketplace edition', async () => {
      connect({ links: [`${SITE}/spaces/OPS/pages/8/R`], pages: [page('8', 'Postmortem', 'Hidden')] });
      vi.mocked(isJudgeEdition).mockReturnValue(false);
      expect((await read()).postmortem).toBe('Verified fix: Current fix');
      expect(userConfluence).not.toHaveBeenCalled();
      expect(userJira).not.toHaveBeenCalledWith(expect.stringContaining('/remotelink'), expect.anything());
    });

    it('decodes quotes, apostrophes, dashes, and single-pass ampersands in Confluence storage HTML', async () => {
      connect({
        links: [`${SITE}/spaces/OPS/pages/9/Postmortem`],
        pages: [
          page(
            '9',
            'Postmortem OPS-7',
            'Don&#39;t: flush &quot;promo-redis&quot; &mdash; it drops &amp;lt;all&amp;gt; cache. Verified fix: Set SWR=true.',
          ),
        ],
        description: false,
      });
      const result = await read();
      expect(result.postmortem).toBe(
        'Confluence page "Postmortem OPS-7": Don\'t: flush "promo-redis" - it drops &lt;all&gt; cache. Verified fix: Set SWR=true.',
      );
    });
  });
});
