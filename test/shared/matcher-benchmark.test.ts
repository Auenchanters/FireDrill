import { describe, expect, it } from 'vitest';
import incidents from '../../src/demo/incidents.json';
import { matchIncidents } from '../../src/shared/matcher';
import type { IncidentMemory } from '../../src/shared/types';

// Benchmark for the outage matcher: how a judge or a coding agent will really phrase an error.
// Queries are written the way they arrive (raw log lines, alerts, a sentence in chat), not copied
// from the incident text. The numbers are printed and the floors below fail the build if they drop.
// Live Mode comments at 60 or more; the issue panel and MCP hide anything under 30.

const memory = incidents as IncidentMemory[];

const queries: { text: string; expected: string }[] = [
  // INC-204: Redis retry storm on checkout
  { text: 'RedisTimeoutError checkout-api', expected: 'INC-204' },
  { text: '2026-12-15T02:14:07Z ERROR checkout-api RedisTimeoutError: Command timed out after 2000ms (req 9f1c2d3e-1111-4a2b-8c3d-1234567890ab)', expected: 'INC-204' },
  { text: 'checkout is really slow, p95 latency above 2s and redis clients keep climbing', expected: 'INC-204' },
  { text: 'redis-cache connection count 790, checkout-api timeouts', expected: 'INC-204' },
  { text: 'Checkout latency spike, lots of Redis timeouts', expected: 'INC-204' },
  // INC-188: signing key rotation
  { text: '401 unauthorized after key rotation', expected: 'INC-188' },
  { text: 'auth-service: JWT rejected, kid=2026-12 not found, users getting 401 Unauthorized', expected: 'INC-188' },
  { text: 'api-gateway auth failures spiked right after we rotated the signing key', expected: 'INC-188' },
  { text: 'everyone is suddenly logged out, tokens signed with the old key are rejected', expected: 'INC-188' },
  { text: 'Unauthorized errors 35% on auth-service', expected: 'INC-188' },
  // INC-231: webhook backlog
  { text: 'webhook queue backlog workers 100%', expected: 'INC-231' },
  { text: 'webhook-worker queue depth 52000, partner-api timeout after 28s', expected: 'INC-231' },
  { text: 'notifications are delayed by an hour, webhook workers all busy', expected: 'INC-231' },
  { text: 'PartnerTimeoutException in webhook-worker, backlog growing', expected: 'INC-231' },
  { text: 'webhooks piling up in the queue', expected: 'INC-231' },
  // INC-251: cache TTL config push
  { text: 'checkout-api 5xx after config push, cache hit rate 0%', expected: 'INC-251' },
  { text: 'CACHE_TTL_SECONDS=0 deployed, primary-db read QPS 9x', expected: 'INC-251' },
  { text: 'cache misses everywhere on checkout and the primary db is overloaded after the config change', expected: 'INC-251' },
  { text: 'checkout returning 500 errors, cache hit rate dropped to zero', expected: 'INC-251' },
];

// Unrelated alerts that must never reach the panel (30) or Live Mode (60).
const unrelated = [
  'the printer is out of paper',
  'Disk usage on build-agent-07 is 96%',
  'SSL certificate for marketing site expires in 5 days',
  'Kubernetes node NotReady in eu-west-1b',
  'NullPointerException in report-generator when exporting PDF',
  'Slack integration returns 429 Too Many Requests',
  'Mobile app crash on Android 14 when opening settings',
  'DNS resolution failing for internal.example.com',
  'Elasticsearch cluster status yellow, unassigned shards',
  'The coffee machine on floor 3 is broken',
];

// A new outage on a known service that is NOT a repeat: these
// test both the panel and Live Mode.
const sameServiceNew: { text: string; service: string }[] = [
  { text: 'payment provider returns 503 for card authorisations', service: 'checkout-api' },
  { text: 'checkout page shows wrong currency for EU customers', service: 'checkout-api' },
  { text: 'SAML login loop for enterprise customers after IdP metadata change', service: 'auth-service' },
  { text: 'password reset emails not delivered', service: 'auth-service' },
  { text: 'duplicate webhook deliveries to one partner, signatures valid', service: 'webhook-worker' },
  { text: 'webhook-worker pod OOMKilled during deploy', service: 'webhook-worker' },
];

// Realistic background noise: a site with many unrelated resolved incidents (Jira search caps at 100).
const services = ['search-api', 'billing', 'mobile-gateway', 'reporting', 'cdn-edge', 'email-sender', 'inventory', 'graphql-gw'];
const problems = [
  'OutOfMemoryError heap exhausted during nightly job',
  'disk full on log volume, writes failing',
  'TLS handshake failures from load balancer',
  'slow queries after index drop, CPU 95%',
  'deployment rollback after failed migration',
  'rate limit 429 from upstream provider',
  'connection pool exhausted, requests queued',
  'clock skew broke scheduled jobs',
  'memory leak in worker, pods restarted every hour',
  'stale DNS cache after failover',
];
function noise(count: number): IncidentMemory[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `BG-${i + 1}`,
    service: services[i % services.length],
    title: `${services[i % services.length]}: ${problems[i % problems.length]}`,
    symptoms: `${problems[(i * 3) % problems.length]}, error rate ${(i % 9) + 1}%, latency ${(i % 5) + 1}s`,
    trap: 'n/a',
    verifiedFix: 'n/a',
    resolvedBy: [],
    occurredAt: '2026-01-01T00:00:00Z',
    isDemo: false,
  }));
}

