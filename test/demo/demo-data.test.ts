// FD-001 / FD-011 / FD-016: demo content loads, validates via validateScenario, and produces expected readiness.
import { describe, expect, it } from 'vitest';
import { applyChoice, startState } from '../../src/shared/engine';
import { readiness } from '../../src/shared/readiness';
import { scoreAttempt } from '../../src/shared/score';
import type { DrillAttempt, DrillScenario, IncidentMemory } from '../../src/shared/types';
import { validateScenario } from '../../src/shared/validate';
import attemptsJson from '../../src/demo/attempts.json';
import drill101Json from '../../src/demo/drills/DRILL-101.json';
import drill102Json from '../../src/demo/drills/DRILL-102.json';
import drill103Json from '../../src/demo/drills/DRILL-103.json';
import incidentsJson from '../../src/demo/incidents.json';
import respondersJson from '../../src/demo/responders.json';

const drills = [
  drill101Json as DrillScenario,
  drill102Json as DrillScenario,
  drill103Json as DrillScenario,
];
const incidents = incidentsJson as IncidentMemory[];

describe('demo data', () => {
  it('DRILL-101, DRILL-102, and DRILL-103 load and pass validateScenario', () => {
    expect(drills.map((d) => d.drillId)).toEqual([
      'DRILL-101',
      'DRILL-102',
      'DRILL-103',
    ]);
    for (const drill of drills) {
      expect(validateScenario(drill), drill.drillId).toEqual({
        ok: true,
        errors: [],
      });
    }
  });

  it('shows partner timeouts as degraded in the webhook drill until recovery', () => {
    const drill = drill103Json as DrillScenario;
    let state = startState(drill);
    expect(state.serviceStatus['partner-api']).toBe('degraded');
    state = applyChoice(drill, state, 'c1a');
    expect(state.log[0].message).toContain('partner-api');
    expect(state.serviceStatus['partner-api']).toBe('degraded');
    state = applyChoice(drill, applyChoice(drill, state, 'c2c'), 'c3a');
    expect(state.serviceStatus['partner-api']).toBe('healthy');
    expect(scoreAttempt(drill, state).score).toBe(100);
  });

  it.each(drills)('offers distinct short and investigative routes in $drillId', drill => {
    const start = drill.nodes[drill.startNodeId];
    const branch = start.choices.find(c => c.nextNodeId === 'n4')!;
    expect(new Set(start.choices.map(c => c.nextNodeId)).size).toBeGreaterThan(1);
    for (const path of [[branch.id, 'c4a', 'c3a'], [branch.id, 'c4b', 'c2a', 'c3a']]) {
      expect(path.reduce((state, id) => applyChoice(drill, state, id), startState(drill)).resolved).toBe(true);
    }
  });

  it('incidents and responders load', () => {
    expect(incidents.map((i) => i.id)).toEqual([
      'INC-204',
      'INC-188',
      'INC-231',
      'INC-251',
    ]);
    expect(incidents.every((i) => i.isDemo)).toBe(true);
    expect(respondersJson).toHaveLength(6);
  });

  it('demo attempts match engine scoring and yield 2/5, 0/3, 2/2 readiness', () => {
    const now = new Date('2026-12-11T12:00:00Z');
    const drillById = new Map(drills.map((d) => [d.drillId, d]));

    const materializedAttempts: DrillAttempt[] = attemptsJson.map((entry) => {
      const drill = drillById.get(entry.drillId)!;
      let state = startState(drill);
      for (const choiceId of entry.path) {
        state = applyChoice(drill, state, choiceId);
      }
      const scored = scoreAttempt(drill, state);
      expect(scored.score).toBe(entry.score);
      expect(scored.band).toBe(entry.band);
      expect(state.clockMinutes).toBe(entry.simulatedMttrMinutes);

      const completedAt = new Date(
        now.getTime() - entry.daysAgo * 24 * 60 * 60 * 1000,
      ).toISOString();

      return {
        attemptId: entry.attemptId,
        drillId: entry.drillId,
        accountId: entry.accountId,
        path: entry.path,
        simulatedMttrMinutes: entry.simulatedMttrMinutes,
        score: entry.score,
        band: entry.band as DrillAttempt['band'],
        mistakesMade: entry.mistakesMade,
        completedAt,
      };
    });

    const forService = (svc: string) =>
      readiness(
        svc,
        respondersJson
          .filter((r) => r.services.includes(svc))
          .map((r) => ({
            accountId: r.accountId,
            displayName: r.displayName,
            isDemo: true,
          })),
        materializedAttempts,
        drills,
        now,
      );

    const checkout = forService('checkout-api');
    expect(`${checkout.drilledCount} of ${checkout.responderCount}`).toBe('2 of 5');

    const auth = forService('auth-service');
    expect(`${auth.drilledCount} of ${auth.responderCount}`).toBe('0 of 3');

    const webhook = forService('webhook-worker');
    expect(`${webhook.drilledCount} of ${webhook.responderCount}`).toBe('2 of 2');
  });
});
