import { describe, expect, it } from 'vitest';
import incidentsJson from '../../src/demo/incidents.json';
import { mapJiraIssueToIncident, textToAdf } from '../../src/services/jira';
import {
  actionFromFix,
  actionFromTrap,
  buildDraftScenario,
  clip,
  parseServicesLine,
} from '../../src/shared/draft';
import type { DraftSource } from '../../src/shared/draft';
import { applyChoice, startState } from '../../src/shared/engine';
import { scoreAttempt } from '../../src/shared/score';
import type { DrillScenario, IncidentMemory } from '../../src/shared/types';
import { validateScenario } from '../../src/shared/validate';

const incidents = incidentsJson as IncidentMemory[];
const OPTS = { drillId: 'DRILL-000', createdAt: '2026-12-14T00:00:00Z' };

function build(source: DraftSource): DrillScenario {
  const out = buildDraftScenario(source, OPTS);
  if (!out.ok) throw new Error(out.errors.join('\n'));
  return out.scenario;
}

function play(drill: DrillScenario, ids: string[]) {
  let state = startState(drill);
  for (const id of ids) state = applyChoice(drill, state, id);
  return { state, result: scoreAttempt(drill, state) };
}

// The README's bring-your-own-incident sample, the text a judge pastes into Jira
// (test/integration/judge-path.test.mjs reads the same text from README.md).
const summary = 'Search results empty after index rebuild';
const description = [
  'What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes. The indexer logged EmptyIndexError. Error rate stayed 0% because empty results are valid responses.',
  'Wrong move: On-call restarted search-api twice; the index was still empty and the restart dropped the query cache.',
  'Verified fix: Point the search alias back to the previous index (products_v41), then re-run the rebuild with validation on.',
  'Services: search-api depends on search-index and product-db.',
].join('\n');
const judgeIncident = mapJiraIssueToIncident({
  key: 'OPS-41',
  fields: { summary, description: textToAdf(description), components: [], created: '2026-12-13T09:12:00Z' },
} as Parameters<typeof mapJiraIssueToIncident>[0]);