function evaluate(pool: IncidentMemory[]) {
  let top1 = 0;
  let reciprocal = 0;
  const misses: string[] = [];
  // Live Mode passes the new issue's first component as the service, so score each query that way too.
  const liveScores: number[] = [];
  for (const q of queries) {
    const results = matchIncidents(q.text, pool, { limit: 5 });
    const rank = results.findIndex((r) => r.incidentId === q.expected);
    if (rank === 0) top1++;
    else misses.push(`${q.expected} <- "${q.text}" (got ${results[0]?.incidentId ?? 'none'} ${results[0]?.score ?? ''})`);
    if (rank >= 0) reciprocal += 1 / (rank + 1);
    const service = pool.find((inc) => inc.id === q.expected)?.service;
    const top = matchIncidents(q.text, pool, { limit: 1, ...(service ? { service } : {}) })[0];
    liveScores.push(top?.incidentId === q.expected ? top.score : 0);
  }
  const unrelatedScores = [
    ...unrelated.map((t) => matchIncidents(t, pool, { limit: 1 })[0]?.score ?? 0),
    ...sameServiceNew.map((n) => matchIncidents(n.text, pool, { limit: 1, service: n.service })[0]?.score ?? 0),
  ];
  // Share of queries that would get a Live Mode comment at each Settings threshold (40-90), and
  // how many unrelated alerts would get a wrong one.
  const sweep = [40, 45, 50, 55, 60].map((threshold) => ({
    threshold,
    reach: liveScores.filter((s) => s >= threshold).length / queries.length,
    falseComments: unrelatedScores.filter((s) => s >= threshold).length,
  }));
  return {
    top1: top1 / queries.length,
    mrr: reciprocal / queries.length,
    sweep,
    falsePanel: unrelatedScores.filter((s) => s >= 30).length,
    misses,
  };
}

describe('matcher benchmark (FD-020)', () => {
  it.each([
    ['4 demo incidents', 0],
    ['plus 100 unrelated incidents', 100],
  ])('ranks realistic queries correctly with %s', (_name, extra) => {
    const result = evaluate([...memory, ...noise(extra)]);
    const at = (threshold: number) => result.sweep.find((s) => s.threshold === threshold)!;
    console.log(
      `matcher benchmark (${memory.length + extra} incidents, ${queries.length} queries): ` +
        `top-1 ${(result.top1 * 100).toFixed(0)}%, MRR ${result.mrr.toFixed(2)}, ` +
        `false panel matches ${result.falsePanel}/${unrelated.length + sameServiceNew.length}\n  Live Mode by threshold: ` +
        result.sweep.map((s) => `${s.threshold}: ${(s.reach * 100).toFixed(0)}% reach, ${s.falseComments} false`).join(' · ') +
        (result.misses.length ? `\n  misses: ${result.misses.join('\n          ')}` : ''),
    );
    expect(result.top1).toBeGreaterThanOrEqual(0.9);
    expect(result.mrr).toBeGreaterThanOrEqual(0.9);
    expect(result.falsePanel).toBe(0);
    // Regression floors, not goals: Live Mode is deliberately cautious at the default of 60.
    expect(at(60).reach).toBeGreaterThanOrEqual(0.8);
    expect(at(60).falseComments).toBe(0);
  });

  it('answers fast enough for an issue panel and a Jira trigger', () => {
    const pool = [...memory, ...noise(1000)];
    const query = queries[1].text;
    matchIncidents(query, pool); // warm up
    const runs = 20;
    const start = Date.now();
    for (let i = 0; i < runs; i++) matchIncidents(query, pool);
    const perCall = (Date.now() - start) / runs;
    console.log(`matcher speed: ${perCall.toFixed(1)} ms per query over ${pool.length} incidents`);
    // Forge functions time out after 25 s by default; the panel should feel instant.
    expect(perCall).toBeLessThan(250);
  });
});

// Separate challenge set from the December review. Keep recognition and the
// decision to post a comment separate, including on ambiguous paraphrases.
it('reports ranking and reach on the independent review examples', () => {
  const cases = [
      { text: 'redis timed out on checkout', expected: 'INC-204', service: 'checkout-api' },
      { text: 'ReddisTimeoutError checkout-api', expected: 'INC-204', service: 'checkout-api' },
      { text: 'high tail latency talking to redis, retries piling up', expected: 'INC-204', service: 'checkout-api' },
      { text: 'cache conn pool exhausted on checkout', expected: 'INC-204', service: 'checkout-api' },
      { text: 'HTTP 401 after JWT cert rotated', expected: 'INC-188', service: 'auth-service' },
      { text: 'users getting 401s because token verification fails on rotated key', expected: 'INC-188', service: 'auth-service' },
      { text: 'signing keys swapped, mobile clients rejected', expected: 'INC-188', service: 'auth-service' },
      { text: 'outbound hook delivery stalled, third-party endpoint hanging', expected: 'INC-231', service: 'webhook-worker' },
      { text: 'HTTP 500s on checkout after TTL flipped to 0', expected: 'INC-251', service: 'checkout-api' },
      { text: 'database read load surged 9x after redis TTL changed', expected: 'INC-251', service: 'checkout-api' },
      { text: 'checkout_api RedisTimeoutError', expected: 'INC-204', service: undefined },
  ];
  const scores = cases.map(({ text, service, expected }) => {
    const top = matchIncidents(text, memory, { service, limit: 1 })[0];
    return top?.incidentId === expected ? top.score : 0;
  });
  console.log('Review cases, correct top match scores:', scores.join(', '));
  expect(scores.filter(s => s > 0).length).toBeGreaterThanOrEqual(10);
  expect(scores.filter(s => s >= 60).length).toBeGreaterThanOrEqual(5);
});
