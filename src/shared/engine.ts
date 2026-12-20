import type {
  DrillChoice,
  DrillScenario,
  PlayState,
  ServiceStatus,
} from './types';

function nullStatusMap(): Record<string, ServiceStatus> {
  return Object.create(null) as Record<string, ServiceStatus>;
}

export function startState(s: DrillScenario): PlayState {
  const degraded = new Set(s.initialDegraded);
  const serviceStatus: Record<string, ServiceStatus> = Object.create(null);
  const serviceStatus = nullStatusMap();
  for (const svc of s.services) {
    serviceStatus[svc.name] = degraded.has(svc.name) ? 'degraded' : 'healthy';
  }

  return {
    drillId: s.drillId,
    currentNodeId: s.startNodeId,
    clockMinutes: 0,
    serviceStatus,
    path: [],
    trapsHit: [],
    consultedBeforeTrapOrFix: false,
    log: [],
    resolved: false,
  };
}

export function applyChoice(
  s: DrillScenario,
  state: PlayState,
  choiceId: string,
): PlayState {
  if (state.resolved) {
    throw new Error('drill already resolved');
  }
  if (state.currentNodeId === null) {
    throw new Error(`choice '${choiceId}' is not valid: no current node`);
  }

  const node = Object.hasOwn(s.nodes, state.currentNodeId)
    ? s.nodes[state.currentNodeId]
    : undefined;
  if (!node) {
    throw new Error(`current node '${state.currentNodeId}' does not exist`);
  }

  const choice: DrillChoice | undefined = node.choices.find(
    (c) => c.id === choiceId,
  );
  if (!choice) {
    throw new Error(
      `choice '${choiceId}' is not in node '${state.currentNodeId}'`,
    );
  }

  const clockAfter = state.clockMinutes + choice.timeCostMinutes;
  const nextServiceStatus: Record<string, ServiceStatus> = Object.assign(
    Object.create(null),
    state.serviceStatus,
  );
  const nextServiceStatus = nullStatusMap();
  for (const [name, status] of Object.entries(state.serviceStatus)) {
    nextServiceStatus[name] = status;
  }
  const nextTrapsHit = [...state.trapsHit];

  const hadPriorTrapOrFix =
    state.trapsHit.length > 0 ||
    state.log.some(
      (entry) =>
        entry.outcomeType === 'cascade_trap' ||
        entry.outcomeType === 'root_fix',
    );
  const consultedBeforeTrapOrFix =
    state.consultedBeforeTrapOrFix ||
    (Boolean(choice.consultsKnowledge) &&
      !hadPriorTrapOrFix &&
      choice.outcomeType === 'diagnostic');

  let resolved = false;
  let currentNodeId: string | null = choice.nextNodeId;

  if (choice.outcomeType === 'cascade_trap') {
    nextTrapsHit.push(choice.id);
    for (const svc of choice.affectedServices) {
      nextServiceStatus[svc] = 'down';
    }
  } else if (choice.outcomeType === 'root_fix') {
    resolved = true;
    currentNodeId = null;
    for (const svc of s.services) {
      nextServiceStatus[svc.name] = 'healthy';
    }
    for (const key of Object.keys(nextServiceStatus)) {
      nextServiceStatus[key] = 'healthy';
    }
  }

  return {
    drillId: state.drillId,
    currentNodeId,
    clockMinutes: clockAfter,
    serviceStatus: nextServiceStatus,
    path: [...state.path, choice.id],
    trapsHit: nextTrapsHit,
    consultedBeforeTrapOrFix,
    log: [
      ...state.log,
      {
        choiceId: choice.id,
        label: choice.label,
        outcomeType: choice.outcomeType,
        message: choice.clueOrBlastMessage,
        clockAfter,
      },
    ],
    resolved,
  };
}

export function servicesAfter(
  s: DrillScenario,
  state: PlayState,
): Record<string, ServiceStatus> {
  const out: Record<string, ServiceStatus> = Object.create(null);
  for (const svc of s.services) {
    const current = Object.hasOwn(state.serviceStatus, svc.name)
      ? state.serviceStatus[svc.name]
      : 'healthy';
    out[svc.name] = state.resolved ? 'healthy' : current;
  const out = nullStatusMap();
  for (const svc of s.services) {
    out[svc.name] = state.resolved
      ? 'healthy'
      : (Object.hasOwn(state.serviceStatus, svc.name) ? state.serviceStatus[svc.name] : 'healthy');
  }
  for (const [name, status] of Object.entries(state.serviceStatus)) {
    if (!Object.hasOwn(out, name)) {
      out[name] = state.resolved ? 'healthy' : status;
    }
  }
  return out;
}
