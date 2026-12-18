import type { Band, DrillScenario, PlayState } from './types';

export const READY_SCORE = 85;

export const BAND_LABELS: Record<Band, string> = {
  ready: 'Score target met',
  practice: 'Below score target',
  gap: 'Review response steps',
};

export function band(score: number): Band {
  if (score >= READY_SCORE) return 'ready';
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

// Consulting guidance late misses the bonus but is still a consultation.
export function skippedGuidance(s: DrillScenario, state: PlayState): string | null {
  const options = Object.values(s.nodes).flatMap(n => n.choices).filter(c => c.consultsKnowledge);
  if (!options.length || options.some(c => state.path.includes(c.id))) return null;
  return `${options[0].label} — ${options[0].clueOrBlastMessage}`;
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
      reason: `Service disruption: ${findChoiceLabel(s, state, trapId)}`,
    });
  }

  if (overPenalty > 0) {
    deductions.push({
      points: -overPenalty,
      reason: `Recovery time over target (${state.clockMinutes} min vs ${s.targetMttrMinutes} min target)`,
    });
  }

  if (bonus && (trapPenalty || overPenalty)) {
    deductions.push({ points: bonus, reason: 'Consulted guidance before disruption or recovery' });
  }
  return {
    score,
    band: band(score),
    deductions,
  };
}
