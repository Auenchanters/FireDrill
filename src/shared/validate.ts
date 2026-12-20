import { hasControlChars } from './sanitize';
import type {
  ChoiceType,
  DrillChoice,
  DrillNode,
  DrillScenario,
  ValidationResult,
} from './types';

export const MAX_SERVICE_NAME_LENGTH = 100;
export const MAX_NODE_ID_LENGTH = 64;
export const MAX_CHOICE_ID_LENGTH = 100;

const RESERVED_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  'tolocalestring',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);

/** True when an identifier collides with JS Object.prototype / reserved property keys (EXP-04). */
export function isReservedIdentifier(value: string): boolean {
  return RESERVED_OBJECT_KEYS.has(value.trim().toLowerCase());
}

const VALID_SEVERITIES = new Set(['Sev-1', 'Sev-2', 'Sev-3']);
const VALID_CHOICE_TYPES = new Set<ChoiceType>([
  'diagnostic',
  'cascade_trap',
  'root_fix',
]);
const VALID_STATUSES = new Set(['draft', 'published', 'retired']);
const VALID_CREATED_BY = new Set(['demo', 'template', 'human', 'rovo']);
// nextDrillId keeps counting past DRILL-9999; the database column holds up to 10 digits.
const DRILL_ID_RE = /^DRILL-\d{3,10}$/;
// Property names that would collide with Object.prototype members when a drill's
// service or node names are used as object keys (EXP-04). Kept lowercase because
// isReservedName() normalises candidates with .trim().toLowerCase().
const RESERVED_NAMES = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'tostring',
  'valueof',
  'hasownproperty',
  'isprototypeof',
  'propertyisenumerable',
  'tolocalestring',
  '__definegetter__',
  '__definesetter__',
  '__lookupgetter__',
  '__lookupsetter__',
]);
const MAX_CHOICE_ID_CHARS = 100;
const MAX_TITLE_CHARS = 300;
const MAX_SERVICE_NAME_CHARS = 200;
const MAX_INCIDENT_ID_CHARS = 100;
const MAX_NODE_ID_CHARS = 100;
const MAX_CREATED_AT_CHARS = 64;
const MAX_RUNBOOK_REF_CHARS = 4000;
const MAX_ALERT_TIME_CHARS = 40;
const MAX_ALERT_TEXT_CHARS = 2000;
const MAX_SUMMARY_CHARS = 8000;
const MAX_SERVICES = 50;
const MAX_DEPENDS_ON = 20;
const MAX_CHOICE_LABEL_CHARS = 90;
const MAX_CHOICE_MESSAGE_CHARS = 280;
const MAX_NODE_PROMPT_CHARS = 240;

