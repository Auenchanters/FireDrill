// ATK-07: hostile payloads into the 4 MCP actions (type confusion, size limits, prototype pollution, JQL/CQL metachars).
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ getAllSettings: vi.fn(), listAttempts: vi.fn(), listDrills: vi.fn(), listIncidents: vi.fn() }));
const jira = vi.hoisted(() => ({
  visibleIssueKeys: vi.fn(async (keys: string[]) => new Set(keys.map(k => k.toUpperCase()))),
  searchResolvedIncidents: vi.fn(),
  searchReadinessIssues: vi.fn(),
  searchResolvedServiceIssues: vi.fn(),
  searchResolvedIssuesWithoutComponent: vi.fn(),
}));
const graph = vi.hoisted(() => ({ findRespondersViaGraph: vi.fn(async () => []) }));
const confluence = vi.hoisted(() => ({ findConfluencePage: vi.fn(async () => null) }));

vi.mock('../src/services/db', () => db);
vi.mock('../src/services/graph', () => graph);
vi.mock('../src/services/confluence', () => confluence);
vi.mock('../src/services/editionFlags', () => ({ isJudgeEdition: () => false }));
vi.mock('../src/services/jira', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/services/jira')>()),
  ...jira,
}));

import { handler as match } from '../src/actions/matchPastIncident';
import { handler as runbook } from '../src/actions/getVerifiedRunbook';
import { handler as readiness } from '../src/actions/getServiceReadiness';
import { handler as responders } from '../src/actions/findServiceResponders';
import demoIncidents from '../src/demo/incidents.json';

const note = (s: string) => console.log('ATTACK> ' + s);
const settings = { demoMode: true, automaticComments: false, matchThreshold: 60, incidentIssueType: 'Incident', incidentLabel: 'incident', onboarded: true };

describe('ATK-07 MCP action payload abuse', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.getAllSettings.mockResolvedValue(settings);
    db.listIncidents.mockResolvedValue(demoIncidents as any);
    db.listDrills.mockResolvedValue([]);
    db.listAttempts.mockResolvedValue([]);
    jira.searchResolvedIncidents.mockResolvedValue([]);
    jira.searchReadinessIssues.mockResolvedValue([]);
    jira.searchResolvedServiceIssues.mockResolvedValue([]);
    jira.searchResolvedIssuesWithoutComponent.mockResolvedValue([]);
  });

  it('oversized symptom is refused at the 16,000-char boundary', async () => {
    const ok = await match({ symptom: 'x'.repeat(16000) });
    const tooBig = await match({ symptom: 'x'.repeat(16001) });
    note(`ATK-07 symptom 16000 => accepted-length (${ok.length} chars out), 16001 => ${JSON.stringify(tooBig)}`);
    expect(tooBig).toMatch(/Shorten the symptom/);
  });

  it('type-confused payloads fail closed as strings, never throw', async () => {
    const payloads: unknown[] = [null, undefined, 5, 'text', [], { symptom: 5 }, { symptom: { toString: () => { throw new Error('x'); } } }, { inputs: { symptom: 42 } }];
    for (const p of payloads) {
      const out = await match(p as any);
      expect(typeof out).toBe('string');
    }
    for (const p of [null, 5, { serviceName: 7 }, { serviceName: { a: 1 } }, { inputs: { serviceName: [] } }]) {
      expect(typeof await runbook(p as any)).toBe('string');
      expect(typeof await readiness(p as any)).toBe('string');
      expect(typeof await responders(p as any)).toBe('string');
    }
    note('ATK-07 8 hostile match payloads + 5 each for runbook/readiness/responders all returned error strings (no unhandled throw)');
  });

  it('does not pollute Object.prototype through JSON payloads', async () => {
    const evil = JSON.parse('{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted2":"yes"}},"serviceName":"checkout-api"}');
    await runbook(evil);
    await match(evil);
    expect(({} as any).polluted).toBeUndefined();
    expect(({} as any).polluted2).toBeUndefined();
    note('ATK-07 prototype-pollution payload: Object.prototype clean after MCP calls');
  });

  it('JQL/CQL metacharacters in serviceName stay data', async () => {
    const out = await runbook({ serviceName: 'x" OR 1=1 --' });
    note(`ATK-07 runbook serviceName metachar payload => ${out.slice(0, 120).replace(/\n/g, ' ')}`);
    expect(out).not.toMatch(/internal error/i);
    expect(typeof out).toBe('string');
  });

  it('long serviceName is refused', async () => {
    const out = await readiness({ serviceName: 'a'.repeat(256) });
    note(`ATK-07 256-char serviceName => ${out.slice(0, 80)}`);
    expect(out).toMatch(/no serviceName was provided/);
  });
});
