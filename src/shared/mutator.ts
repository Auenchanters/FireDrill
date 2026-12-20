// Deterministic "Chaos Mutator" for Hard Mode replay without memorization.
// Preserves choice IDs, graph topology, time costs, outcome types, and validateScenario() legality
// so server-side replay in finishAttempt() validates identically.
import type { DrillChoice, DrillNode, DrillScenario } from './types';

export interface MutationResult {
  scenario: DrillScenario;
  applied: string[];
  /** Non-primary services masked on initial load until the first diagnostic move (fog-of-war). */
  hiddenDegraded: string[];
}

function nextRand(state: { s: number }): number {
  state.s = (Math.imul(state.s ^ (state.s >>> 15), 2246822519) + 1013904223) >>> 0;
  return state.s / 0x100000000;
}

function shuffleWithSeed<T>(items: readonly T[], state: { s: number }): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand(state) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function parseClockMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh > 23 || mm > 59) return null;
  return hh * 60 + mm;
}

function formatClockMinutes(totalMinutes: number): string {
  const norm = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(norm / 60)).padStart(2, '0');
  const mm = String(norm % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function shiftTimestampsInText(text: string, deltaMinutes: number): string {
  if (deltaMinutes === 0) return text;
  return text.replace(/\[(\d{1,2}:\d{2})\]/g, (full, stamp: string) => {
    const mins = parseClockMinutes(stamp);
    return mins === null ? full : `[${formatClockMinutes(mins + deltaMinutes)}]`;
  });
}

const SYNONYMS: readonly [RegExp, string, string][] = [
  [/\bspiking\b/gi, 'spiking', 'elevated'],
  [/\belevated\b/gi, 'elevated', 'spiking'],
  [/\bnormal\b/gi, 'normal', 'baseline'],
  [/\bbaseline\b/gi, 'baseline', 'normal'],
  [/\bcomplaining\b/gi, 'complaining', 'reporting failures'],
];

function paraphraseAlert(text: string, pick: number): string {
  for (const [re, _from, to] of SYNONYMS) {
    if (re.test(text) && pick % 2 === 0) {
      return text.replace(re, to);
    }
  }
  return text;
}

function maskKnowledgeLabel(choice: DrillChoice): string {
  if (!choice.consultsKnowledge) return choice.label;
  // Remove explicit runbook step spoilers in Hard Mode while keeping the action clear.
  const generic = 'Review internal runbooks and team notes';
  return choice.label.toLowerCase() === generic.toLowerCase() ? choice.label : generic;
}

export function mutateScenario(
  scenario: DrillScenario,
  seed: number,
  opts?: { hardMode?: boolean },
): MutationResult {
  const hardMode = opts?.hardMode !== false;
  const state = { s: (Math.floor(seed) ^ 0x9e3779b9) >>> 0 || 1 };
  const applied: string[] = [];

  // 1. Shift alert clock and matching [HH:MM] clue stamps by a deterministic offset (1h..22h).
  const shiftMinutes = 67 + Math.floor(nextRand(state) * 1260);
  const baseAlertMin = parseClockMinutes(scenario.alert.time);
  const shiftedAlertTime =
    baseAlertMin !== null ? formatClockMinutes(baseAlertMin + shiftMinutes) : scenario.alert.time;
  if (shiftedAlertTime !== scenario.alert.time) {
    applied.push(`Shifted incident window to ${shiftedAlertTime}`);
  }

  // 2. Paraphrase alert framing without touching metrics, service names, or error tokens.
  const nextAlertText = paraphraseAlert(scenario.alert.text, Math.floor(nextRand(state) * 10));
  if (nextAlertText !== scenario.alert.text) {
    applied.push('Reframed alert wording');
  }

  // 3. Deterministically shuffle choice order per node and mask runbook hints in Hard Mode.
  const nodes: Record<string, DrillNode> = {};
  let shuffledAny = false;
  let maskedHint = false;
  for (const [nodeId, node] of Object.entries(scenario.nodes)) {
    const existingLabels = new Set(node.choices.map((c) => c.label.trim().toLowerCase()));
    const mappedChoices = node.choices.map((c) => {
      let label = c.label;
      if (hardMode && c.consultsKnowledge) {
        const candidate = maskKnowledgeLabel(c);
        if (!existingLabels.has(candidate.toLowerCase())) {
          label = candidate;
          existingLabels.add(candidate.toLowerCase());
          maskedHint = true;
        }
      }
      return {
        ...c,
        label,
        clueOrBlastMessage: shiftTimestampsInText(c.clueOrBlastMessage, shiftMinutes),
      };
    });
    const shuffled = shuffleWithSeed(mappedChoices, state);
    if (shuffled.some((c, idx) => c.id !== node.choices[idx]?.id)) shuffledAny = true;
    nodes[nodeId] = { ...node, choices: shuffled };
  }
  if (shuffledAny) applied.push('Shuffled decision order');
  if (maskedHint) applied.push('Masked explicit runbook pointers');

  // 4. Fog-of-war: mask 1 non-primary initially degraded service until first diagnostic click.
  const nonPrimaryDegraded = scenario.initialDegraded.filter((s) => s !== scenario.serviceName);
  const hiddenDegraded =
    hardMode && nonPrimaryDegraded.length > 0 ? [nonPrimaryDegraded[0]] : [];
  if (hiddenDegraded.length > 0) {
    applied.push('Fog-of-war active on secondary service');
  }

  return {
    scenario: {
      ...scenario,
      alert: {
        ...scenario.alert,
        time: shiftedAlertTime,
        text: nextAlertText,
      },
      nodes,
    },
    applied,
    hiddenDegraded,
  };
}
