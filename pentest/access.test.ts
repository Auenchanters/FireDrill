// ATK-06: access-control attacks against src/services/access.ts with Forge platform boundaries mocked.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DrillScenario } from '../src/shared/types';

const db = vi.hoisted(() => ({
  getAllSettings: vi.fn(),
  getDrill: vi.fn(),
  listDrills: vi.fn(),
}));
const jira = vi.hoisted(() => ({
  getJiraIssue: vi.fn(),
  isJiraAdmin: vi.fn(),
  visibleIssueKeys: vi.fn(),
}));
const confluence = vi.hoisted(() => ({ visiblePageIds: vi.fn() }));

vi.mock('../src/services/db', () => db);
vi.mock('../src/services/confluence', () => confluence);
vi.mock('../src/services/jira', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/services/jira')>()),
  ...jira,
}));

import { requireAdmin, visibleDrill, filterVisibleDrills } from '../src/services/access';

const note = (s: string) => console.log('ATTACK> ' + s);
const settings = { demoMode: false } as any;
const drill = (over: Partial<DrillScenario> & Record<string, unknown> = {}): any => ({
  drillId: 'DRILL-500', title: 't', serviceName: 'orders-api', sourceIncidentId: 'OPS-1',
  status: 'published', createdBy: 'template', nodes: {}, services: [], ...over,
});

describe('ATK-06 access control', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.getAllSettings.mockResolvedValue(settings);
    jira.visibleIssueKeys.mockImplementation(async (keys: string[]) => new Set(keys.map(k => k.toUpperCase())));
    confluence.visiblePageIds.mockResolvedValue(new Set());
  });

  it('admin gate rejects a non-admin and a failed permission check', async () => {
    jira.isJiraAdmin.mockResolvedValue(false);
    await expect(requireAdmin()).rejects.toThrow(/administrator/i);
    jira.isJiraAdmin.mockRejectedValue(new Error('network'));
    await expect(requireAdmin()).rejects.toThrow();
    jira.isJiraAdmin.mockResolvedValue(true);
    await expect(requireAdmin()).resolves.toBeUndefined();
    note('ATK-06 requireAdmin: non-admin and error paths both deny; admin passes');
  });

  it('hidden, retired and mismatched drills are not readable', async () => {
    db.getDrill.mockResolvedValue(drill({ status: 'retired' }));
    expect(await visibleDrill('DRILL-500')).toBeNull();
    db.getDrill.mockResolvedValue(drill());
    jira.getJiraIssue.mockResolvedValue(null);
    expect(await visibleDrill('DRILL-500')).toBeNull();
    jira.getJiraIssue.mockResolvedValue({ key: 'OPS-999' });
    expect(await visibleDrill('DRILL-500')).toBeNull();
    jira.getJiraIssue.mockResolvedValue({ key: 'OPS-1' });
    expect(await visibleDrill('DRILL-500')).not.toBeNull();
    note('ATK-06 visibleDrill: retired/hidden/mismatched => null; visible source => readable');
  });

  it('malformed or injected drill IDs are rejected before any lookup', async () => {
    for (const id of ["DRILL-101' OR 1=1 --", 'DRILL-1', 'DRILL-12345678901', '../../etc', 123, null, undefined]) {
      expect(await visibleDrill(id as any)).toBeNull();
    }
    expect(db.getDrill).not.toHaveBeenCalled();
    note('ATK-06 visibleDrill: 7 malformed IDs rejected before DB access');
  });

  it('filterVisibleDrills drops drills whose source incident is not visible', async () => {
    jira.visibleIssueKeys.mockResolvedValue(new Set(['OPS-1']));
    const visible = await filterVisibleDrills([drill({ drillId: 'DRILL-501', sourceIncidentId: 'OPS-1' }), drill({ drillId: 'DRILL-502', sourceIncidentId: 'OPS-2' })], false);
    expect(visible.map(d => d.drillId)).toEqual(['DRILL-501']);
    note('ATK-06 filterVisibleDrills: hidden source OPS-2 removed, visible OPS-1 kept');
  });

  it('documents the sample-copy sharing rule (sampleSource visible without demoMode)', async () => {
    const copy = drill({ drillId: 'DRILL-503', createdBy: 'template', sampleSource: true, sourceIncidentId: 'INC-204' });
    const visible = await filterVisibleDrills([copy], false);
    note(`ATK-06 sample-sourced copy visible while demoMode=false: ${visible.length === 1} (documented in SECURITY.md)`);
    expect(visible.length).toBe(1);
  });

  it('a Confluence-sourced drill is hidden when the caller cannot see its page', async () => {
    db.getDrill.mockResolvedValue(drill({ status: 'published', createdBy: 'human', sourcePageId: '12345' } as any));
    confluence.visiblePageIds.mockResolvedValue(new Set());
    expect(await visibleDrill('DRILL-500')).toBeNull();
    confluence.visiblePageIds.mockResolvedValue(new Set(['12345']));
    jira.getJiraIssue.mockResolvedValue({ key: 'OPS-1' });
    expect(await visibleDrill('DRILL-500')).not.toBeNull();
    note('ATK-06 Confluence page ACL: unreadable page hides the drill; readable page allows it');
  });
});
