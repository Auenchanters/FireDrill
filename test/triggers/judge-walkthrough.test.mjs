import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import demoIncidents from '../../src/demo/incidents.json';
import checkoutDrill from '../../src/demo/drills/DRILL-101.json';
import {
  DEFAULT_SETTINGS,
  getAllSettings,
  hasLiveComment,
  listDrills,
  listIncidents,
  claimLiveComment,
} from '../../src/services/db';
import {
  getJiraIssue,
  mapJiraIssueToIncident,
  postJiraComment,
  searchResolvedIncidents,
  textToAdf,
} from '../../src/services/jira';
import { handler } from '../../src/triggers/liveMode';

// Keep Jira field mapping, incident merging, scoring and comment formatting real.
vi.mock('../../src/services/db', async (importOriginal) => ({
  DEFAULT_SETTINGS: (await importOriginal()).DEFAULT_SETTINGS,
  getAllSettings: vi.fn(),
  listDrills: vi.fn(),
  listIncidents: vi.fn(),
  hasLiveComment: vi.fn(),
  claimLiveComment: vi.fn(),
}));

vi.mock('../../src/services/jira', async (importOriginal) => ({
  ...await importOriginal(),
  getJiraIssue: vi.fn(),
  searchResolvedIncidents: vi.fn(),
  postJiraComment: vi.fn(),
}));

function markdown(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
}

const readme = markdown('../../README.md');
const blueprint = markdown('../../docs/BLUEPRINT.md');
const devpost = markdown('../../docs/DEVPOST.md');

function example(pattern) {
  const text = readme.match(pattern)?.[1];
  if (!text) throw new Error(`Missing judge example in README.md: ${pattern}`);
  return text;
}

const checkout = example(/\*\*Checkout summary\*\* `([^`]+)`/);
const search = example(/\*\*Search summary\*\* `([^`]+)`/);
const description = example(/\*\*Search description\*\*\s+```text\n([\s\S]+?)\n```/);
const followUp = example(/\*\*Search follow-up\*\* `([^`]+)`/);

function labelledBug(key, summary, fields = {}) {
  return { key, fields: { summary, labels: ['incident'], issuetype: { name: 'Bug' }, ...fields } };
}

function resolvedSearch(components = []) {
  return mapJiraIssueToIncident(labelledBug('OPS-41', search, {
    description: textToAdf(description),
    components,
    status: { statusCategory: { key: 'done' } },
  }));
}

async function expectOneComment(summary, incidentId, drillId) {
  const issue = labelledBug('OPS-42', summary);
  getJiraIssue.mockResolvedValue(issue);
  const event = { issue: { key: issue.key } };
  await handler(event);
  await handler(event); // Sequential redelivery should see the recorded comment.

  expect(postJiraComment).toHaveBeenCalledTimes(1);
  expect(postJiraComment).toHaveBeenCalledWith(issue.key, expect.any(String), 'asApp');
  expect(claimLiveComment).toHaveBeenCalledTimes(1);
  expect(claimLiveComment).toHaveBeenCalledWith(issue.key, incidentId);
  const text = postJiraComment.mock.calls[0][1];
  expect(text).toContain(`Best match: ${incidentId} (`);
  expect(text).toContain(`Practise it: ${drillId}`);
  return text;
}

describe('judge walkthrough at the default Live Mode threshold (FD-005)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    listDrills.mockResolvedValue([checkoutDrill]);
    const recorded = new Set();
    hasLiveComment.mockImplementation(async (key) => recorded.has(key));
    claimLiveComment.mockImplementation(async (key) => { recorded.add(key); return true; });
    postJiraComment.mockResolvedValue(true);
  });

  it('uses the same issue text in the blueprint sample, smoke test, judge steps and Devpost form', () => {
    for (const text of [checkout, search, description, followUp]) expect(devpost).toContain(text);
    const sample = blueprint.match(/### Sample incident text[\s\S]+?(?=\n---)/)?.[0];
    expect(sample).toContain(`Summary: \`${search}\``);
    expect(sample).toContain(description);
    const smoke = blueprint.match(/## 25\. Testing and QA[\s\S]+?(?=\n## 26\.)/)?.[0];
    expect(smoke).toContain(checkout);
    expect(smoke).toContain(followUp);
    const steps = blueprint.match(/\*\*Judge steps[^\n]+\n[\s\S]+?(?=\n\n)/)?.[0];
    expect(steps).toContain(checkout);
  });

  it.each([
    ['with only demo drills', []],
    ['after adding the judge’s own search incident', [resolvedSearch()]],
  ])('matches the checkout summary %s', async (_, resolved) => {
    getAllSettings.mockResolvedValue({ ...DEFAULT_SETTINGS, demoMode: true });
    listIncidents.mockResolvedValue(demoIncidents);
    searchResolvedIncidents.mockResolvedValue(resolved);

    const text = await expectOneComment(checkout, 'INC-204', 'DRILL-101');
    expect(text).toContain('DO NOT: Restarting the primary DB');
    expect(text).toContain('VERIFIED FIX: Set RETRY_JITTER=true');
  });

  it.each([
    ['without a Jira component', []],
    ['with a Jira component', [{ name: 'search-api' }]],
  ])('matches the new drill with demo off, %s', async (_, components) => {
    const resolved = resolvedSearch(components);
    // The published drill supplies its ID, and the service when Jira has no component.
    const saved = { ...resolved, service: 'search-api', drillId: 'DRILL-407' };
    getAllSettings.mockResolvedValue(DEFAULT_SETTINGS);
    listDrills.mockResolvedValue([{
      ...checkoutDrill, sourceIncidentId: resolved.id, drillId: saved.drillId,
      createdBy: 'template', serviceName: saved.service, runbookRef: undefined,
    }]);
    listIncidents.mockResolvedValue([saved]);
    searchResolvedIncidents.mockResolvedValue([resolved]);

    const text = await expectOneComment(followUp, resolved.id, saved.drillId);
    expect(searchResolvedIncidents).toHaveBeenCalledWith(DEFAULT_SETTINGS, 'asApp');
    expect(text).toContain(`Best match: ${resolved.id} (93%)`);
    expect(text).toContain('on search-api.');
    expect(text).toContain('DO NOT: On-call restarted search-api twice');
    expect(text).toContain('VERIFIED FIX: Point the search alias back to the previous index (products_v41)');
  });

  it('posts current Jira guidance without a cached draft link or proposed fix', async () => {
    const resolved = mapJiraIssueToIncident(labelledBug('OPS-41', search, {
      description: textToAdf(description.replace(/^Verified fix:.*$/m, '')),
    }));
    getAllSettings.mockResolvedValue(DEFAULT_SETTINGS);
    searchResolvedIncidents.mockResolvedValue([resolved]);
    listIncidents.mockResolvedValue([{ ...resolved, drillId: 'DRILL-407', verifiedFix: 'Unreviewed fix' }]);
    listDrills.mockResolvedValue([]);
    getJiraIssue.mockResolvedValue(labelledBug('OPS-42', followUp));
    await handler({ issueKey: 'OPS-42' });
    expect(postJiraComment).toHaveBeenCalledTimes(1);
    const text = postJiraComment.mock.calls[0][1];
    expect(text).toContain('DO NOT: On-call restarted search-api twice');
    expect(text).not.toMatch(/DRILL-407|Unreviewed fix/);
  });
});