describe('draft drills without AI (FD-059)', () => {
  it.each(incidents.map((i) => [i.id, i] as const))('%s becomes a valid, winnable draft', (_, incident) => {
    const drill = build({ incident, postmortem: incident.postmortem, knownServices: [incident.service] });
    expect(validateScenario(drill)).toEqual({ ok: true, errors: [] });
    expect(drill).toMatchObject({
      status: 'draft', createdBy: 'template', sourceIncidentId: incident.id,
      serviceName: incident.service, verifiedFixSummary: incident.verifiedFix,
    });
    expect(drill.runbookRef).toBe(incident.runbookRef);

    // Dashboards, ask who knows, apply the fix: a clean run scores 100.
    const clean = play(drill, ['c1a', 'c2b', 'c3a']);
    expect(clean.state.resolved).toBe(true);
    expect(clean.result.score).toBe(100);

    // The incident's own wrong move costs points and takes services down.
    const trapped = play(drill, ['c1b', 'c2a', 'c3a']);
    expect(trapped.state.trapsHit).toEqual(['c1b']);
    expect(trapped.result.score).toBeLessThan(70);
  });

  it('turns the judge sample incident into a search-api drill with its real dependencies', () => {
    expect(judgeIncident.service).toBe('general');
    const drill = build({ incident: judgeIncident, postmortem: judgeIncident.postmortem, knownServices: ['general'] });
    expect(validateScenario(drill).ok).toBe(true);
    expect(drill.serviceName).toBe('search-api');
    expect(drill.services).toEqual([
      { name: 'search-api', dependsOn: ['search-index', 'product-db'] },
      { name: 'search-index', dependsOn: [] },
      { name: 'product-db', dependsOn: [] },
    ]);
    expect(drill.alert).toMatchObject({ severity: 'Sev-1', time: '09:12' });
    expect(drill.alert.text).toContain('returned 0 results for 35 minutes');

    const choices = Object.values(drill.nodes).flatMap((n) => n.choices);
    const label = (id: string) => choices.find((c) => c.id === id)!.label;
    expect(label('c1b')).toBe('Restart search-api twice');
    expect(label('c3a')).toBe('Point the search alias back to the previous index (products_v41)');
    // The incident's wrong move was a restart, so the filler choice is not "Restart search-api".
    expect(label('c2c')).toBe('Wait for search-api to recover on its own');
    expect(drill.doNotRepeatWarning).toContain('restarted search-api twice');
    expect(play(drill, ['c1a', 'c2b', 'c3a']).result.score).toBe(100);
  });

  it('refuses to guess when the incident does not say what went wrong or what fixed it', () => {
    const bare = { ...judgeIncident, symptoms: 'Search broke', postmortem: undefined, trap: '', verifiedFix: '' };
    const out = buildDraftScenario({ incident: bare }, OPTS);
    expect(out.ok).toBe(false);
    if (out.ok) return;
    expect(out.errors).toEqual([
      'OPS-41 does not say what made it worse. Add a line "Wrong move: …" to its description.',
      'OPS-41 does not say what fixed it. Add a line "Verified fix: …" to its description.',
    ]);
  });

  it('reads the wrong move and fix from a linked postmortem when the Jira fields are empty', () => {
    const incident = { ...judgeIncident, symptoms: 'Search broke', trap: '', verifiedFix: '' };
    const postmortem = 'Confluence page "Postmortem": notes\nTrap: Purging the CDN\nFix: Roll back the alias';
    const drill = build({ incident, postmortem });
    expect(drill.doNotRepeatWarning).toBe('Do not repeat this: Purging the CDN');
    expect(drill.verifiedFixSummary).toBe('Roll back the alias');
  });

  it('finds the labels inside a flattened Confluence page body', () => {
    const incident = { ...judgeIncident, symptoms: 'Promo prices wrong', trap: '', verifiedFix: '', service: 'promo-api' };
    const postmortem = 'Confluence page "Postmortem PLAT-1": Timeline: 09:00 alert. Root cause: the promo cache never ' +
      'refreshed. Wrong move: Purging the whole CDN took 30 minutes. Verified fix: Set PROMO_CACHE_SWR=true. ' +
      'Services: promo-api depends on promo-cache.';
    const drill = build({ incident, postmortem });
    expect(drill.doNotRepeatWarning).toBe('Do not repeat this: Purging the whole CDN took 30 minutes.');
    expect(drill.verifiedFixSummary).toBe('Set PROMO_CACHE_SWR=true.');
    expect(drill.services.map((x) => x.name)).toEqual(['promo-api', 'promo-cache']);
    const c2a = drill.nodes.n2.choices.find((c) => c.id === 'c2a')!;
    expect(c2a.clueOrBlastMessage).toBe('The promo cache never refreshed.');
  });

  it('stops at the next label when a flattened postmortem starts with the wrong move', () => {
    const incident = { ...judgeIncident, symptoms: 'Search broke', trap: '', verifiedFix: '' };
    const postmortem = 'Wrong move: Flush the cache. Verified fix: Restore the alias. Services: search-api.';
    const drill = build({ incident, postmortem });
    expect(drill.doNotRepeatWarning).toBe('Do not repeat this: Flush the cache.');
    expect(drill.verifiedFixSummary).toBe('Restore the alias.');
  });

  it('handles slash-joined labels and parenthesized service dependencies from Confluence postmortems', () => {
    const incident: IncidentMemory = {
      ...judgeIncident,
      id: 'PLAT-33512',
      jiraIssueKey: 'PLAT-33512',
      service: 'general',
      title: 'Checkout promo codes returning 500',
      symptoms: 'Checkout promo codes returning 500\nPromo validation failed during flash sale. See linked Confluence postmortem for root cause, trap, and verified fix.',
      trap: '',
      verifiedFix: '',
    };
    const postmortem =
      'Confluence page "Postmortem PLAT-33512": Service: promo-service (depends on promo-redis, promo-db). ' +
      'Symptoms: HTTP 500 on POST /promo/validate (1,450 errors/min, promo-redis eviction rate 98%). ' +
      'Wrong move / trap: Flushing promo-redis triggered a full table scan on promo-db taking checkout-api down. ' +
      'Verified fix: Set PROMO_CACHE_STALE_WHILE_REVALIDATE=true and raise promo-redis maxmemory-policy to volatile-lru.';

    const drill = build({ incident, postmortem, knownServices: ['checkout-api', 'auth-service'] });
    expect(validateScenario(drill)).toEqual({ ok: true, errors: [] });
    expect(drill.serviceName).toBe('promo-service');
    expect(drill.services).toEqual([
      { name: 'promo-service', dependsOn: ['promo-redis', 'promo-db'] },
      { name: 'promo-redis', dependsOn: [] },
      { name: 'promo-db', dependsOn: [] },
      { name: 'checkout-api', dependsOn: ['promo-service'] },
    ]);
    expect(drill.alert.text).toBe('HTTP 500 on POST /promo/validate (1,450 errors/min, promo-redis eviction rate 98%).');
    expect(drill.alert.text).not.toContain('Wrong move');
    expect(drill.doNotRepeatWarning).toBe(
      'Do not repeat this: Flushing promo-redis triggered a full table scan on promo-db taking checkout-api down.',
    );
    expect(drill.verifiedFixSummary).toBe(
      'Set PROMO_CACHE_STALE_WHILE_REVALIDATE=true and raise promo-redis maxmemory-policy to volatile-lru.',
    );
    expect(play(drill, ['c1a', 'c2b', 'c3a']).result.score).toBe(100);
    expect(play(drill, ['c1b', 'c2a', 'c3a']).result.score).toBeLessThan(70);
  });

  it('treats Resolved by as attribution, including on a flattened page', () => {
    const incident = { ...judgeIncident, symptoms: 'Search broke', trap: '', verifiedFix: '' };
    const byline = 'Confluence page "Postmortem": Wrong move: Flush the cache. Resolved by: Casey';
    expect(buildDraftScenario({ incident, postmortem: byline }, OPTS)).toMatchObject({
      ok: false, errors: [expect.stringContaining('Verified fix:')],
    });
    const drill = build({ incident, postmortem: byline + ' Resolution: Point to products_v41.' });
    expect(drill.verifiedFixSummary).toBe('Point to products_v41.');
    expect(drill.alert.text).toBe(incident.title);
    expect(JSON.stringify(drill)).not.toContain('Casey');
  });

  it('never gives a diagnostic restart the same label as the real fix', () => {
    const incident = { ...judgeIncident, service: 'search-api', trap: 'Flush cache.', verifiedFix: 'Restart search-api.' };
    const drill = build({ incident });
    const restarts = drill.nodes.n3.choices.filter((c) => c.label === 'Restart search-api');
    expect(restarts).toMatchObject([{ outcomeType: 'root_fix' }]);
    expect(drill.nodes.n2.choices.some((c) => c.label === 'Restart search-api')).toBe(false);
    expect(play(drill, ['c1a', 'c2b', 'c3a']).result.score).toBe(100);
  });

  it.each([
    ['Restart search-api.', 'restart  search-api'],
    ['On-call flushed the queue; workers stalled.', 'Flushed the queue.'],
    ['Clear ' + 'x'.repeat(95) + ' on A', 'Clear ' + 'x'.repeat(95) + ' on B'],
  ])('asks for different actions when the final labels would look the same (%s)', (trap, verifiedFix) => {
    const out = buildDraftScenario({ incident: { ...judgeIncident, trap, verifiedFix } }, OPTS);
    expect(out).toMatchObject({ ok: false, errors: [expect.stringMatching(/Wrong move:.*Verified fix:/)] });
  });

  it('keeps generated labels distinct when the source mentions waiting or checking dashboards', () => {
    const incident = { ...judgeIncident, service: 'search-api', trap: 'Check search-api dashboards and recent changes.' };
    for (const trap of [incident.trap, 'Wait for search-api to recover on its own.']) {
      const drill = build({ incident: { ...incident, trap, verifiedFix: 'Restart search-api.' } });
      for (const node of Object.values(drill.nodes)) {
        const labels = node.choices.map((c) => c.label.toLowerCase());
        expect(new Set(labels).size).toBe(labels.length);
      }
    }
  });

  it('does not draw self links or duplicate dependencies with mixed-case service names', () => {
    const incident = { ...judgeIncident, symptoms: 'Services: search-api depends on Search-API, Index and INDEX.' };
    expect(build({ incident }).services).toEqual([
      { name: 'search-api', dependsOn: ['Index'] }, { name: 'Index', dependsOn: [] },
    ]);
  });

  it.each([
    ['Wrong move:\nVerified fix: Restore the alias.', 'Wrong move:'],
    ['Verified fix: Wrong move: Flush the cache.', 'Verified fix:'],
  ])('refuses an empty label instead of borrowing the next field in %s', (postmortem, missing) => {
    const incident = { ...judgeIncident, symptoms: 'Search broke', trap: '', verifiedFix: '' };
    const out = buildDraftScenario({ incident, postmortem }, OPTS);
    expect(out).toMatchObject({ ok: false, errors: [expect.stringContaining(missing)] });
  });

  it('is deterministic, and the right answer is not always the first button', () => {
    const source = { incident: incidents[0], postmortem: incidents[0].postmortem };
    expect(build(source)).toEqual(build(source));
    const firstIds = incidents.flatMap((incident) =>
      Object.values(build({ incident, postmortem: incident.postmortem }).nodes).map((n) => n.choices[0].id));
    expect(new Set(firstIds).size).toBeGreaterThan(2);
  });

  it('puts only services the incident names on the blast map, never every known service', () => {
    const drill = build({
      incident: incidents[0], postmortem: incidents[0].postmortem,
      knownServices: ['checkout-api', 'orders-api', 'billing-worker', 'auth-service', 'unrelated-svc'],
    });
    const names = drill.services.map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['checkout-api', 'orders-api', 'billing-worker']));
    expect(names).not.toContain('auth-service');
    expect(names).not.toContain('unrelated-svc');
    // The trap names orders-api and billing-worker, so those go down when it is chosen.
    const trap = drill.nodes.n1.choices.find((c) => c.id === 'c1b')!;
    expect(trap.affectedServices.sort()).toEqual(['billing-worker', 'orders-api']);
  });

  it('keeps every text inside the validator limits for very long incidents', () => {
    const long = 'word '.repeat(400);
    const drill = build({
      incident: {
        ...incidents[1], title: long, symptoms: long, trap: `Restarting ${long}`,
        verifiedFix: `Apply ${long}`, runbookRef: `RB ${long}`,
      },
      postmortem: long,
    });
    expect(validateScenario(drill)).toEqual({ ok: true, errors: [] });
  });

  it('always yields a valid drill or a clear refusal, whatever the text (fuzz)', { timeout: 30_000 }, () => { // 1500 drafts; slow on a busy machine.
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const words = ['api', 'db', 'Restart', 'cache', 'payments-api', 'é', '🔥', 'and', ',', ';', 'then', 'depends on',
      'Wrong move:', 'Fix:', 'Services:', '\n', 'queue', 'x'.repeat(120), 'the', '.', 'general', '\t', '"', '–',
      'services: a depends on b, c and d'];
    const text = (n: number) =>
      Array.from({ length: n }, () => words[Math.floor(rand() * words.length)]).join(rand() < 0.5 ? ' ' : '');
    for (let i = 0; i < 1500; i += 1) {
      const incident: IncidentMemory = {
        id: `FZ-${i}`, service: rand() < 0.3 ? 'general' : text(1).trim() || 'general', title: text(Math.floor(rand() * 6)),
        symptoms: text(30), trap: rand() < 0.2 ? '' : text(12), verifiedFix: rand() < 0.2 ? '' : text(12),
        resolvedBy: [], occurredAt: rand() < 0.1 ? 'not a date' : '2026-12-01T03:04:00Z', isDemo: false,
      };
      const out = buildDraftScenario({ incident, postmortem: text(40), knownServices: ['payments-api', 'db'] }, OPTS);
      if (out.ok) {
        expect(validateScenario(out.scenario).errors).toEqual([]);
      } else {
        expect(out.errors.length).toBeGreaterThan(0);
      }
    }
  });
});

