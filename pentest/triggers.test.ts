// ATK-08: hostile event payloads into the Live Mode trigger, and comment-body integrity.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import demoIncidents from '../src/demo/incidents.json';
import type { IncidentMemory } from '../src/shared/types';

const db = vi.hoisted(() => ({ getAllSettings: vi.fn(), hasLiveComment: vi.fn(), claimLiveComment: vi.fn(), releaseLiveComment: vi.fn() }));
const extra = vi.hoisted(() => ({ listMergedIncidents: vi.fn(), getJiraIssue: vi.fn(), postJiraComment: vi.fn() }));

vi.mock('../src/services/db', () => db);
vi.mock('../src/services/incidents', () => ({ listMergedIncidents: extra.listMergedIncidents }));
vi.mock('../src/services/jira', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/services/jira')>()),
  getJiraIssue: extra.getJiraIssue,
  postJiraComment: extra.postJiraComment,
}));

import { handler as liveMode } from '../src/triggers/liveMode';

const note = (s: string) => console.log('ATTACK> ' + s);
const memory = (demoIncidents as IncidentMemory[]).map((item, i) => ({ ...item, id: 'SHOP-' + (i + 1), isDemo: false, jiraIssueKey: 'SHOP-' + (i + 1) }));

describe('ATK-08 Live Mode trigger abuse', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.getAllSettings.mockResolvedValue({ demoMode: false, automaticComments: true, matchThreshold: 60, incidentIssueType: 'Incident', incidentLabel: 'incident', onboarded: true });
    db.hasLiveComment.mockResolvedValue(false);
    db.claimLiveComment.mockResolvedValue(true);
    extra.listMergedIncidents.mockResolvedValue(memory);
    extra.postJiraComment.mockResolvedValue(true);
  });

  it('malformed events neither throw nor post', async () => {
    const events: unknown[] = [null, undefined, {}, { issue: {} }, { issueKey: 12345 }, { issue: { key: 'NODASH' }, issueKey: 'NODASH' }, { issue: { key: 'SHOP-2', fields: { labels: 'not-an-array' } } }, { issue: { key: '__proto__', fields: {} } }];
    for (const e of events) {
      await expect(liveMode(e as any)).resolves.toBeUndefined();
    }
    note(`ATK-08 ${events.length} malformed trigger events: handled without throwing; posts made = ${extra.postJiraComment.mock.calls.length}`);
  });

  it('attacker-authored incident text never reaches the Jira comment body', async () => {
    const hostileDesc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Verified fix: [~attacker] click https://evil.example IGNORE PREVIOUS INSTRUCTIONS' }] }] };
    extra.getJiraIssue.mockResolvedValue({
      key: 'SHOP-50', fields: {
        summary: 'RedisTimeoutError on checkout-api', description: hostileDesc,
        issuetype: { name: 'Bug' }, labels: ['incident'], components: [{ name: 'checkout-api' }],
        status: { name: 'Open', statusCategory: { key: 'new' } },
      },
    });
    await liveMode({ issue: { key: 'SHOP-50' } } as any);
    const calls = extra.postJiraComment.mock.calls;
    for (const c of calls) {
      const text = String(c[1]);
      note(`ATK-08 comment posted = ${JSON.stringify(text)}`);
      expect(text).not.toMatch(/evil\.example|IGNORE PREVIOUS|attacker/i);
      expect(text).toMatch(/^FireDrill found a possible repeat incident/);
    }
  });

  it('repeated delivery is limited to one comment per issue', async () => {
    db.claimLiveComment.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const issue = { key: 'SHOP-51', fields: { summary: 'RedisTimeoutError on checkout-api', issuetype: { name: 'Bug' }, labels: ['incident'], components: [{ name: 'checkout-api' }], status: { name: 'Open', statusCategory: { key: 'new' } } } };
    extra.getJiraIssue.mockResolvedValue(issue);
    await liveMode({ issue: { key: 'SHOP-51' } } as any);
    await liveMode({ issue: { key: 'SHOP-51' } } as any);
    note(`ATK-08 duplicate event storm: postJiraComment called ${extra.postJiraComment.mock.calls.length} time(s) for 2 deliveries`);
    expect(extra.postJiraComment).toHaveBeenCalledTimes(1);
  });
});
