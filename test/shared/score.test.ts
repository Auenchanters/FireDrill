import { describe, expect, it } from 'vitest';
import { applyChoice, startState } from '../../src/shared/engine';
import { BAND_LABELS, band, scoreAttempt, skippedGuidance } from '../../src/shared/score';
import type { DrillScenario, PlayState } from '../../src/shared/types';
import drill101Json from '../../src/demo/drills/DRILL-101.json';

const drill101 = drill101Json as DrillScenario;

function playPath(drill: DrillScenario, choiceIds: string[]): PlayState {
  let state = startState(drill);
  for (const id of choiceIds) {
    state = applyChoice(drill, state, id);
  }
  return state;
}

describe('scoring (FD-013)', () => {
  it('must-pass 1: c1b, c2a, c3a -> clock 20, 1 trap -> 55, gap', () => {
    const state = playPath(drill101, ['c1b', 'c2a', 'c3a']);
    expect(state.clockMinutes).toBe(20);
    expect(state.trapsHit).toEqual(['c1b']);

    const result = scoreAttempt(drill101, state);
    expect(result.score).toBe(55);
    expect(result.band).toBe('gap');
    expect(result.deductions).toHaveLength(2);
    expect(result.deductions[0]).toEqual({
      points: -25,
      reason: 'Service disruption: Restart the primary database',
    });
    expect(result.deductions[1].points).toBe(-20);
  });

  it('distinguishes late consultation from skipped guidance', () => {
    const late = playPath(drill101, ['c1b', 'c2c', 'c3a']);
    expect(late.consultedBeforeTrapOrFix).toBe(false);
    expect(skippedGuidance(drill101, late)).toBeNull();
    expect(skippedGuidance(drill101, playPath(drill101, ['c1b', 'c2a', 'c3a']))).toBeTruthy();
  });

  it('must-pass 2: c1a, c2c, c3a -> clock 7, consulted -> 100 capped, ready', () => {
    const state = playPath(drill101, ['c1a', 'c2c', 'c3a']);
    expect(state.clockMinutes).toBe(7);
    expect(state.consultedBeforeTrapOrFix).toBe(true);

    const result = scoreAttempt(drill101, state);
    expect(result.score).toBe(100);
    expect(result.band).toBe('ready');
    expect(result.deductions).toEqual([]);
  });

  it('must-pass 3: c1a, c2a, c3c, c3a -> clock 9 -> 100, ready', () => {
    const state = playPath(drill101, ['c1a', 'c2a', 'c3c', 'c3a']);
    expect(state.clockMinutes).toBe(9);
    expect(state.consultedBeforeTrapOrFix).toBe(false);

    const result = scoreAttempt(drill101, state);
    expect(result.score).toBe(100);
    expect(result.band).toBe('ready');
    expect(result.deductions).toEqual([]);
  });

  it('must-pass 4: c1b, c2b, c3b, c3a -> clock 48, 3 traps -> clamped 0, gap', () => {
    const state = playPath(drill101, ['c1b', 'c2b', 'c3b', 'c3a']);
    expect(state.clockMinutes).toBe(48);
    expect(state.trapsHit).toHaveLength(3);

    const result = scoreAttempt(drill101, state);
    expect(result.score).toBe(0);
    expect(result.band).toBe('gap');
    expect(result.deductions.reduce((sum, d) => sum + d.points, 0)).toBe(-145);
  });

  it('applies +5 bonus when consulted before trap and maps bands at boundaries', () => {
    const state = playPath(drill101, ['c1c', 'c2c', 'c3b', 'c3a']);
    // clock: 2 + 2 + 15 + 3 = 22 -> over = 12 -> overPenalty = 20; trapPenalty = 25; bonus = +5 -> 60
    const result = scoreAttempt(drill101, state);
    expect(result.score).toBe(60);
    expect(result.deductions.reduce((n, row) => n + row.points, 100)).toBe(result.score);
    expect(result.band).toBe('practice');

    expect(band(100)).toBe('ready');
    expect(band(85)).toBe('ready');
    expect(band(84)).toBe('practice');
    expect(band(60)).toBe('practice');
    expect(band(59)).toBe('gap');
    expect(band(0)).toBe('gap');
    expect(BAND_LABELS.ready).toBe('Score target met');
  });

  it('throws when scoring an unresolved state', () => {
    const s0 = startState(drill101);
    expect(() => scoreAttempt(drill101, s0)).toThrow();
  });

  it('FX-004: deducts 5 points for each repeated ineffective diagnostic action', () => {
    // c1a (2) -> c2a (2) -> c3c (2) -> c3c (2, repeated!) -> c3a (3) = 11 min (over = 1 -> 0 time penalty)
    const state = playPath(drill101, ['c1a', 'c2a', 'c3c', 'c3c', 'c3a']);
    const result = scoreAttempt(drill101, state);
    expect(result.score).toBe(95);
    expect(result.deductions).toEqual([
      {
        points: -5,
        reason: expect.stringContaining('Repeated action without new evidence:'),
      },
    ]);
  });
});
