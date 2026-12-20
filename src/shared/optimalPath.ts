// Pure optimal-path solver and debrief diff/Markdown formatter (FX-020).
// Zero @forge/* or DOM imports.
import { applyChoice, startState } from './engine';
import { BAND_LABELS, scoreAttempt } from './score';
import type { ChoiceType, Debrief, DrillAttempt, DrillChoice, DrillScenario } from './types';

export interface OptimalPathResult {
  nodePath: string[];
  choiceIds: string[];
  labels: string[];
  stepMinutes: number[];
  clockMinutes: number;
  score: number;
}

export interface ReplayStep {
  choiceId: string;
  label: string;
  outcomeType: ChoiceType;
  minutes: number;
  repeated: boolean;
}

export interface AttemptDiff {
  steps: ReplayStep[];
  optimal: OptimalPathResult | null;
  divergenceStep: number | null; // 1-based decision index where player first diverged
  extraMinutes: number;
  pointsLost: number;
}

interface SearchState {
  nodeId: string;
  consulted: boolean;
  clockMinutes: number;
  nodePath: string[];
  choiceIds: string[];
  labels: string[];
  stepMinutes: number[];
}

/**
 * Finds the highest-scoring, fastest clean path (zero traps) from startNodeId to any root_fix.
 * Safely tracks visited (nodeId, consulted) states so cyclic drills cannot loop.
 */
export function findOptimalPath(scenario: DrillScenario): OptimalPathResult | null {
  const startNode = scenario.nodes[scenario.startNodeId];
  if (!startNode) return null;

  const queue: SearchState[] = [
    {
      nodeId: scenario.startNodeId,
      consulted: false,
      clockMinutes: 0,
      nodePath: [scenario.startNodeId],
      choiceIds: [],
      labels: [],
      stepMinutes: [],
    },
  ];
  const bestTimeByState = new Map<string, number>();
  let best: OptimalPathResult | null = null;

  let expansions = 0;
  while (queue.length > 0 && expansions < 500) {
    // Expand smallest clockMinutes first (Dijkstra)
    queue.sort((a, b) => a.clockMinutes - b.clockMinutes || a.choiceIds.length - b.choiceIds.length);
    const cur = queue.shift()!;
    expansions += 1;

    const stateKey = `${cur.nodeId}:${cur.consulted ? 1 : 0}`;
    const prevBest = bestTimeByState.get(stateKey);
    if (prevBest !== undefined && prevBest <= cur.clockMinutes) continue;
    bestTimeByState.set(stateKey, cur.clockMinutes);

    const node = scenario.nodes[cur.nodeId];
    if (!node) continue;

    for (const choice of node.choices) {
      if (choice.outcomeType === 'cascade_trap') continue;
      if (cur.choiceIds.includes(choice.id)) continue;

      const nextClock = cur.clockMinutes + choice.timeCostMinutes;
      const nextChoiceIds = [...cur.choiceIds, choice.id];
      const nextLabels = [...cur.labels, choice.label];
      const nextMinutes = [...cur.stepMinutes, choice.timeCostMinutes];

      if (choice.outcomeType === 'root_fix') {
        let sim = startState(scenario);
        for (const cid of nextChoiceIds) sim = applyChoice(scenario, sim, cid);
        const scored = scoreAttempt(scenario, sim);
        const candidate: OptimalPathResult = {
          nodePath: cur.nodePath,
          choiceIds: nextChoiceIds,
          labels: nextLabels,
          stepMinutes: nextMinutes,
          clockMinutes: nextClock,
          score: scored.score,
        };
        if (
          !best ||
          candidate.score > best.score ||
          (candidate.score === best.score && candidate.clockMinutes < best.clockMinutes) ||
          (candidate.score === best.score &&
            candidate.clockMinutes === best.clockMinutes &&
            candidate.choiceIds.length < best.choiceIds.length)
        ) {
          best = candidate;
        }
        continue;
      }

      if (choice.nextNodeId && scenario.nodes[choice.nextNodeId]) {
        const nextConsulted = cur.consulted || Boolean(choice.consultsKnowledge);
        if (nextChoiceIds.length < 12) {
          queue.push({
            nodeId: choice.nextNodeId,
            consulted: nextConsulted,
            clockMinutes: nextClock,
            nodePath: [...cur.nodePath, choice.nextNodeId],
            choiceIds: nextChoiceIds,
            labels: nextLabels,
            stepMinutes: nextMinutes,
          });
        }
      }
    }
  }

  return best;
}