describe('draft text helpers', () => {
  it('turns a wrong move into a button label', () => {
    expect(actionFromTrap('Restarting the primary DB dropped in-flight orders and took down orders-api.'))
      .toBe('Restart the primary DB');
    expect(actionFromTrap('Flushing all user sessions logged out every user.')).toBe('Flush all user sessions');
    expect(actionFromTrap('On-call restarted search-api twice; the index was still empty.'))
      .toBe('Restart search-api twice');
  });

  it('keeps the first step of a long fix', () => {
    expect(actionFromFix('Set RETRY_JITTER=true in checkout-api config so Redis retries are spread out.'))
      .toBe('Set RETRY_JITTER=true in checkout-api config so Redis retries are spread out');
    expect(actionFromFix('Drain the slow partner webhooks to the dead-letter queue right away, then throttle every non-critical hook for an hour.'))
      .toBe('Drain the slow partner webhooks to the dead-letter queue right away');
  });

  it('parses a Services line with or without "depends on"', () => {
    expect(parseServicesLine('search-api depends on search-index and product-db.'))
      .toEqual({ primary: 'search-api', dependsOn: ['search-index', 'product-db'], all: ['search-api', 'search-index', 'product-db'] });
    expect(parseServicesLine('promo-service (depends on promo-redis, promo-db).'))
      .toEqual({ primary: 'promo-service', dependsOn: ['promo-redis', 'promo-db'], all: ['promo-service', 'promo-redis', 'promo-db'] });
    expect(parseServicesLine('edge-gw (relies on auth-svc and rate-limiter)'))
      .toEqual({ primary: 'edge-gw', dependsOn: ['auth-svc', 'rate-limiter'], all: ['edge-gw', 'auth-svc', 'rate-limiter'] });
    expect(parseServicesLine('checkout-api, redis-cache & orders-api'))
      .toEqual({ primary: 'checkout-api', dependsOn: [], all: ['checkout-api', 'redis-cache', 'orders-api'] });
    expect(parseServicesLine('')).toEqual({ primary: undefined, dependsOn: [], all: [] });
  });

  it('clips at a word boundary', () => {
    expect(clip('one two three four', 12)).toBe('one two…');
    expect(clip('short', 12)).toBe('short');
  });
});

