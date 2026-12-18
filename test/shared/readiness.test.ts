import { describe, expect, it } from 'vitest';
import { readiness } from '../../src/shared/readiness';
import type { DrillAttempt, DrillScenario } from '../../src/shared/types';
import drill101Json from '../../src/demo/drills/DRILL-101.json';
import respondersJson from '../../src/demo/responders.json';

const drill101 = drill101Json as DrillScenario;

const checkoutResponders = respondersJson
  .filter((r) => r.services.includes('checkout-api'))
  .map((r) => ({
    accountId: r.accountId,
    displayName: r.displayName,
    isDemo: true,
  }));

describe('readiness (FD-021)', () => {
  const now = new Date('2026-12-11T12:00:00Z');

  it('counts only ready attempts on published drills within the last 90 days', () => {
    const draftDrill: DrillScenario = {
      ...drill101,
      drillId: 'DRILL-199',
      status: 'draft',
    };

    const attempts: DrillAttempt[] = [
      {
        attemptId: 'a1',
        drillId: 'DRILL-101',
        accountId: 'demo-priya',
        path: ['c1a', 'c2c', 'c3a'],
        simulatedMttrMinutes: 7,
        score: 100,
        band: 'ready',
        mistakesMade: [],
        completedAt: '2026-12-03T10:00:00Z', // 8 days ago -> ready
      },
      {
        attemptId: 'a2',
        drillId: 'DRILL-101',
        accountId: 'demo-kabir',
        path: ['c1a', 'c2a', 'c3a'],
        simulatedMttrMinutes: 7,
        score: 95,
        band: 'ready',
        mistakesMade: [],
        completedAt: '2026-12-08T10:00:00Z', // 3 days ago -> ready (latest)
      },
      {
        attemptId: 'a3',
        drillId: 'DRILL-101',
        accountId: 'demo-arjun',
        path: ['c1b', 'c2a', 'c3a'],
        simulatedMttrMinutes: 20,
        score: 70,
        band: 'practice', // not ready
        mistakesMade: ['Restart the primary database'],
        completedAt: '2026-12-09T10:00:00Z',
      },
      {
        attemptId: 'a4',
        drillId: 'DRILL-101',
        accountId: 'demo-meera',
        path: ['c1a', 'c2a', 'c3a'],
        simulatedMttrMinutes: 7,
        score: 100,
        band: 'ready',
        mistakesMade: [],
        completedAt: '2026-09-01T10:00:00Z', // > 90 days ago -> expired
      },
      {
        attemptId: 'a5',
        drillId: 'DRILL-199', // draft drill -> ignored
        accountId: 'demo-dev',
        path: ['c1a', 'c2a', 'c3a'],
        simulatedMttrMinutes: 7,
        score: 100,
        band: 'ready',
        mistakesMade: [],
        completedAt: '2026-12-10T10:00:00Z',
      },
    ];

    const res = readiness(
      'checkout-api',
      checkoutResponders,
      attempts,
      [drill101, draftDrill],
      now,
    );

    expect(res.service).toBe('checkout-api');
    expect(res.publishedDrillIds).toEqual(['DRILL-101']);
    expect(res.responderCount).toBe(5);
    expect(res.drilledCount).toBe(2);
    // latest attempt on DRILL-101 was a3 (practice) on Dec 09
    expect(res.lastDrillAt).toBe('2026-12-09T10:00:00Z');

    // Sorted alphabetically by displayName, never by score
    expect(res.responders.map((r) => r.displayName)).toEqual([
      'Arjun Mehta (demo)',
      'Dev Kapoor (demo)',
      'Kabir Rao (demo)',
      'Meera Iyer (demo)',
      'Priya Nair (demo)',
    ]);
    expect(
      res.responders.filter((r) => r.drilled).map((r) => r.accountId),
    ).toEqual(['demo-kabir', 'demo-priya']);
  });

  it('ignores letter case in the requested and the published service name', () => {
    const attempt: DrillAttempt = {
      attemptId: 'a1',
      drillId: 'DRILL-101',
      accountId: 'demo-priya',
      path: ['c1a', 'c2c', 'c3a'],
      simulatedMttrMinutes: 7,
      score: 100,
      band: 'ready',
      mistakesMade: [],
      completedAt: '2026-12-03T10:00:00Z',
    };
    const other: DrillScenario = { ...drill101, drillId: 'DRILL-198', serviceName: 'checkout' };
    for (const [asked, published] of [
      ['CHECKOUT-API', 'checkout-api'],
      ['checkout-api', 'Checkout-API'],
    ]) {
      const res = readiness(
        asked,
        checkoutResponders,
        [attempt],
        [{ ...drill101, serviceName: published }, other],
        now,
      );
      expect(res.service).toBe(asked);
      expect(res.publishedDrillIds).toEqual(['DRILL-101']);
      expect(res.drilledCount).toBe(1);
      expect(res.lastDrillAt).toBe(attempt.completedAt);
    }
  });

  it('isolates sample drills, attempts and people when real services share a name', () => {
    const user = { accountId: 'r1', displayName: 'Responder', isDemo: false };
    const own = { ...drill101, drillId: 'DRILL-207', createdBy: 'template' as const };
    const derived = { ...own, drillId: 'DRILL-208', sampleSource: true };
    const attempts: DrillAttempt[] = [drill101, derived].map(d => ({
      drillId: d.drillId, accountId: 'r1', attemptId: d.drillId, path: [], simulatedMttrMinutes: 1,
      score: 100, band: 'ready', mistakesMade: [], completedAt: now.toISOString(),
    }));
    for (const real of [[], [own]]) {
      const row = readiness('checkout-api', [user, ...checkoutResponders], attempts, [drill101, derived, ...real], now);
      expect(row).toMatchObject({ drilledCount: 0, responderCount: 1, lastDrillAt: null,
        responders: [{ ...user, drilled: false }], publishedDrillIds: real.map(d => d.drillId) });
    }
    expect(readiness('checkout-api', checkoutResponders, [], [own], now).responderCount).toBe(0);
  });

  it('returns null lastDrillAt and 0 drilledCount when there are no attempts', () => {
    const res = readiness('checkout-api', checkoutResponders, [], [drill101], now);
    expect(res.lastDrillAt).toBeNull();
    expect(res.drilledCount).toBe(0);
    expect(res.responderCount).toBe(5);
  });
});
