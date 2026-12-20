// Pure custom scenario builder, free-form log/Slack parser, and Drills-as-Code JSON import/export.
// Zero @forge/* or DOM imports.
import {
  buildDraftScenario,
  clip,
  guidanceFromText,
  parseServicesLine,
  type DraftResult,
} from './draft';
import { redactObjectStrings, redactSecrets } from './sanitize';
import type { DrillScenario, DrillService } from './types';
import { validateScenario } from './validate';

export interface CustomScenarioForm {
  title: string;
  serviceName: string;
  severity: 'Sev-1' | 'Sev-2' | 'Sev-3';
  targetMttrMinutes: number;
  alertText: string;
  symptoms: string;
  cause: string;
  wrongMove: string;
  trapAffectedServices: string[];
  verifiedFix: string;
  runbookRef?: string;
  services: DrillService[];
}

export interface ParsedFreeformDraft {
  form: CustomScenarioForm;
  detectedServices: string[];
  detectedErrors: string[];
  missingFields: ('wrongMove' | 'verifiedFix' | 'alertText')[];
}

const SERVICE_TOKEN_RE = /\b([a-z][a-z0-9-]*(?:-(?:api|service|worker|db|cache|queue|proxy|gateway|index|store|redis|kafka)))\b/gi;
const ERROR_TOKEN_RE = /\b([A-Za-z][A-Za-z0-9]*(?:Error|Exception)|HTTP\s*5\d\d|OOMKilled|CrashLoopBackOff|ECONNREFUSED|ETIMEDOUT)\b/g;
const MAX_IMPORT_BYTES = 64 * 1024;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function normalizeServiceName(name: string): string {
  return name.trim().replace(/[^\w.-]/g, '').slice(0, 40);
}

/**
 * Heuristically extracts an editable CustomScenarioForm from any pasted Slack thread,
 * raw log snippet, or free-form outage description—even without structured headers.
 */
export function parseFreeformScenario(rawInput: string): ParsedFreeformDraft {
  const clean = redactSecrets(rawInput).text.trim();
  const { trap, verifiedFix } = guidanceFromText(clean);

  // Detect service tokens from explicit Services: line first, then free text.
  const svcLineMatch = /(?:^|\n)\s*(?:affected\s+services?|services?|components?)\s*:\s*([^\n]+)/i.exec(clean);
  const parsedLine = svcLineMatch ? parseServicesLine(svcLineMatch[1]) : { primary: undefined, dependsOn: [], all: [] };

  const detectedSet = new Map<string, string>();
  const addDetected = (name: string) => {
    const norm = normalizeServiceName(name);
    if (norm.length < 2) return;
    const key = norm.toLowerCase();
    if (!detectedSet.has(key) && detectedSet.size < 6) detectedSet.set(key, norm);
  };
  for (const s of parsedLine.all) addDetected(s);
  for (const m of clean.matchAll(SERVICE_TOKEN_RE)) addDetected(m[1]);
  const detectedServices = Array.from(detectedSet.values());

  const detectedErrors = Array.from(
    new Set(Array.from(clean.matchAll(ERROR_TOKEN_RE), (m) => m[1])),
  ).slice(0, 6);

  const primary = parsedLine.primary || detectedServices[0] || 'app-service';
  const services: DrillService[] = [];
  if (parsedLine.primary && parsedLine.dependsOn.length > 0) {
    services.push({ name: parsedLine.primary, dependsOn: [...parsedLine.dependsOn] });
    for (const dep of parsedLine.dependsOn) {
      if (!services.some((s) => s.name.toLowerCase() === dep.toLowerCase())) {
        services.push({ name: dep, dependsOn: [] });
      }
    }
    for (const extra of detectedServices) {
      if (services.length >= 6) break;
      if (!services.some((s) => s.name.toLowerCase() === extra.toLowerCase())) {
        services.push({ name: extra, dependsOn: [primary] });
      }
    }
  } else {
    services.push({ name: primary, dependsOn: [] });
    for (const extra of detectedServices) {
      if (services.length >= 6) break;
      if (extra.toLowerCase() !== primary.toLowerCase()) {
        services.push({ name: extra, dependsOn: [primary] });
      }
    }
  }

  const firstLine = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.length >= 8 && !/^(?:wrong move|verified fix|services?)\s*:/i.test(l)) ?? '';

  const severity: 'Sev-1' | 'Sev-2' | 'Sev-3' =
    /\bsev-?1\b|\boutage\b|\bdown\b|\b100%|\ball users\b|\bOOMKilled\b/i.test(clean)
      ? 'Sev-1'
      : /\bsev-?3\b|\bminor\b/i.test(clean)
        ? 'Sev-3'
        : 'Sev-2';

  const title = clip(
    firstLine || (detectedErrors[0] ? `${primary}: ${detectedErrors[0]}` : `${primary} incident drill`),
    100,
  );
  const alertText = clip(
    firstLine || (detectedErrors.length ? `${primary} reporting ${detectedErrors.join(', ')}` : ''),
    200,
  );
  const runbookMatch = /(?:^|\n)\s*runbook\s*:\s*([^\n]+)/i.exec(clean);
  const causeMatch = /(?:^|\n)\s*(?:root\s+cause|cause)\s*:\s*([^\n]+)/i.exec(clean);

  const otherServices = services.map((s) => s.name).filter((n) => n !== primary);
  const missingFields: ParsedFreeformDraft['missingFields'] = [];
  if (!trap) missingFields.push('wrongMove');
  if (!verifiedFix) missingFields.push('verifiedFix');
  if (!alertText) missingFields.push('alertText');

  return {
    form: {
      title,
      serviceName: primary,
      severity,
      targetMttrMinutes: 10,
      alertText,
      symptoms: clean,
      cause: causeMatch?.[1]?.trim() ?? '',
      wrongMove: trap,
      trapAffectedServices: otherServices.length > 0 ? otherServices.slice(0, 2) : [primary],
      verifiedFix,
      ...(runbookMatch?.[1]?.trim() ? { runbookRef: clip(runbookMatch[1].trim(), 120) } : {}),
      services,
    },
    detectedServices,
    detectedErrors,
    missingFields,
  };
}

