import type { Band, DrillScenario, PlayState } from './types';

export const BAND_LABELS: Record<Band, string> = {
  ready: 'On-call ready',
  practice: 'Needs practice',
  gap: 'Runbook gap flagged',
};

export function band(score: number): Band {
  if (score >= 85) return 'ready';
  if (score >= 60) return 'practice';
  return 'gap';
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function findChoiceLabel(
  s: DrillScenario,
  state: PlayState,
  choiceId: string,
): string {
  const fromLog = state.log.find((entry) => entry.choiceId === choiceId);
  if (fromLog) return fromLog.label;

  for (const node of Object.values(s.nodes)) {
    const found = node.choices.find((c) => c.id === choiceId);
    if (found) return found.label;
  }
  return choiceId;
}

export function scoreAttempt(
  s: DrillScenario,
  state: PlayState,
): {
  score: number;
  band: Band;
  deductions: { points: number; reason: string }[];
} {
  if (!state.resolved) {
    throw new Error('cannot score an unresolved drill state');
  }

  const over = Math.max(0, state.clockMinutes - s.targetMttrMinutes);
  const overPenalty = Math.floor(over / 5) * 10;
  const trapPenalty = 25 * state.trapsHit.length;
  const bonus = state.consultedBeforeTrapOrFix ? 5 : 0;

  const score = clamp(100 - trapPenalty - overPenalty + bonus, 0, 100);
  const deductions: { points: number; reason: string }[] = [];

  for (const trapId of state.trapsHit) {
    deductions.push({
      points: -25,
      reason: `Trap: ${findChoiceLabel(s, state, trapId)}`,
    });
  }

  if (overPenalty > 0) {
    deductions.push({
      points: -overPenalty,
      reason: `Time over target MTTR (${state.clockMinutes} min vs ${s.targetMttrMinutes} min target)`,
    });
  }

  if (bonus && (trapPenalty || overPenalty)) {
    deductions.push({ points: bonus, reason: 'Consulted guidance before the first trap or fix' });
  }
  return {
    score,
    band: band(score),
    deductions,
  };
}
