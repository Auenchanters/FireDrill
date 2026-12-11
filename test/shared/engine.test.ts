import { describe, expect, it } from 'vitest';
import { applyChoice, servicesAfter, startState } from '../../src/shared/engine';
import type { DrillScenario } from '../../src/shared/types';
import drill101Json from '../../src/demo/drills/DRILL-101.json';

const drill101 = drill101Json as DrillScenario;

describe('drill engine (FD-012)', () => {
  it('initialises state from startState', () => {
    const state = startState(drill101);
    expect(state.drillId).toBe('DRILL-101');
    expect(state.currentNodeId).toBe('n1');
    expect(state.clockMinutes).toBe(0);
    expect(state.path).toEqual([]);
    expect(state.trapsHit).toEqual([]);
    expect(state.log).toEqual([]);
    expect(state.consultedBeforeTrapOrFix).toBe(false);
    expect(state.resolved).toBe(false);
    expect(state.serviceStatus).toEqual({
      'checkout-api': 'degraded',
      'redis-cache': 'degraded',
      'primary-db': 'healthy',
      'auth-service': 'healthy',
      'orders-api': 'healthy',
      'billing-worker': 'healthy',
    });
  });

  it('transitions on diagnostic, trap -> services down, and root_fix -> all healthy', () => {
    const s0 = startState(drill101);
    const s1 = applyChoice(drill101, s0, 'c1b'); // cascade_trap: 15m
    expect(s1.clockMinutes).toBe(15);
    expect(s1.currentNodeId).toBe('n2');
    expect(s1.trapsHit).toEqual(['c1b']);
    expect(s1.serviceStatus['primary-db']).toBe('down');
    expect(s1.serviceStatus['orders-api']).toBe('down');
    expect(s1.serviceStatus['billing-worker']).toBe('down');
    expect(s1.serviceStatus['checkout-api']).toBe('degraded');

    const s2 = applyChoice(drill101, s1, 'c2c'); // diagnostic with consultsKnowledge AFTER trap
    expect(s2.clockMinutes).toBe(17);
    expect(s2.currentNodeId).toBe('n3');
    expect(s2.consultedBeforeTrapOrFix).toBe(false);

    const s3 = applyChoice(drill101, s2, 'c3a'); // root_fix: 3m
    expect(s3.clockMinutes).toBe(20);
    expect(s3.resolved).toBe(true);
    expect(s3.currentNodeId).toBeNull();
    expect(s3.path).toEqual(['c1b', 'c2c', 'c3a']);
    expect(s3.log).toHaveLength(3);
    expect(s3.log[2]).toEqual({
      choiceId: 'c3a',
      label: 'Set RETRY_JITTER=true in checkout-api config',
      outcomeType: 'root_fix',
      message: 'Retries spread out. Redis clients drop to 130. Latency is back to 0.4 s.',
      clockAfter: 20,
    });
    for (const status of Object.values(s3.serviceStatus)) {
      expect(status).toBe('healthy');
    }
    expect(servicesAfter(drill101, s3)).toEqual(s3.serviceStatus);
  });

  it('sets consultedBeforeTrapOrFix when consulting before any trap or fix', () => {
    const s0 = startState(drill101);
    const s1 = applyChoice(drill101, s0, 'c1a');
    const s2 = applyChoice(drill101, s1, 'c2c');
    expect(s2.consultedBeforeTrapOrFix).toBe(true);

    // Even if a trap is hit afterwards, the prior consultation flag remains true
    const s3 = applyChoice(drill101, s2, 'c3b');
    expect(s3.consultedBeforeTrapOrFix).toBe(true);
    expect(s3.currentNodeId).toBe('n3');
  });

  it('supports loops on the same node', () => {
    const s0 = startState(drill101);
    const s1 = applyChoice(drill101, s0, 'c1a');
    const s2 = applyChoice(drill101, s1, 'c2a');
    const s3 = applyChoice(drill101, s2, 'c3c'); // stays on n3
    expect(s3.currentNodeId).toBe('n3');
    expect(s3.clockMinutes).toBe(6);
    const s4 = applyChoice(drill101, s3, 'c3a'); // resolves from n3
    expect(s4.resolved).toBe(true);
    expect(s4.clockMinutes).toBe(9);
  });

  it('throws on invalid choiceId and on resolved state', () => {
    const s0 = startState(drill101);
    expect(() => applyChoice(drill101, s0, 'c2a')).toThrow();
    expect(() => applyChoice(drill101, s0, 'nonexistent')).toThrow();

    const s1 = applyChoice(drill101, s0, 'c1a');
    const s2 = applyChoice(drill101, s1, 'c2a');
    const s3 = applyChoice(drill101, s2, 'c3a');
    expect(() => applyChoice(drill101, s3, 'c3a')).toThrow('drill already resolved');
  });

  it('never mutates input state or drill scenario', () => {
    const s0 = startState(drill101);
    const snapshot = JSON.parse(JSON.stringify(s0));
    const s1 = applyChoice(drill101, s0, 'c1b');
    expect(s0).toEqual(snapshot);

    const s1Snapshot = JSON.parse(JSON.stringify(s1));
    const s2 = applyChoice(drill101, s1, 'c2a');
    expect(s1).toEqual(s1Snapshot);
    expect(s2).not.toBe(s1);

    const svc = servicesAfter(drill101, s1);
    svc['checkout-api'] = 'healthy';
    expect(s1.serviceStatus['checkout-api']).toBe('degraded');
  });
});