function findChoiceById(scenario: DrillScenario, choiceId: string): DrillChoice | undefined {
  for (const node of Object.values(scenario.nodes)) {
    const found = node.choices.find((c) => c.id === choiceId);
    if (found) return found;
  }
  return undefined;
}

export function diffAttemptWithOptimal(scenario: DrillScenario, attempt: DrillAttempt): AttemptDiff {
  const optimal = findOptimalPath(scenario);
  const seen = new Set<string>();
  const steps: ReplayStep[] = attempt.path.map((choiceId) => {
    const choice = findChoiceById(scenario, choiceId);
    const repeated = seen.has(choiceId);
    seen.add(choiceId);
    return {
      choiceId,
      label: choice?.label ?? choiceId,
      outcomeType: choice?.outcomeType ?? 'diagnostic',
      minutes: choice?.timeCostMinutes ?? 0,
      repeated,
    };
  });

  let divergenceStep: number | null = null;
  if (optimal) {
    const maxLen = Math.max(attempt.path.length, optimal.choiceIds.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (attempt.path[i] !== optimal.choiceIds[i]) {
        divergenceStep = i + 1;
        break;
      }
    }
  }

  const extraMinutes = optimal ? Math.max(0, attempt.simulatedMttrMinutes - optimal.clockMinutes) : 0;
  const pointsLost = optimal ? Math.max(0, optimal.score - attempt.score) : 0;

  return { steps, optimal, divergenceStep, extraMinutes, pointsLost };
}

export function formatDebriefMarkdown(
  drill: DrillScenario,
  debrief: Debrief,
  diff: AttemptDiff,
  initialHypothesis?: string | null,
): string {
  const { attempt, deductions, verifiedFixSummary } = debrief;
  const lines: string[] = [
    `## FireDrill Debrief — ${drill.drillId}: ${drill.title}`,
    `- **Service:** ${drill.serviceName} (source: ${drill.sourceIncidentId})`,
    `- **Score:** ${attempt.score}/100 (${BAND_LABELS[attempt.band]})`,
    `- **Simulated recovery:** ${attempt.simulatedMttrMinutes} min (target ${drill.targetMttrMinutes} min)`,
  ];
  if (initialHypothesis) {
    lines.push(`- **Initial hypothesis:** ${initialHypothesis}`);
  }
  lines.push('', '### Your path');
  diff.steps.forEach((step, idx) => {
    const tag = step.outcomeType === 'cascade_trap' ? ' [TRAP]' : step.outcomeType === 'root_fix' ? ' [FIX]' : step.repeated ? ' [REPEAT]' : '';
    lines.push(`${idx + 1}. ${step.label} (+${step.minutes} min)${tag}`);
  });
  if (diff.optimal) {
    lines.push('', `### Fastest clean path (${diff.optimal.clockMinutes} min · ${diff.optimal.score}/100)`);
    diff.optimal.labels.forEach((lbl, idx) => {
      lines.push(`${idx + 1}. ${lbl} (+${diff.optimal!.stepMinutes[idx]} min)`);
    });
  }
  if (deductions.length > 0) {
    lines.push('', '### Score breakdown');
    for (const d of deductions) {
      lines.push(`- ${d.points > 0 ? '+' : ''}${d.points}: ${d.reason}`);
    }
  }
  lines.push('', '### Recorded resolution', verifiedFixSummary);
  if (drill.runbookRef) lines.push(`- **Runbook:** ${drill.runbookRef}`);
  return lines.join('\n');
}