export function isReservedName(name: string): boolean {
  return RESERVED_NAMES.has(name.trim().toLowerCase());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function checkShape(input: unknown, errors: string[]): input is DrillScenario {
  if (!isRecord(input)) {
    errors.push('Scenario must be a JSON object.');
    return false;
  }

  let shapeOk = true;
  const reqString = (field: string, maxLen?: number) => {
    const val = input[field];
    if (!isNonEmptyString(val)) {
      errors.push(`Field '${field}' is required and must be a non-empty string.`);
      shapeOk = false;
    } else if (maxLen !== undefined && val.length > maxLen) {
      errors.push(`Field '${field}' exceeds ${maxLen} characters.`);
      shapeOk = false;
    }
  };

  reqString('drillId');
  reqString('title', MAX_TITLE_CHARS);
  reqString('serviceName', MAX_SERVICE_NAME_CHARS);
  reqString('sourceIncidentId', MAX_INCIDENT_ID_CHARS);
  reqString('startNodeId', MAX_NODE_ID_CHARS);
  reqString('verifiedFixSummary');
  reqString('doNotRepeatWarning');
  reqString('createdAt', MAX_CREATED_AT_CHARS);

  if (
    typeof input.targetMttrMinutes !== 'number' ||
    !Number.isFinite(input.targetMttrMinutes)
  ) {
    errors.push("Field 'targetMttrMinutes' must be a finite number.");
    shapeOk = false;
  }

  if (!Array.isArray(input.services)) {
    errors.push("Field 'services' must be an array.");
    shapeOk = false;
  } else {
    if (input.services.length > MAX_SERVICES) {
      errors.push(
        `Field 'services' exceeds ${MAX_SERVICES} services (found ${input.services.length}).`,
      );
      shapeOk = false;
    }
    input.services.slice(0, MAX_SERVICES).forEach((svc, idx) => {
      if (
        !isRecord(svc) ||
        !isNonEmptyString(svc.name) ||
        !isStringArray(svc.dependsOn)
      ) {
        errors.push(
          `Service at index ${idx} must have a non-empty 'name' and a 'dependsOn' string array.`,
        );
        shapeOk = false;
      } else {
        if (svc.name.length > MAX_SERVICE_NAME_CHARS) {
          errors.push(
            `Service at index ${idx}: 'name' exceeds ${MAX_SERVICE_NAME_CHARS} characters.`,
          );
          shapeOk = false;
        }
        if (svc.dependsOn.length > MAX_DEPENDS_ON) {
          errors.push(
            `Service at index ${idx}: 'dependsOn' exceeds ${MAX_DEPENDS_ON} entries (found ${svc.dependsOn.length}).`,
          );
          shapeOk = false;
        }
      }
    });
  }
  if (!isStringArray(input.initialDegraded)) {
    errors.push("Field 'initialDegraded' must be an array of service names.");
    shapeOk = false;
  } else if (input.initialDegraded.length > MAX_SERVICES) {
    errors.push(
      `Field 'initialDegraded' exceeds ${MAX_SERVICES} entries (found ${input.initialDegraded.length}).`,
    );
    shapeOk = false;
  }

  if (!isRecord(input.alert)) {
    errors.push("Field 'alert' must be an object.");
    shapeOk = false;
  } else {
    if (
      typeof input.alert.severity !== 'string' ||
      !VALID_SEVERITIES.has(input.alert.severity)
    ) {
      errors.push("Field 'alert.severity' must be 'Sev-1', 'Sev-2', or 'Sev-3'.");
      shapeOk = false;
    }
    if (!isNonEmptyString(input.alert.time)) {
      errors.push("Field 'alert.time' must be a non-empty string.");
      shapeOk = false;
    } else if (input.alert.time.length > MAX_ALERT_TIME_CHARS) {
      errors.push(`Field 'alert.time' exceeds ${MAX_ALERT_TIME_CHARS} characters.`);
      shapeOk = false;
    }
    if (!isNonEmptyString(input.alert.text)) {
      errors.push("Field 'alert.text' must be a non-empty string.");
      shapeOk = false;
    } else if (input.alert.text.length > MAX_ALERT_TEXT_CHARS) {
      errors.push(`Field 'alert.text' exceeds ${MAX_ALERT_TEXT_CHARS} characters.`);
      shapeOk = false;
    }
  }

  if (input.runbookRef !== undefined && typeof input.runbookRef !== 'string') {
    errors.push("Field 'runbookRef' must be a string when provided.");
    shapeOk = false;
  } else if (
    typeof input.runbookRef === 'string' &&
    input.runbookRef.length > MAX_RUNBOOK_REF_CHARS
  ) {
    errors.push(`Field 'runbookRef' exceeds ${MAX_RUNBOOK_REF_CHARS} characters.`);
    shapeOk = false;
  }

  if (
    (typeof input.status !== 'string' || !VALID_STATUSES.has(input.status))
  ) {
    errors.push("Field 'status' must be 'draft', 'published' or 'retired'.");
    shapeOk = false;
  }

  if (
    (typeof input.createdBy !== 'string' ||
      !VALID_CREATED_BY.has(input.createdBy))
  ) {
    errors.push(
      "Field 'createdBy' must be 'demo', 'template', 'human' or 'rovo'.",
    );
    shapeOk = false;
  }

  if (!isRecord(input.nodes)) {
    errors.push("Field 'nodes' must be an object mapping nodeIds to nodes.");
    shapeOk = false;
  } else {
    const nodeEntries = Object.entries(input.nodes);
    if (nodeEntries.length > 50) {
      errors.push(`Field 'nodes' exceeds 50 entries (found ${nodeEntries.length}).`);
      shapeOk = false;
    }
    for (const [key, node] of nodeEntries.slice(0, 50)) {
      if (!isRecord(node)) {
        errors.push(`Node '${key}' must be an object.`);
        shapeOk = false;
        continue;
      }
      if (!isNonEmptyString(node.nodeId)) {
        errors.push(`Node '${key}' must have a non-empty string 'nodeId'.`);
        shapeOk = false;
      } else if (node.nodeId.length > MAX_NODE_ID_CHARS) {
        errors.push(`Node '${key}': 'nodeId' exceeds ${MAX_NODE_ID_CHARS} characters.`);
        shapeOk = false;
      }
      if (!isNonEmptyString(node.prompt)) {
        errors.push(`Node '${key}' must have a non-empty string 'prompt'.`);
        shapeOk = false;
      }
      if (!Array.isArray(node.choices)) {
        errors.push(`Node '${key}' must have a 'choices' array.`);
        shapeOk = false;
      } else {
        if (node.choices.length > 20) {
          errors.push(`Node '${key}': 'choices' exceeds 20 entries (found ${node.choices.length}).`);
          shapeOk = false;
        }
        node.choices.slice(0, 20).forEach((choice, idx) => {
          if (!isRecord(choice)) {
            errors.push(`Node ${key} choice at index ${idx} must be an object.`);
            shapeOk = false;
            return;
          }
          if (!isNonEmptyString(choice.id)) {
            errors.push(`Node ${key} choice at index ${idx} must have a non-empty 'id'.`);
            shapeOk = false;
          } else if (choice.id.length > MAX_CHOICE_ID_CHARS) {
            errors.push(
              `Node ${key} choice at index ${idx}: 'id' exceeds ${MAX_CHOICE_ID_CHARS} characters.`,
            );
            shapeOk = false;
          }
          if (!isNonEmptyString(choice.label)) {
            errors.push(`Node ${key} choice ${String(choice.id ?? idx)}: 'label' must be a non-empty string.`);
            shapeOk = false;
          }
          if (
            typeof choice.outcomeType !== 'string' ||
            !VALID_CHOICE_TYPES.has(choice.outcomeType as ChoiceType)
          ) {
            errors.push(
              `Node ${key} choice ${String(choice.id ?? idx)}: 'outcomeType' must be 'diagnostic', 'cascade_trap', or 'root_fix'.`,
            );
            shapeOk = false;
          }
          if (
            typeof choice.timeCostMinutes !== 'number' ||
            !Number.isFinite(choice.timeCostMinutes)
          ) {
            errors.push(
              `Node ${key} choice ${String(choice.id ?? idx)}: 'timeCostMinutes' must be a finite number.`,
            );
            shapeOk = false;
          }
          if (typeof choice.clueOrBlastMessage !== 'string') {
            errors.push(
              `Node ${key} choice ${String(choice.id ?? idx)}: 'clueOrBlastMessage' must be a string.`,
            );
            shapeOk = false;
          }
          if (!isStringArray(choice.affectedServices)) {
            errors.push(
              `Node ${key} choice ${String(choice.id ?? idx)}: 'affectedServices' must be a string array.`,
            );
            shapeOk = false;
          } else if (choice.affectedServices.length > MAX_SERVICES) {
            errors.push(
              `Node ${key} choice ${String(choice.id ?? idx)}: 'affectedServices' exceeds ${MAX_SERVICES} entries.`,
            );
            shapeOk = false;
          }
          if (
            choice.consultsKnowledge !== undefined &&
            typeof choice.consultsKnowledge !== 'boolean'
          ) {
            errors.push(
              `Node ${key} choice ${String(choice.id ?? idx)}: 'consultsKnowledge' must be a boolean when provided.`,
            );
            shapeOk = false;
          }
          if (
            choice.nextNodeId !== null &&
            typeof choice.nextNodeId !== 'string'
          ) {
            errors.push(
              `Node ${key} choice ${String(choice.id ?? idx)}: 'nextNodeId' must be a string or null.`,
            );
            shapeOk = false;
          }
        });
      }
    }
  }

  return shapeOk;
}

function validateGraphStructure(
  scenario: DrillScenario,
  nodeKeys: Set<string>,
  errors: string[],
): void {
  const nodes: Record<string, DrillNode> = scenario.nodes;
  const startExists = nodeKeys.has(scenario.startNodeId);

  if (nodeKeys.size < 2 || nodeKeys.size > 6) {
    errors.push(`Scenario must have between 2 and 6 nodes (found ${nodeKeys.size}).`);
  }
  if (!startExists) {
    errors.push(`startNodeId '${scenario.startNodeId}' does not exist in nodes.`);
  }

  const reachable = new Set<string>();
  if (startExists) {
    const queue: string[] = [scenario.startNodeId];
    reachable.add(scenario.startNodeId);
    while (queue.length > 0) {
      const current = queue.shift()!;
      const node = nodes[current];
      for (const choice of node.choices) {
        if (
          choice.nextNodeId !== null &&
          nodeKeys.has(choice.nextNodeId) &&
          !reachable.has(choice.nextNodeId)
        ) {
          reachable.add(choice.nextNodeId);
          queue.push(choice.nextNodeId);
        }
      }
    }
  }

  let hasReachableRootFix = false;
  const canResolve = new Set<string>();
  for (const key of nodeKeys) {
    const hasRootFix = nodes[key].choices.some((c) => c.outcomeType === 'root_fix');
    if (hasRootFix) {
      canResolve.add(key);
      if (reachable.has(key)) {
        hasReachableRootFix = true;
      }
    }
  }

  if (!hasReachableRootFix) {
    errors.push('Scenario must have at least one root_fix choice reachable from startNodeId.');
  }

  if (startExists) {
    for (const key of nodeKeys) {
      if (!reachable.has(key)) {
        errors.push(`Node '${key}' is unreachable from startNodeId '${scenario.startNodeId}'.`);
      }
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const key of nodeKeys) {
      if (canResolve.has(key)) continue;
      if (
        nodes[key].choices.some(
          (c) => c.nextNodeId !== null && canResolve.has(c.nextNodeId),
        )
      ) {
        canResolve.add(key);
        changed = true;
      }
    }
  }

  for (const key of nodeKeys) {
    if (!canResolve.has(key)) {
      errors.push(`Node '${key}' cannot reach any root_fix (trap with no escape).`);
    }
  }
}

function validateChoiceRules(
  nodeKey: string,
  choice: DrillChoice,
  seenChoiceIds: Set<string>,
  nodeKeys: Set<string>,
  serviceNames: Set<string>,
  errors: string[],
): void {
  if (choice.id.length > MAX_CHOICE_ID_LENGTH) {
    errors.push(
      `Node ${nodeKey} choice '${choice.id.slice(0, 32)}…': id exceeds ${MAX_CHOICE_ID_LENGTH} characters (${choice.id.length}).`,
    );
  }
  if (hasControlChars(choice.id)) {
    errors.push(`Node ${nodeKey} choice id must not contain control characters.`);
  }
  if (isReservedIdentifier(choice.id)) {
    errors.push(`Node ${nodeKey} choice '${choice.id}': reserved identifier is not allowed.`);
  }
  if (seenChoiceIds.has(choice.id)) {
    errors.push(`Node ${nodeKey} choice ${choice.id}: duplicate choice id '${choice.id}'.`);
  } else {
    seenChoiceIds.add(choice.id);
  }

  if (choice.outcomeType === 'root_fix') {
    if (choice.nextNodeId !== null) {
      errors.push(`Node ${nodeKey} choice ${choice.id}: root_fix must have nextNodeId null.`);
    }
  } else if (choice.nextNodeId === null) {
    errors.push(
      `Node ${nodeKey} choice ${choice.id}: only root_fix may have nextNodeId null.`,
    );
  } else if (!nodeKeys.has(choice.nextNodeId)) {
    errors.push(
      `Node ${nodeKey} choice ${choice.id}: nextNodeId '${choice.nextNodeId}' does not exist.`,
    );
  }

  const cost = choice.timeCostMinutes;
  if (choice.outcomeType === 'cascade_trap') {
    if (cost < 10 || cost > 20) {
      errors.push(
        `Node ${nodeKey} choice ${choice.id}: cascade_trap timeCostMinutes must be between 10 and 20 (got ${cost}).`,
      );
    }
    if (choice.affectedServices.length < 1) {
      errors.push(
        `Node ${nodeKey} choice ${choice.id}: cascade_trap must list at least 1 affected service.`,
      );
    }
    for (const svc of choice.affectedServices) {
      if (!serviceNames.has(svc)) {
        errors.push(
          `Node ${nodeKey} choice ${choice.id}: affected service '${svc}' is not in services.`,
        );
      }
    }
  } else {
    if (cost < 1 || cost > 5) {
      errors.push(
        `Node ${nodeKey} choice ${choice.id}: ${choice.outcomeType} timeCostMinutes must be between 1 and 5 (got ${cost}).`,
      );
    }
  }

  if (
    choice.outcomeType === 'diagnostic' &&
    choice.clueOrBlastMessage.trim().length < 15
  ) {
    errors.push(
      `Node ${nodeKey} choice ${choice.id}: diagnostic clueOrBlastMessage must be at least 15 characters.`,
    );
  }

  if (choice.label.length > MAX_CHOICE_LABEL_CHARS) {
    errors.push(
      `Node ${nodeKey} choice ${choice.id}: label exceeds ${MAX_CHOICE_LABEL_CHARS} characters (${choice.label.length}).`,
    );
  }
  if (choice.clueOrBlastMessage.length > MAX_CHOICE_MESSAGE_CHARS) {
    errors.push(
      `Node ${nodeKey} choice ${choice.id}: clueOrBlastMessage exceeds ${MAX_CHOICE_MESSAGE_CHARS} characters (${choice.clueOrBlastMessage.length}).`,
    );
  }
}

export function validateScenario(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!checkShape(input, errors)) {
    return { ok: false, errors };
  }

  const scenario = input as DrillScenario;

  if (!DRILL_ID_RE.test(scenario.drillId)) {
    errors.push(
      `drillId '${scenario.drillId}' must be DRILL- followed by 3 to 10 digits.`,
    );
  }

  if (scenario.targetMttrMinutes < 5 || scenario.targetMttrMinutes > 30) {
    errors.push(
      `targetMttrMinutes must be between 5 and 30 (got ${scenario.targetMttrMinutes}).`,
    );
  }

  if (!Number.isInteger(scenario.targetMttrMinutes)) errors.push('targetMttrMinutes must be a whole number.');
  if (!/^\d{4}-\d{2}-\d{2}T/.test(scenario.createdAt) || !Number.isFinite(Date.parse(scenario.createdAt))) {
    errors.push('createdAt must be an ISO timestamp.');
  }
  for (const key of ['verifiedFixSummary', 'doNotRepeatWarning'] as const) {
    if (scenario[key].length > MAX_SUMMARY_CHARS) {
      errors.push(`${key} exceeds ${MAX_SUMMARY_CHARS} characters.`);
    }
  }
  const serviceNames = new Set(scenario.services.map((s) => s.name));
  for (const svc of scenario.services) {
    if (isReservedName(svc.name)) {
      errors.push(`Service name '${svc.name}' is a reserved property name.`);
    }
  }
  for (const key of Object.keys(scenario.nodes)) {
    if (isReservedName(key)) errors.push(`Node key '${key}' is a reserved property name.`);
  }
  if (!serviceNames.has(scenario.serviceName)) errors.push('serviceName must name a service in services.');
  if (isReservedIdentifier(scenario.serviceName)) {
    errors.push(`serviceName '${scenario.serviceName}' is a reserved identifier and is not allowed.`);
  }
  if (hasControlChars(scenario.serviceName)) {
    errors.push('serviceName must not contain control characters.');
  }
  if (scenario.serviceName.length > MAX_SERVICE_NAME_LENGTH) {
    errors.push(`serviceName exceeds ${MAX_SERVICE_NAME_LENGTH} characters.`);
  }
  if (new Set(scenario.services.map(s => s.name.trim().toLowerCase())).size !== scenario.services.length) {
    errors.push('Duplicate service names are not allowed.');
  }
  for (const svc of scenario.services) {
    if (isReservedIdentifier(svc.name)) {
      errors.push(`Service name '${svc.name}' is a reserved identifier and is not allowed.`);
    }
    if (hasControlChars(svc.name)) {
      errors.push(`Service name '${svc.name.slice(0, 32)}' must not contain control characters.`);
    }
    if (svc.name.length > MAX_SERVICE_NAME_LENGTH) {
      errors.push(`Service name '${svc.name.slice(0, 32)}…' exceeds ${MAX_SERVICE_NAME_LENGTH} characters.`);
    }
  }
  for (const svcName of scenario.initialDegraded) {
    if (!serviceNames.has(svcName)) {
      errors.push(`initialDegraded service '${svcName}' is not in services.`);
    }
  }
  for (const svc of scenario.services) {
    for (const dep of svc.dependsOn) {
      if (dep === svc.name) errors.push(`Service '${svc.name}' cannot depend on itself.`);
      if (!serviceNames.has(dep)) {
        errors.push(`Service '${svc.name}' dependsOn '${dep}', which is not in services.`);
      }
    }
  }

  const nodeKeys = new Set(Object.keys(scenario.nodes));
  const seenChoiceIds = new Set<string>();

  for (const [key, node] of Object.entries(scenario.nodes)) {
    if (isReservedIdentifier(key) || isReservedIdentifier(node.nodeId)) {
      errors.push(`Node '${key}': reserved identifier is not allowed.`);
    }
    if (hasControlChars(key) || hasControlChars(node.nodeId)) {
      errors.push(`Node '${key.slice(0, 32)}': nodeId must not contain control characters.`);
    }
    if (key.length > MAX_NODE_ID_LENGTH || node.nodeId.length > MAX_NODE_ID_LENGTH) {
      errors.push(`Node '${key.slice(0, 32)}…': nodeId exceeds ${MAX_NODE_ID_LENGTH} characters.`);
    }
    if (node.nodeId !== key) {
      errors.push(
        `Node key '${key}' does not match node.nodeId '${node.nodeId}'.`,
      );
    }
    const labels = new Set(node.choices.map(c => c.label.trim().toLowerCase().replace(/\s+/g, ' ')));
    if (labels.size !== node.choices.length) errors.push(`Node ${key}: duplicate choice labels.`);
    if (node.prompt.length > MAX_NODE_PROMPT_CHARS) {
      errors.push(
        `Node ${key}: prompt exceeds ${MAX_NODE_PROMPT_CHARS} characters (${node.prompt.length}).`,
      );
    }
    if (node.choices.length < 2 || node.choices.length > 4) {
      errors.push(
        `Node ${key}: must have between 2 and 4 choices (found ${node.choices.length}).`,
      );
    }
    for (const choice of node.choices) {
      if (!choice.clueOrBlastMessage.trim()) errors.push(`Choice ${choice.id} must explain its outcome.`);
      if (!Number.isInteger(choice.timeCostMinutes)) errors.push(`Choice ${choice.id} must use whole minutes.`);
      if (choice.outcomeType !== 'cascade_trap' && choice.affectedServices.length) {
        errors.push(`Only traps can affect services (choice ${choice.id}).`);
      }
      validateChoiceRules(
        key,
        choice,
        seenChoiceIds,
        nodeKeys,
        serviceNames,
        errors,
      );
    }
  }

  validateGraphStructure(scenario, nodeKeys, errors);

  return { ok: errors.length === 0, errors };
}
