import { describe, expect, it } from 'vitest';
import drill101 from '../../src/demo/drills/DRILL-101.json';
import {
  buildCustomScenario,
  parseFreeformScenario,
  parseImportedDrill,
  serializeDrillJson,
} from '../../src/shared/customDrill';
import { isCustomDrill, sampleSource } from '../../src/shared/provenance';
import type { DrillScenario } from '../../src/shared/types';
import { validateScenario } from '../../src/shared/validate';

describe('custom scenario builder and Drills-as-Code (FX-012)', () => {
  it('parses raw Slack/log paste and flags missing fix cleanly', () => {
    const pasted = [
      '02:14 UTC alert: payment-api throwing RedisTimeoutError and HTTP 503 after deploy',
      'Wrong move: Restarted payment-db which dropped active checkouts.',
      'Services: payment-api depends on payment-db and redis-cache.',
    ].join('\n');

    const parsed = parseFreeformScenario(pasted);
    expect(parsed.form.serviceName).toBe('payment-api');
    expect(parsed.detectedErrors).toContain('RedisTimeoutError');
    expect(parsed.form.wrongMove).toContain('Restarted payment-db');
    expect(parsed.missingFields).toContain('verifiedFix');
    expect(parsed.form.services.map((s) => s.name)).toContain('redis-cache');
  });

  it('builds a valid isolated custom scenario with human + sampleSource provenance', () => {
    const built = buildCustomScenario(
      {
        title: 'Payment gateway pool saturation',
        serviceName: 'payment-api',
        severity: 'Sev-1',
        targetMttrMinutes: 12,
        alertText: 'payment-api p99 latency 4.8s and 503 errors spiking',
        symptoms: 'Connections exhausted during flash sale',
        cause: 'Unbounded retry loop on downstream timeout',
        wrongMove: 'Restarted payment-db while queues were full',
        trapAffectedServices: ['payment-db', 'orders-worker'],
        verifiedFix: 'Enable circuit breaker and cap retries to 2 with exponential backoff',
        runbookRef: 'RB-payment step 3',
        services: [
          { name: 'payment-api', dependsOn: ['payment-db'] },
          { name: 'payment-db', dependsOn: [] },
          { name: 'orders-worker', dependsOn: ['payment-api'] },
        ],
      },
      { drillId: 'DRILL-205', sourceIncidentId: 'CUSTOM-TEST1234', createdAt: '2026-12-20T10:00:00Z' },
    );

    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.scenario.status).toBe('draft');
    expect(built.scenario.createdBy).toBe('human');
    expect(sampleSource(built.scenario)).toBe(true);
    expect(isCustomDrill(built.scenario)).toBe(true);
    expect(validateScenario(built.scenario)).toEqual({ ok: true, errors: [] });
  });

  it('round-trips export and import while forcing draft/sampleSource and blocking attacks', () => {
    const exported = serializeDrillJson(drill101 as DrillScenario);
    const imported = parseImportedDrill(exported, { drillId: 'DRILL-206', sourceIncidentId: 'CUSTOM-RTRIP' });
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.scenario.status).toBe('draft');
      expect(imported.scenario.createdBy).toBe('human');
      expect(sampleSource(imported.scenario)).toBe(true);
      expect(validateScenario(imported.scenario).ok).toBe(true);
    }

    // Reject prototype pollution keys and oversized payloads
    const protoAttack = '{"__proto__":{"polluted":true},"drillId":"DRILL-101"}';
    expect(parseImportedDrill(protoAttack).ok).toBe(false);
    expect(parseImportedDrill('x'.repeat(70_000)).ok).toBe(false);

    // Secrets in imported JSON are redacted
    const awsKey = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
    const withSecret = exported.replace('RETRY_JITTER=true', awsKey);
    const clean = parseImportedDrill(withSecret, { drillId: 'DRILL-207' });
    expect(clean.ok).toBe(true);
    if (clean.ok) {
      expect(JSON.stringify(clean.scenario)).not.toContain(awsKey);
      expect(JSON.stringify(clean.scenario)).toContain('[REDACTED:AWS_KEY]');
    }
  });

  it('never returns an invalid scenario across 500 fuzz inputs', () => {
    const words = ['api', 'db', 'cache', 'restart', 'rollback', 'flush', 'scale', 'timeout', '503', 'jitter', 'alias', 'shard'];
    let seed = 42;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const pick = () => words[Math.floor(rand() * words.length)];

    for (let i = 0; i < 500; i += 1) {
      const result = buildCustomScenario(
        {
          title: rand() < 0.1 ? '' : `${pick()}-${pick()} outage ${i}`,
          serviceName: rand() < 0.1 ? '' : `${pick()}-service`,
          severity: rand() < 0.33 ? 'Sev-1' : rand() < 0.66 ? 'Sev-2' : 'Sev-3',
          targetMttrMinutes: Math.floor(rand() * 35),
          alertText: `${pick()} ${pick()} error spike`,
          symptoms: `${pick()} latency ${pick()}`,
          cause: `${pick()} misconfiguration`,
          wrongMove: rand() < 0.1 ? '' : `Restarted ${pick()} during traffic spike ${i}`,
          trapAffectedServices: [`${pick()}-db`],
          verifiedFix: rand() < 0.1 ? '' : `Switch ${pick()} flag and drain ${pick()} queue ${i}`,
          services: [
            { name: `${pick()}-service`, dependsOn: [`${pick()}-db`] },
            { name: `${pick()}-db`, dependsOn: [] },
          ],
        },
        { drillId: `DRILL-${300 + i}`, sourceIncidentId: `CUSTOM-FUZZ${i}`, createdAt: '2026-12-20T10:00:00Z' },
      );
      if (result.ok) {
        expect(validateScenario(result.scenario)).toEqual({ ok: true, errors: [] });
      } else {
        expect(result.errors.length).toBeGreaterThan(0);
      }
    }
  });
});