describe('incident formatting and draft safety', () => {
  const source = (symptoms: string) => ({ incident: { ...judgeIncident, symptoms, trap: '', verifiedFix: '' } });
  it.each([
    '## Wrong move\nRestarted DB\n## Verified fix\nSet flag',
    '**Wrong move:** Restarted DB\n**Verified fix:** Set flag',
    '- Wrong move: Restarted DB\n- Verified fix: Set flag',
    'Mistake: Do not restart DB\nResolution: Set flag',
  ])('reads Jira or Markdown guidance from %s', text => {
    const scenario = build(source(text));
    expect(scenario.nodes.n1.choices.find(c => c.id === 'c1b')?.label).toBe('Restart DB');
    expect(scenario.verifiedFixSummary).toBe('Set flag');
    expect(JSON.stringify(scenario.nodes.n1)).not.toContain('Set flag');
  });
  it('keeps inline colons, skips empty fields and ignores TODOs', () => {
    const fix = 'Restart service: redis-cache and verify traffic.';
    const scenario = build({ ...source('Wrong move: Verified fix: ' + fix), postmortem: 'Wrong move: Rebooted DB.' });
    expect(scenario.verifiedFixSummary).toBe(fix);
    expect(scenario.serviceName).not.toBe('redis-cache');
    expect(buildDraftScenario(source('Wrong move: Flush it.\nTODO fix: maybe later'), OPTS).ok).toBe(false);
    expect(buildDraftScenario(source('Wrong move: Flush it.\nFix: ' + 'x'.repeat(100000)), OPTS).ok).toBe(false);
  });
  it('keeps the stated dependency direction and avoids negated severity signals', () => {
    const data = source('Service was not down, minor glitch.\nServices: search-api depends on db.\nMistake: Reboot.\nResolution: Roll back.');
    data.incident.service = 'orders';
    const scenario = build(data);
    expect(scenario.alert.severity).toBe('Sev-3');
    expect(scenario.services).toContainEqual({ name: 'search-api', dependsOn: ['db'] });
  });
});
