import { describe, expect, it } from 'vitest';
import incidents from '../../src/demo/incidents.json';
import {
  evaluateCorpusThresholds,
  explainMatches,
  highlightTokens,
  matchIncidents,
  sweepThresholds,
} from '../../src/shared/matcher';
import type { IncidentMemory } from '../../src/shared/types';

const memory = incidents as IncidentMemory[];

describe('explainMatches and threshold tools (FX-007)', () => {
  it('reproduces matchIncidents score, order, and IDs identically with exact breakdown reconciliation', () => {
    const queries = [
      'RedisTimeoutError checkout-api latency +400%',
      'auth-service HTTP 401 JWT signing key rotation invalid_signature',
      'webhook-worker queue depth 50000 slow partner',
      'checkout-api connection pool timeout after deploy',
      'checkout-api banner typography update',
    ];
    for (const symptom of queries) {
      const plain = matchIncidents(symptom, memory, { limit: 3 });
      const explained = explainMatches(symptom, memory, { limit: 3 });
      expect(explained.map((e) => e.result)).toEqual(plain);
      for (const exp of explained) {
        const b = exp.breakdown;
        expect(
          b.textSimPoints + b.clueBoostPoints + b.serviceBonusPoints + b.errorTokenBonusPoints,
        ).toBe(b.rawScore);
        if (b.cappedByInsufficientClues) {
          expect(exp.result.score).toBeLessThanOrEqual(29);
        } else {
          expect(exp.result.score).toBe(b.rawScore);
        }
      }
    }
  });

  it('flags cappedByInsufficientClues when only the component name matches', () => {
    const explained = explainMatches('checkout-api typo in footer button', memory, {
      service: 'checkout-api',
      limit: 3,
    });
    expect(explained.length).toBeGreaterThan(0);
    expect(explained[0].breakdown.serviceBonusPoints).toBe(30);
    expect(explained[0].breakdown.cappedByInsufficientClues).toBe(true);
    expect(explained[0].result.score).toBeLessThanOrEqual(29);
  });

  it('tokenizes highlighted text safely with regex metacharacters and zero mutation', () => {
    const original = 'RedisTimeoutError (checkout-api) [500] + regex.*+?';
    const parts = highlightTokens(original, ['redis', 'timeout', 'regex.*+?']);
    expect(parts.map((p) => p.text).join('')).toBe(original);
    expect(parts.some((p) => p.matched && /redis/i.test(p.text))).toBe(true);
    expect(parts.some((p) => p.matched && /timeout/i.test(p.text))).toBe(true);
  });

  it('sweeps thresholds and evaluates corpus true/false positives', () => {
    const sweep = sweepThresholds([29, 45, 68, 86], 40, 90, 10);
    expect(sweep).toEqual([
      { threshold: 40, qualifyingCount: 3, strongCount: 2 },
      { threshold: 50, qualifyingCount: 2, strongCount: 2 },
      { threshold: 60, qualifyingCount: 2, strongCount: 2 },
      { threshold: 70, qualifyingCount: 1, strongCount: 1 },
      { threshold: 80, qualifyingCount: 1, strongCount: 1 },
      { threshold: 90, qualifyingCount: 0, strongCount: 0 },
    ]);

    const corpus = evaluateCorpusThresholds(
      [
        { symptom: 'RedisTimeoutError checkout-api retries', expectedIncidentId: 'INC-204' },
        { symptom: 'printer out of toner on floor 3', expectedIncidentId: null },
      ],
      memory,
      40,
      90,
      25,
    );
    expect(corpus[0]).toEqual({ threshold: 40, truePositives: 1, falsePositives: 0 });
  });
});
