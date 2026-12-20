import { describe, expect, it } from 'vitest';
import drill101 from '../../src/demo/drills/DRILL-101.json';
import drill102 from '../../src/demo/drills/DRILL-102.json';
import drill103 from '../../src/demo/drills/DRILL-103.json';
import { applyChoice, startState } from '../../src/shared/engine';
import {
  diffAttemptWithOptimal,
  findOptimalPath,
  formatDebriefMarkdown,
} from '../../src/shared/optimalPath';
import { scoreAttempt } from '../../src/shared/score';
import type { DrillAttempt, DrillScenario } from '../../src/shared/types';

describe('optimal path solver and debrief diff (FX-020)', () => {
  it('finds a 100-score clean path for all three demo drills without infinite loops', () => {
    for (const drill of [drill101, drill102, drill103] as DrillScenario[]) {
      const opt = findOptimalPath(drill);
      expect(opt).not.toBeNull();
      expect(opt!.score).toBe(100);
      expect(opt!.clockMinutes).toBeLessThanOrEqual(drill.targetMttrMinutes);
    }
  });

  it('pinpoints exact divergence step on DRILL-101 trap path (55 vs 100) and formats Markdown', () => {
    const scenario = drill101 as DrillScenario;
    let state = startState(scenario);
    for (const id of ['c1b', 'c2a', 'c3a']) state = applyChoice(scenario, state, id);
    const scored = scoreAttempt(scenario, state);
    const attempt: DrillAttempt = {
      attemptId: 'att-1',
      drillId: scenario.drillId,
      accountId: 'u1',
      path: state.path,
      simulatedMttrMinutes: state.clockMinutes,
      score: scored.score,
      band: scored.band,
      mistakesMade: ['Restart the primary database'],
      completedAt: '2026-12-20T10:00:00Z',
    };
    const diff = diffAttemptWithOptimal(scenario, attempt);
    expect(diff.divergenceStep).toBe(1);
    expect(diff.pointsLost).toBe(45);
    expect(diff.extraMinutes).toBeGreaterThan(0);

    const md = formatDebriefMarkdown(
      scenario,
      {
        attempt,
        deductions: scored.deductions,
        skippedKnowledge: null,
        whoToAsk: [],
        verifiedFixSummary: scenario.verifiedFixSummary,
      },
      diff,
      'Check Redis first',
    );
    expect(md).toContain('DRILL-101');
    expect(md).toContain('55/100');
    expect(md).toContain('Check Redis first');
    expect(md).toContain('Fastest clean path');
  });
});
