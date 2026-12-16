import { describe, expect, it } from 'vitest';
import { matchIncidents, normalise } from '../../src/shared/matcher';
import type { IncidentMemory } from '../../src/shared/types';
import incidentsJson from '../../src/demo/incidents.json';

const incidents = incidentsJson as IncidentMemory[];

describe('incident matcher (FD-020)', () => {
  it('normalise splits camelCase, PascalCase, snake_case, kebab-case, and drops noise', () => {
    expect(normalise('RedisTimeoutError')).toEqual(['redis', 'timeout', 'error']);
    expect(normalise('checkout-api')).toEqual(['checkout-api', 'checkout', 'api']);
    expect(normalise('retry_jitter_enabled')).toEqual([
      'retry-jitter-enabled',
      'retry',
      'jitter',
      'enabled',
    ]);
    expect(
      normalise(
        'The 401 error on 550e8400-e29b-41d4-a716-446655440000 at 2026-10-14T02:07:00Z with deadbeef and a1b2c and x',
      ),
    ).toEqual(['401', 'error', 'a1b2c']);
  });

  it('must-pass 1: "RedisTimeoutError checkout-api" -> INC-204 first, score >= 60', () => {
    const matches = matchIncidents('RedisTimeoutError checkout-api', incidents);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].incidentId).toBe('INC-204');
    expect(matches[0].score).toBeGreaterThanOrEqual(60);
    expect(matches[0].drillId).toBe('DRILL-101');
  });

  it('must-pass 2: "401 unauthorized after key rotation" -> INC-188 first', () => {
    const matches = matchIncidents(
      '401 unauthorized after key rotation',
      incidents,
    );
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].incidentId).toBe('INC-188');
  });

  it('must-pass 3: "webhook queue backlog workers 100%" -> INC-231 first', () => {
    const matches = matchIncidents(
      'webhook queue backlog workers 100%',
      incidents,
    );
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].incidentId).toBe('INC-231');
  });

  it('must-pass 4: "the printer is out of paper" -> every score < 30', () => {
    const matches = matchIncidents('the printer is out of paper', incidents);
    for (const m of matches) {
      expect(m.score).toBeLessThan(30);
    }
  });

  it('respects opts.service boost, opts.limit, and caps matchedTerms at 6', () => {
    const matches = matchIncidents(
      'checkout latency error cache config read primary',
      incidents,
      { service: 'checkout-api', limit: 2 },
    );
    expect(matches.length).toBeLessThanOrEqual(2);
    expect(matches[0].service).toBe('checkout-api');
    expect(matches[0].matchedTerms.length).toBeLessThanOrEqual(6);
  });
});

it('preserves operational codes and distinguishes service words from substrings', () => {
  expect(normalise('HTTP 503 ORA-01555 SQLSTATE 40001 port 6379 x509 sha256 p999 facade INC-204'))
    .toEqual(expect.arrayContaining(['503', '01555', '40001', '6379', 'x509', 'sha256', 'p999', 'facade']));
  for (const service of ['', 'api', 'auth']) {
    expect(matchIncidents('rapid author update', [{ ...incidents[0], service }])).toEqual([]);
  }
  expect(matchIncidents('checkout_api RedisTimeoutError', incidents))
    .toEqual(matchIncidents('checkout-api RedisTimeoutError', incidents));
  const issue = { ...incidents[0], title: 'CrashLoopBackOff', symptoms: 'Pod restart' };
  expect(matchIncidents('CrashLoopBackOff', [issue])[0].score).toBeGreaterThanOrEqual(30);
});
