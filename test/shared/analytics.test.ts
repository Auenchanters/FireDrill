import { describe, expect, it } from 'vitest';
import drill101 from '../../src/demo/drills/DRILL-101.json';
import drill102 from '../../src/demo/drills/DRILL-102.json';
import incidents from '../../src/demo/incidents.json';
import {
  buildAnalyticsBundle,
  buildCoverageDecayMatrix,
  buildFragilityAndTrapHeatmap,
  buildRiskQuadrant,
} from '../../src/shared/analytics';
import type { DrillAttempt, DrillScenario, IncidentMemory, ServiceReadiness } from '../../src/shared/types';

const now = new Date('2026-12-20T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();

describe('blame-free reliability analytics (FX-009)', () => {
  it('never leaks accountIds, displayNames, or per-person scores in analytics output', () => {
    const rows: ServiceReadiness[] = [
      {
        service: 'checkout-api',
        responders: [
          { accountId: 'acc-secret-1', displayName: 'Priya Nair', drilled: true, isDemo: false },
          { accountId: 'acc-secret-2', displayName: 'Kabir Shah', drilled: false, isDemo: false },
        ],
        drilledCount: 1,
        responderCount: 2,
        lastDrillAt: daysAgo(10),
        publishedDrillIds: ['DRILL-101'],
      },
    ];
    const attempts: DrillAttempt[] = [
      {
        attemptId: 'a1',
        drillId: 'DRILL-101',
        accountId: 'acc-secret-1',
        path: ['c1a', 'c2c', 'c3a'],
        simulatedMttrMinutes: 7,
        score: 100,
        band: 'ready',
        mistakesMade: [],
        completedAt: daysAgo(10),
      },
      {
        attemptId: 'a2',
        drillId: 'DRILL-101',
        accountId: 'acc-secret-2',
        path: ['c1b', 'c2a', 'c3a'],
        simulatedMttrMinutes: 20,
        score: 55,
        band: 'gap',
        mistakesMade: ['Restart the primary database'],
        completedAt: daysAgo(5),
      },
    ];
    const bundle = buildAnalyticsBundle(
      rows,
      attempts,
      [drill101 as DrillScenario, drill102 as DrillScenario],
      incidents as IncidentMemory[],
      now,
    );
    const serialized = JSON.stringify(bundle);
    expect(serialized).not.toContain('acc-secret-1');
    expect(serialized).not.toContain('acc-secret-2');
    expect(serialized).not.toContain('Priya Nair');
    expect(serialized).not.toContain('Kabir Shah');
  });

  it('buckets coverage decay accurately across <30d, 30-60d, 60-90d, and stale', () => {
    const rows: ServiceReadiness[] = [
      {
        service: 'checkout-api',
        responders: [
          { accountId: 'u1', displayName: 'A', drilled: true, isDemo: false },
          { accountId: 'u2', displayName: 'B', drilled: true, isDemo: false },
          { accountId: 'u3', displayName: 'C', drilled: true, isDemo: false },
          { accountId: 'u4', displayName: 'D', drilled: false, isDemo: false },
        ],
        drilledCount: 3,
        responderCount: 4,
        lastDrillAt: daysAgo(5),
        publishedDrillIds: ['DRILL-101'],
      },
    ];
    const attempts: DrillAttempt[] = [
      { attemptId: '1', drillId: 'DRILL-101', accountId: 'u1', path: ['c1a'], simulatedMttrMinutes: 5, score: 100, band: 'ready', mistakesMade: [], completedAt: daysAgo(5) },
      { attemptId: '2', drillId: 'DRILL-101', accountId: 'u2', path: ['c1a'], simulatedMttrMinutes: 5, score: 90, band: 'ready', mistakesMade: [], completedAt: daysAgo(45) },
      { attemptId: '3', drillId: 'DRILL-101', accountId: 'u3', path: ['c1a'], simulatedMttrMinutes: 5, score: 85, band: 'ready', mistakesMade: [], completedAt: daysAgo(75) },
      { attemptId: '4', drillId: 'DRILL-101', accountId: 'u4', path: ['c1b'], simulatedMttrMinutes: 20, score: 55, band: 'gap', mistakesMade: [], completedAt: daysAgo(2) },
    ];
    const matrix = buildCoverageDecayMatrix(rows, attempts, [drill101 as DrillScenario], now);
    expect(matrix[0].buckets).toEqual({ d30: 1, d60: 1, d90: 1, stale: 1 });
    expect(matrix[0].freshPct).toBe(75);
  });

  it('flags >50% hit-rate traps as runbook footguns and ranks shared dependencies', () => {
    const attempts: DrillAttempt[] = [
      { attemptId: '1', drillId: 'DRILL-101', accountId: 'u1', path: ['c1b', 'c2a', 'c3a'], simulatedMttrMinutes: 20, score: 55, band: 'gap', mistakesMade: [], completedAt: daysAgo(1) },
      { attemptId: '2', drillId: 'DRILL-101', accountId: 'u2', path: ['c1b', 'c2a', 'c3a'], simulatedMttrMinutes: 20, score: 55, band: 'gap', mistakesMade: [], completedAt: daysAgo(2) },
      { attemptId: '3', drillId: 'DRILL-101', accountId: 'u3', path: ['c1a', 'c2c', 'c3a'], simulatedMttrMinutes: 7, score: 100, band: 'ready', mistakesMade: [], completedAt: daysAgo(3) },
    ];
    const { dependencyFragility, trapHotspots } = buildFragilityAndTrapHeatmap(
      [drill101 as DrillScenario],
      attempts,
      now,
    );
    expect(trapHotspots[0]).toMatchObject({
      drillId: 'DRILL-101',
      hitCount: 2,
      attemptCount: 3,
      hitRatePct: 67,
      isFootgun: true,
    });
    expect(dependencyFragility.find((d) => d.dependency === 'orders-api')?.observedDownHits).toBe(2);
  });

  it('handles empty inputs with zero NaN or division errors', () => {
    expect(buildCoverageDecayMatrix([], [], [], now)).toEqual([]);
    expect(buildRiskQuadrant([], [], [])).toEqual([]);
    const empty = buildAnalyticsBundle([], [], [], [], now);
    expect(empty.dependencyFragility).toEqual([]);
    expect(empty.trapHotspots).toEqual([]);
    expect(empty.drillFreshness).toEqual([]);
  });
});