/**
 * Builds and validates a custom DrillScenario from a structured form.
 * Always marks createdBy: 'human', status: 'draft', and sampleSource: true so custom drills
 * remain isolated from real Jira incident matching and Live Mode.
 */
export function buildCustomScenario(
  input: CustomScenarioForm,
  opts: { drillId: string; sourceIncidentId: string; createdAt: string },
): DraftResult {
  const cleanTitle = redactSecrets(input.title ?? '').text.trim();
  const cleanPrimary = normalizeServiceName(input.serviceName ?? '');
  const cleanAlert = redactSecrets(input.alertText ?? '').text.trim();
  const cleanWrong = redactSecrets(input.wrongMove ?? '').text.trim();
  const cleanFix = redactSecrets(input.verifiedFix ?? '').text.trim();
  const cleanCause = redactSecrets(input.cause ?? '').text.trim();
  const cleanSymptoms = redactSecrets(input.symptoms ?? '').text.trim();
  const cleanRunbook = input.runbookRef ? redactSecrets(input.runbookRef).text.trim() : undefined;

  const errors: string[] = [];
  if (!cleanTitle) errors.push('Add a scenario title.');
  if (!cleanPrimary) errors.push('Specify a primary service name.');
  if (!cleanWrong) errors.push('Describe the wrong move (what makes the outage worse).');
  if (!cleanFix) errors.push('Describe the verified fix that restores service.');
  const targetMttr = Number.isFinite(input.targetMttrMinutes)
    ? Math.round(input.targetMttrMinutes)
    : 10;
  if (targetMttr < 5 || targetMttr > 30) {
    errors.push('Target recovery time must be between 5 and 30 minutes.');
  }
  if (errors.length > 0) return { ok: false, errors };

  // Normalize service graph (max 6 unique services, guaranteed to include primary).
  const svcMap = new Map<string, DrillService>();
  const addSvc = (name: string) => {
    const norm = normalizeServiceName(name);
    if (!norm || svcMap.size >= 6) return;
    const key = norm.toLowerCase();
    if (!svcMap.has(key)) svcMap.set(key, { name: norm, dependsOn: [] });
  };
  addSvc(cleanPrimary);
  for (const s of input.services ?? []) addSvc(s.name);
  for (const s of input.services ?? []) {
    const norm = normalizeServiceName(s.name);
    const entry = svcMap.get(norm.toLowerCase());
    if (!entry) continue;
    for (const dep of s.dependsOn ?? []) {
      const depEntry = svcMap.get(normalizeServiceName(dep).toLowerCase());
      if (depEntry && depEntry.name !== entry.name && !entry.dependsOn.includes(depEntry.name)) {
        entry.dependsOn.push(depEntry.name);
      }
    }
  }
  const services = Array.from(svcMap.values());
  const serviceNames = new Set(services.map((s) => s.name));
  const canonicalPrimary = svcMap.get(cleanPrimary.toLowerCase())!.name;

  const built = buildDraftScenario(
    {
      incident: {
        id: opts.sourceIncidentId,
        service: canonicalPrimary,
        title: cleanTitle,
        symptoms: [
          cleanAlert ? `What happened: ${cleanAlert}` : '',
          cleanCause ? `Root cause: ${cleanCause}` : '',
          cleanSymptoms,
        ]
          .filter(Boolean)
          .join('\n'),
        trap: cleanWrong,
        verifiedFix: cleanFix,
        ...(cleanRunbook ? { runbookRef: cleanRunbook } : {}),
        resolvedBy: [],
        occurredAt: opts.createdAt,
        isDemo: true,
      },
      knownServices: services.map((s) => s.name),
    },
    { drillId: opts.drillId, createdAt: opts.createdAt },
  );
  if (!built.ok) return built;

  const trapAffected = (input.trapAffectedServices ?? [])
    .map((n) => svcMap.get(normalizeServiceName(n).toLowerCase())?.name)
    .filter((n): n is string => Boolean(n && serviceNames.has(n)));
  const finalTrapAffected = trapAffected.length > 0 ? trapAffected : [canonicalPrimary];

  const nodes = Object.fromEntries(
    Object.entries(built.scenario.nodes).map(([k, node]) => [
      k,
      {
        ...node,
        choices: node.choices.map((c) =>
          c.outcomeType === 'cascade_trap'
            ? { ...c, affectedServices: finalTrapAffected }
            : c,
        ),
      },
    ]),
  );

  const scenario: DrillScenario & { sampleSource?: boolean } = {
    ...built.scenario,
    title: clip(cleanTitle, 120),
    serviceName: canonicalPrimary,
    services,
    initialDegraded: [canonicalPrimary],
    alert: {
      ...built.scenario.alert,
      severity: input.severity === 'Sev-1' || input.severity === 'Sev-3' ? input.severity : 'Sev-2',
      text: clip(cleanAlert || built.scenario.alert.text, 200),
    },
    targetMttrMinutes: targetMttr,
    nodes,
    status: 'draft',
    createdBy: 'human',
    sampleSource: true,
  };

  const check = validateScenario(scenario);
  if (!check.ok) return { ok: false, errors: check.errors };
  return { ok: true, scenario };
}

