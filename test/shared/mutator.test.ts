import { describe, expect, it } from 'vitest';
import drill101 from '../../src/demo/drills/DRILL-101.json';
import { applyChoice, startState } from '../../src/shared/engine';
import { mutateScenario } from '../../src/shared/mutator';
import { scoreAttempt } from '../../src/shared/score';
import type { DrillScenario } from '../../src/shared/types';
import { validateScenario } from '../../src/shared/validate';

const base = drill101 as DrillScenario;

describe('dynamic Chaos Mutator (FX-014)', () => {
  it('is deterministic per seed and distinct across seeds', () => {
    const a1 = mutateScenario(base, 101);
    const a2 = mutateScenario(base, 101);
    const b = mutateScenario(base, 999);
    expect(a1).toEqual(a2);
    expect(a1.scenario.alert.time).not.toBe(b.scenario.alert.time);
    expect(a1.applied.length).toBeGreaterThan(0);
    expect(a1.hiddenDegraded).toEqual(['redis-cache']);
  });

  it('preserves validateScenario legality and exact server-side replay scoring', () => {
    for (const seed of [1, 7, 42, 1337, 99999]) {
      const { scenario } = mutateScenario(base, seed, { hardMode: true });
      expect(validateScenario(scenario)).toEqual({ ok: true, errors: [] });

      // Play the clean winning path on the mutated scenario and replay on the original scenario.
      let mutState = startState(scenario);
      let origState = startState(base);
      for (const id of ['c1a', 'c2c', 'c3a']) {
        mutState = applyChoice(scenario, mutState, id);
        origState = applyChoice(base, origState, id);
      }
      expect(mutState.resolved).toBe(true);
      expect(scoreAttempt(scenario, mutState).score).toBe(scoreAttempt(base, origState).score);
      expect(scoreAttempt(base, origState).score).toBe(100);
    }
  });
});
