// Round 8: unauthenticated entry points against the Forge resolver.
// Local only. Mocked boundaries, no network, no real Jira.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  getAllSettings: vi.fn(),
  getDrill: vi.fn(),
  listDrills: vi.fn(),
  listAttempts: vi.fn(),
  listIncidents: vi.fn(),
  insertAttempt: vi.fn(),
  changeDrillStatus: vi.fn(),
  setSetting: vi.fn(),
}));
const jira = vi.hoisted(() => ({
  isJiraAdmin: vi.fn(async () => false),
  getJiraIssue: vi.fn(),
  visibleIssueKeys: vi.fn(async () => new Set<string>()),
  listRecentIncidentIssues: vi.fn(async () => []),
  getSiteIssueTypes: vi.fn(async () => []),
}));
const incidentService = vi.hoisted(() => ({
  getRespondersForService: vi.fn(async () => []),
  listMergedIncidents: vi.fn(async () => []),
}));

vi.mock('../src/services/db', () => db);
vi.mock('../src/services/graph', () => ({ findRespondersViaGraph: vi.fn(async () => []) }));
vi.mock('../src/services/edition.generated', () => ({ requestPageSearch: vi.fn(), IS_JUDGE_EDITION: false }));
vi.mock('../src/services/jira', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/services/jira')>()),
  ...jira,
}));
vi.mock('../src/services/incidents', () => incidentService);
vi.mock('../src/services/readiness', () => ({ loadReadiness: vi.fn(async () => []) }));
vi.mock('../src/services/demo', () => ({ loadDemo: vi.fn(), clearDemo: vi.fn() }));
vi.mock('../src/services/drafting', () => ({ draftDrillFromIncident: vi.fn() }));
vi.mock('../src/services/confluence', () => ({ findConfluencePage: vi.fn(), visiblePageIds: vi.fn(async () => new Set()) }));
vi.mock('../src/services/editionFlags', () => ({ isJudgeEdition: vi.fn(() => false) }));
vi.mock('@forge/api', () => ({
  default: { asUser: vi.fn(), asApp: vi.fn() },
  getAppContext: () => ({ appAri: 'app/test', installationAri: 'installation/test' }),
  route: String.raw,
}));

import { handler as resolver } from '../src/resolvers/index';

const note = (s: string) => console.log('R8-AUTH> ' + s);
const settings = {
  demoMode: false, automaticComments: false, matchThreshold: 60,
  incidentIssueType: 'Incident', incidentLabel: 'incident', onboarded: true,
};
const keys = [
  'getContextInfo', 'listDrills', 'getDrill', 'resolveSource', 'startAttempt', 'choose',
  'finishAttempt', 'draftDrillFromIncident', 'publishDrill', 'retireDrill', 'getReadiness',
  'getIssueMatch', 'loadDemoDrills', 'clearDemo', 'getSettings', 'saveSettings',
  'listIncidentIssues',
];

function invoke(functionKey: string, principal?: { accountId?: string }) {
  return resolver(
    { call: { functionKey, payload: {} }, context: { cloudId: 'cloud-1' } } as any,
    { principal } as any,
  );
}

describe('R8-AUTH — resolver entry points require a signed-in caller', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.getAllSettings.mockResolvedValue(settings);
    db.getDrill.mockResolvedValue(null);
    db.listDrills.mockResolvedValue([]);
    db.listAttempts.mockResolvedValue([]);
    db.listIncidents.mockResolvedValue([]);
  });

  it('rejects every resolver when the principal is missing or has no account ID', async () => {
    const bypassed: string[] = [];
    for (const principal of [undefined, {}, { accountId: '' }, { accountId: '   ' }]) {
      for (const key of keys) {
        try {
          await invoke(key, principal);
          bypassed.push(`${key} (${JSON.stringify(principal)})`);
        } catch (err) {
          expect(String(err)).toContain('Sign in to use FireDrill.');
        }
      }
    }
    note(`R8-AUTH unauthenticated calls that ran a handler: ${bypassed.join(' | ') || 'none'}`);
    expect(bypassed).toEqual([]);
    // No handler ran, so no database read happened.
    expect(db.getAllSettings).not.toHaveBeenCalled();
    expect(db.listDrills).not.toHaveBeenCalled();
    expect(db.getDrill).not.toHaveBeenCalled();
    expect(jira.getJiraIssue).not.toHaveBeenCalled();
  });

  it('allows a signed-in caller to reach the handler', async () => {
    const info = await invoke('getContextInfo', { accountId: 'user-1' }) as Record<string, unknown>;
    expect(info).toMatchObject({ isJudgeEdition: false, demoMode: false });
    note('R8-AUTH signed-in getContextInfo allowed');
  });
});