/** Exports a drill as portable Drills-as-Code JSON, stripping site-specific lifecycle metadata. */
export function serializeDrillJson(drill: DrillScenario): string {
  const {
    sourcePageId: _page,
    retiredAt: _retired,
    superseded: _sup,
    ...portable
  } = drill;
  return JSON.stringify({ ...portable, status: 'draft' }, null, 2);
}

function hasForbiddenKeys(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false;
  if (Array.isArray(node)) return node.some(hasForbiddenKeys);
  for (const key of Object.keys(node as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) return true;
    if (hasForbiddenKeys((node as Record<string, unknown>)[key])) return true;
  }
  return false;
}

/**
 * Parses and validates an imported Drills-as-Code JSON payload.
 * Enforces <=64KB size, rejects prototype-pollution keys, redacts secrets, and forces
 * draft + human + sampleSource isolation.
 */
export function parseImportedDrill(
  raw: string,
  opts: { drillId?: string; sourceIncidentId?: string; createdAt?: string } = {},
): DraftResult {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, errors: ['Paste valid FireDrill JSON to import.'] };
  }
  if (raw.length > MAX_IMPORT_BYTES) {
    return { ok: false, errors: ['Imported JSON exceeds the 64 KB size limit.'] };
  }
  if (/"(?:__proto__|constructor|prototype)"\s*:/.test(raw)) {
    return { ok: false, errors: ['Imported JSON contains forbidden object keys.'] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, errors: ['Invalid JSON syntax. Check quotes, commas, and braces.'] };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || hasForbiddenKeys(parsed)) {
    return { ok: false, errors: ['Imported JSON must be a plain scenario object.'] };
  }

  const redacted = redactObjectStrings(parsed as Record<string, unknown>).value;
  const {
    sourcePageId: _page,
    retiredAt: _retired,
    superseded: _sup,
    ...safe
  } = redacted;

  const candidate = {
    ...safe,
    drillId: opts.drillId ?? 'DRILL-000',
    sourceIncidentId: opts.sourceIncidentId ?? 'CUSTOM-IMPORT',
    status: 'draft' as const,
    createdBy: 'human' as const,
    sampleSource: true,
    createdAt: opts.createdAt ?? new Date().toISOString(),
  };

  const check = validateScenario(candidate);
  if (!check.ok) return { ok: false, errors: check.errors };
  return { ok: true, scenario: candidate as unknown as DrillScenario };
}
