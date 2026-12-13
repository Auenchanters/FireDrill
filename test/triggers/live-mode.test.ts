import { beforeEach, describe, expect, it, vi } from 'vitest';
import incidentsJson from '../../src/demo/incidents.json';
import type { IncidentMemory } from '../../src/shared/types';

const getAllSettingsMock = vi.fn();
const hasLiveCommentMock = vi.fn();
const claimLiveCommentMock = vi.fn();
const listMergedIncidentsMock = vi.fn();
const getJiraIssueMock = vi.fn();
const postJiraCommentMock = vi.fn();

vi.mock('../../src/services/db', () => ({
  getAllSettings: (...args: unknown[]) => getAllSettingsMock(...args),
  hasLiveComment: (...args: unknown[]) => hasLiveCommentMock(...args),
  claimLiveComment: (...args: unknown[]) => claimLiveCommentMock(...args),
}));

vi.mock('../../src/services/incidents', () => ({
  listMergedIncidents: (...args: unknown[]) => listMergedIncidentsMock(...args),
}));

vi.mock('../../src/services/jira', async () => {
  const actual = await vi.importActual<typeof import('../../src/services/jira')>(
    '../../src/services/jira',
  );
  return {
    ...actual,
    getJiraIssue: (...args: unknown[]) => getJiraIssueMock(...args),
    postJiraComment: (...args: unknown[]) => postJiraCommentMock(...args),
  };
});

import { handler as liveModeHandler } from '../../src/triggers/liveMode';

const demoIncidents = incidentsJson as IncidentMemory[];

describe('live-mode trigger (FD-036)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAllSettingsMock.mockResolvedValue({
      demoMode: true,
      matchThreshold: 60,
      incidentIssueType: 'Incident',
      incidentLabel: 'incident',
      onboarded: true,
    });
    hasLiveCommentMock.mockResolvedValue(false);
    claimLiveCommentMock.mockResolvedValue(true);
    listMergedIncidentsMock.mockResolvedValue(demoIncidents);
    postJiraCommentMock.mockResolvedValue(true);
  });

  it('posts exactly one comment on a matching Bug with label incident and claims it in live_comments', async () => {
    getJiraIssueMock.mockResolvedValue({
      key: 'SHOP-99',
      fields: {
        issuetype: { name: 'Bug' },
        labels: ['incident'],
        summary: 'Checkout slow with RedisTimeoutError',
        description: 'checkout-api p95 latency spiking with RedisTimeoutError',
        components: [{ name: 'checkout-api' }],
      },
    });

    await liveModeHandler({ issue: { key: 'SHOP-99' } });

    expect(postJiraCommentMock).toHaveBeenCalledTimes(1);
    const [key, text, mode] = postJiraCommentMock.mock.calls[0];
    expect(key).toBe('SHOP-99');
    expect(mode).toBe('asApp');
    expect(text).toContain('INC-204');
    expect(text).toContain('DRILL-101');
    expect(claimLiveCommentMock).toHaveBeenCalledWith('SHOP-99', 'INC-204');
  });

  it('ignores non-incident issues and never comments twice', async () => {
    getJiraIssueMock.mockResolvedValue({
      key: 'SHOP-100',
      fields: {
        issuetype: { name: 'Task' },
        labels: ['ui'],
        summary: 'RedisTimeoutError on checkout-api',
      },
    });
    await liveModeHandler({ issue: { key: 'SHOP-100' } });
    expect(postJiraCommentMock).not.toHaveBeenCalled();

    // Already commented -> skip
    getJiraIssueMock.mockResolvedValue({
      key: 'SHOP-99',
      fields: {
        issuetype: { name: 'Incident' },
        labels: [],
        summary: 'RedisTimeoutError on checkout-api',
      },
    });
    hasLiveCommentMock.mockResolvedValue(true);
    await liveModeHandler({ issue: { key: 'SHOP-99' } });
    expect(postJiraCommentMock).not.toHaveBeenCalled();
  });

  it('never quotes an incident from another project', async () => {
    const real = (key: string): IncidentMemory => ({
      ...demoIncidents[0], id: key, jiraIssueKey: key, isDemo: false,
    });
    getJiraIssueMock.mockResolvedValue({
      key: 'SHOP-102',
      fields: { labels: ['incident'], summary: 'RedisTimeoutError on checkout-api' },
    });

    listMergedIncidentsMock.mockResolvedValue([real('SECRET-1'), real('SHOP2-1')]);
    await liveModeHandler({ issue: { key: 'SHOP-102' } });
    expect(postJiraCommentMock).not.toHaveBeenCalled();

    listMergedIncidentsMock.mockResolvedValue([real('SECRET-1'), real('SHOP-7')]);
    await liveModeHandler({ issue: { key: 'SHOP-102' } });
    expect(postJiraCommentMock).toHaveBeenCalledTimes(1);
    expect(postJiraCommentMock.mock.calls[0][1]).toContain('SHOP-7');
    expect(postJiraCommentMock.mock.calls[0][1]).not.toContain('SECRET-1');
  });

  it('stays silent when best match score is below matchThreshold', async () => {
    getJiraIssueMock.mockResolvedValue({
      key: 'SHOP-101',
      fields: {
        issuetype: { name: 'Incident' },
        labels: ['incident'],
        summary: 'The office printer is out of paper',
      },
    });

    await liveModeHandler({ issue: { key: 'SHOP-101' } });
    expect(postJiraCommentMock).not.toHaveBeenCalled();
    expect(claimLiveCommentMock).not.toHaveBeenCalled();
  });
});
