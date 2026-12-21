// Standalone browser preview adapter (used ONLY when opened outside a Forge iframe).
// Never hardcodes demo IDs: reads everything dynamically from src/demo/* and src/shared/*.
import { buildAnalyticsBundle } from '@shared/analytics';
import { buildDiagnosticsBundle, type TelemetryLike } from '@shared/diagnostics';
import { redactObjectStrings } from '@shared/sanitize';
import { versions } from '@shared/lifecycle';
import { buildDraftScenario } from '@shared/draft';
import { applyChoice, startState } from '@shared/engine';
import { explainMatches, sweepThresholds } from '@shared/matcher';
import { readiness } from '@shared/readiness';
import { scoreAttempt, skippedGuidance } from '@shared/score';
import { validateScenario } from '@shared/validate';
import type {
  Debrief,
  DrillAttempt,
  DrillScenario,
  IncidentMemory,
  PlayState,
  ServiceReadiness,
} from '@shared/types';
import attemptsRaw from '@demo/attempts.json';
import drill101Raw from '@demo/drills/DRILL-101.json';
import drill102Raw from '@demo/drills/DRILL-102.json';
import drill103Raw from '@demo/drills/DRILL-103.json';
import incidentsRaw from '@demo/incidents.json';
import respondersRaw from '@demo/responders.json';
import type {
  ContextInfo,
  DraftOutcome,
  FeedbackReason,
  FeedbackSummary,
  FeedbackTargetKind,
  FireDrillSettings,
  IncidentIssueOption,
  IssueMatchResponse,
  LoadDemoCounts,
} from './types';

const DEMO_DRILLS: DrillScenario[] = [
  drill101Raw as DrillScenario,
  drill102Raw as DrillScenario,
  drill103Raw as DrillScenario,
];
const DEMO_INCIDENTS: IncidentMemory[] = incidentsRaw as IncidentMemory[];

interface DemoResponderRow {
  accountId: string;
  displayName: string;
  services: string[];
}
const DEMO_RESPONDERS: DemoResponderRow[] = respondersRaw as DemoResponderRow[];

interface DemoAttemptSeed {
  attemptId: string;
  drillId: string;
  accountId: string;
  path: string[];
  simulatedMttrMinutes: number;
  score: number;
  band: DrillAttempt['band'];
  mistakesMade: string[];
  daysAgo: number;
}
const DEMO_ATTEMPT_SEEDS: DemoAttemptSeed[] = attemptsRaw as DemoAttemptSeed[];

const store = {
  drills: [] as DrillScenario[],
  incidents: [] as IncidentMemory[],
  attempts: [] as DrillAttempt[],
  telemetry: [] as TelemetryLike[],
  feedback: new Map<string, { targetKind: FeedbackTargetKind; targetId: string; vote: 1 | -1; reason: FeedbackReason; confidence: number | null }>(),
  settings: {
    demoMode: false,
    matchThreshold: 60,
    automaticComments: false,
    commentProjectKeys: [],
    incidentIssueType: 'Incident',
    incidentLabel: 'incident',
    canManage: true,
    onboarded: false,
    issueTypeExists: true,
    availableIssueTypes: ['Incident', 'Bug', 'Task', 'Story'],
    appId: 'local-preview',
  } as FireDrillSettings,
};

function materializeSeedAttempts(): DrillAttempt[] {
  const now = Date.now();
  return DEMO_ATTEMPT_SEEDS.map((a) => ({
    attemptId: a.attemptId,
    drillId: a.drillId,
    accountId: a.accountId,
    path: [...a.path],
    simulatedMttrMinutes: a.simulatedMttrMinutes,
    score: a.score,
    band: a.band,
    mistakesMade: [...a.mistakesMade],
    completedAt: new Date(now - a.daysAgo * 24 * 60 * 60 * 1000).toISOString(),
  }));
}

function respondersFor(service: string) {
  if (!store.settings.demoMode) return [];
  return DEMO_RESPONDERS
    .filter((r) => r.services.some((s) => s.toLowerCase() === service.toLowerCase()))
    .map(({ accountId, displayName }) => ({ accountId, displayName, isDemo: true }));
}

function summarizeLocalFeedback(kind?: FeedbackTargetKind): FeedbackSummary[] {
  const grouped = new Map<string, FeedbackSummary & { confSum: number; confCount: number }>();
  for (const row of store.feedback.values()) {
    if (kind && row.targetKind !== kind) continue;
    const k = `${row.targetKind}:${row.targetId}`;
    const g = grouped.get(k) ?? {
      targetKind: row.targetKind,
      targetId: row.targetId,
      upvotes: 0,
      downvotes: 0,
      outdatedCount: 0,
      wrongMatchCount: 0,
      avgConfidence: null,
      needsReview: false,
      confSum: 0,
      confCount: 0,
    };
    if (row.vote > 0) g.upvotes += 1;
    else g.downvotes += 1;
    if (row.reason === 'outdated') g.outdatedCount += 1;
    if (row.reason === 'wrong_match') g.wrongMatchCount += 1;
    if (row.confidence !== null) {
      g.confSum += row.confidence;
      g.confCount += 1;
    }
    grouped.set(k, g);
  }
  return Array.from(grouped.values()).map(({ confSum, confCount, ...s }) => ({
    ...s,
    avgConfidence: confCount > 0 ? Math.round((confSum / confCount) * 10) / 10 : null,
    needsReview: s.outdatedCount >= 2,
  }));
}

export async function localInvoke<T>(
  resolver: string,
  payload?: Record<string, unknown>,
): Promise<T> {
  if (!store.settings.canManage && ['saveSettings', 'loadDemoDrills', 'clearDemo', 'publishDrill', 'retireDrill', 'draftDrillFromIncident', 'saveCustomDrill', 'getDiagnostics'].includes(resolver)) {
    throw new Error('A Jira administrator is required for this action.');
  }
  const history = versions(store.drills);
  const current = history.filter(d => d.status !== 'retired');
  switch (resolver) {
    case 'resolveSource': return null as T;
    case 'retireDrill': {
      const target = current.find(d => d.drillId === payload?.drillId);
      if (!target || target.status !== 'published' || target.createdBy === 'demo') return { ok: false } as T;
      store.drills = store.drills.map(d => d.drillId === target.drillId
        ? { ...d, status: 'retired', retiredAt: new Date().toISOString() } : d);
      return { ok: true } as T;
    }
    case 'getContextInfo': {
      const params = new URLSearchParams(window.location.search);
      const moduleKey = params.get('module') ?? 'firedrill-war-room';
      const issueKey = params.get('issueKey') ?? undefined;
      const info: ContextInfo = {
        moduleKey,
        issueKey,
        projectKey: 'DEMO',
        appId: store.settings.appId,
        isJudgeEdition: true,
        demoMode: store.settings.demoMode,
      };
      return info as T;
    }

    case 'getProjectBootstrap': {
      return {
        settings: { ...store.settings },
        drills: [...current],
      } as T;
    }

    case 'getIssuePanelData': {
      const issue = store.incidents.find((i) => (i.jiraIssueKey ?? i.id) === payload?.issueKey);
      const previewSymptom = new URLSearchParams(window.location.search).get('symptom');
      const explanations = previewSymptom
        ? explainMatches(previewSymptom, store.incidents.filter((i) => i !== issue), { limit: 3 })
        : issue
          ? explainMatches(
              `${issue.title} ${issue.symptoms}`,
              store.incidents.filter((i) => i !== issue),
              { service: issue.service, limit: 3 },
            )
          : [];
      const matches = explanations.map((e) => e.result);
      const match: IssueMatchResponse = {
        matches,
        ...(explanations.length > 0 ? { explanations } : {}),
        isIncident: Boolean(issue || previewSymptom),
        isResolved: Boolean(issue),
      };
      const linkedPages: Record<string, string> = {};
      for (const m of matches) {
        if (!m.drillId) continue;
        const found = current.find((d) => d.drillId === m.drillId && d.status === 'published');
        if (found?.sourcePageId) linkedPages[found.drillId] = found.sourcePageId;
      }
      return {
        settings: { ...store.settings },
        match,
        linkedPages,
      } as T;
    }

    case 'listDrills': {
      const status = payload?.status as DrillScenario['status'] | undefined;
      if (status === 'retired' && !store.settings.canManage) throw new Error('Administrator access required.');
      const list = status ? history.filter(d => d.status === status) : current;
      return [...list] as T;
    }

    case 'getDrill': {
      const drillId = String(payload?.drillId ?? '');
      const found = current.find((d) => d.drillId === drillId);
      if (!found) throw new Error(`Drill '${drillId}' not found.`);
      return found as T;
    }

    case 'startAttempt': {
      const drillId = String(payload?.drillId ?? '');
      const drill = current.find((d) => d.drillId === drillId);
      if (!drill) throw new Error(`Drill '${drillId}' not found.`);
      return startState(drill) as T;
    }

    case 'choose': {
      const drillId = String(payload?.drillId ?? '');
      const state = payload?.state as PlayState;
      const choiceId = String(payload?.choiceId ?? '');
      const drill = current.find((d) => d.drillId === drillId);
      if (!drill) throw new Error(`Drill '${drillId}' not found.`);
      return applyChoice(drill, state, choiceId) as T;
    }

    case 'finishAttempt': {
      const drillId = String(payload?.drillId ?? '');
      const rawState = payload?.state as PlayState;
      const drill = current.find((d) => d.drillId === drillId);
      if (!drill) throw new Error(`Drill '${drillId}' not found.`);

      // Server-authoritative replay from path
      let replayed = startState(drill);
      for (const id of rawState.path) {
        replayed = applyChoice(drill, replayed, id);
      }
      const scored = scoreAttempt(drill, replayed);
      const mistakesMade = replayed.trapsHit.map((tid) => {
        const entry = replayed.log.find((l) => l.choiceId === tid);
        return entry?.label ?? tid;
      });
      const rawKey = typeof payload?.attemptKey === 'string' ? payload.attemptKey : undefined;
      const attemptId = rawKey ? `att-${drill.drillId}-${rawKey}`.slice(0, 40) : `att-${Date.now()}`;
      const attempt: DrillAttempt = {
        attemptId,
        drillId: drill.drillId,
        accountId: 'local-user',
        path: replayed.path,
        simulatedMttrMinutes: replayed.clockMinutes,
        score: scored.score,
        band: scored.band,
        mistakesMade,
        completedAt: new Date().toISOString(),
      };
      // Same rule as the resolver: a draft preview is not stored as practice, and retries are idempotent.
      if (drill.status === 'published' && payload?.preview !== true &&
          !store.attempts.some((a) => a.attemptId === attemptId)) {
        store.attempts.push(attempt);
      }

      const skippedKnowledge = skippedGuidance(drill, replayed);

      const whoToAsk = respondersFor(drill.serviceName).map((r) => r.displayName);

      const debrief: Debrief = {
        attempt,
        deductions: scored.deductions,
        skippedKnowledge,
        whoToAsk,
        verifiedFixSummary: drill.verifiedFixSummary,
      };
      return debrief as T;
    }

    case 'publishDrill': {
      const drillId = String(payload?.drillId ?? '');
      const target = current.find((d) => d.drillId === drillId);
      if (!target || target.status !== 'draft') return { ok: false } as T;
      const check = validateScenario(target);
      if (!check.ok) return { ok: false, errors: check.errors } as T;
      store.drills = store.drills.map((d) =>
        d.drillId === drillId ? { ...d, status: 'published' } : d,
      );
      return { ok: true } as T;
    }

    case 'getReadiness': {
      if (readinessFault) {
        readinessFault = false;
        throw new Error('Simulated responder lookup failure.');
      }
      const requestedService = payload?.service as string | undefined;
      const published = current.filter((d) => d.status === 'published');
      const names = new Map<string, string>();
      for (const service of [...published.map((d) => d.serviceName), ...store.incidents.map((i) => i.service)]) {
        const key = service.toLowerCase();
        if (!names.has(key)) names.set(key, service);
      }
      const services = requestedService
        ? [requestedService]
        : Array.from(names.values()).sort((a, b) => a.localeCompare(b));
      const now = new Date();
      const result: ServiceReadiness[] = services.map((svc) =>
        readiness(svc, respondersFor(svc), store.attempts, published, now),
      );
      return result as T;
    }

    case 'getDiagnostics': {
      const published = current.filter((d) => d.status === 'published');
      return buildDiagnosticsBundle(store.telemetry, published, new Date()) as T;
    }

    case 'submitFeedback': {
      const targetKind = payload?.targetKind as FeedbackTargetKind;
      const targetId = String(payload?.targetId ?? '').trim();
      const vote = payload?.vote === -1 ? -1 : 1;
      const reason = String(payload?.reason ?? 'helpful') as FeedbackReason;
      const confidence = typeof payload?.confidence === 'number' ? payload.confidence : null;
      const key = `local:${targetKind}:${targetId}`;
      store.feedback.set(key, { targetKind, targetId, vote, reason, confidence });
      const summaries = summarizeLocalFeedback(targetKind);
      return { ok: true, summary: summaries.find((s) => s.targetId === targetId) ?? null } as T;
    }

    case 'getFeedbackSummary': {
      const kind = payload?.targetKind as FeedbackTargetKind | undefined;
      return summarizeLocalFeedback(kind) as T;
    }

    case 'getAnalytics': {
      const published = current.filter((d) => d.status === 'published');
      const names = new Map<string, string>();
      for (const service of [...published.map((d) => d.serviceName), ...store.incidents.map((i) => i.service)]) {
        const key = service.toLowerCase();
        if (!names.has(key)) names.set(key, service);
      }
      const services = Array.from(names.values()).sort((a, b) => a.localeCompare(b));
      const now = new Date();
      const rows = services.map((svc) => readiness(svc, respondersFor(svc), store.attempts, published, now));
      return buildAnalyticsBundle(rows, store.attempts, published, store.incidents, now) as T;
    }

    case 'getIssueMatch': {
      const issue = store.incidents.find((i) => (i.jiraIssueKey ?? i.id) === payload?.issueKey);
      const previewSymptom = new URLSearchParams(window.location.search).get('symptom');
      const explanations = previewSymptom
        ? explainMatches(previewSymptom, store.incidents.filter(i => i !== issue), { limit: 3 })
        : issue
        ? explainMatches(
            `${issue.title} ${issue.symptoms}`,
            store.incidents.filter((i) => i !== issue),
            { service: issue.service, limit: 3 },
          )
        : [];
      const res: IssueMatchResponse = {
        matches: explanations.map((e) => e.result),
        ...(explanations.length > 0 ? { explanations } : {}),
        isIncident: Boolean(issue || previewSymptom),
        isResolved: Boolean(issue),
      };
      return res as T;
    }

    case 'simulateMatch': {
      const symptom = String(payload?.symptom ?? '').trim();
      if (!symptom || symptom.length > 4000) {
        throw new Error('Enter an error or symptom between 1 and 4,000 characters.');
      }
      const service = typeof payload?.service === 'string' && payload.service.trim()
        ? payload.service.trim()
        : undefined;
      const limit =
        typeof payload?.limit === 'number' && Number.isFinite(payload.limit)
          ? Math.max(1, Math.min(5, Math.floor(payload.limit)))
          : 5;
      const includeSamples = payload?.includeSamples === true && store.settings.demoMode;
      const memory = includeSamples ? store.incidents : store.incidents.filter((i) => !i.isDemo);
      const allMatches = explainMatches(symptom, memory, {
        ...(service ? { service } : {}),
        limit: Math.max(limit, memory.length),
      });
      const matches = allMatches.slice(0, limit);
      const corpusDistribution = sweepThresholds(allMatches.map((m) => m.result.score), 40, 90, 5);
      return {
        matches,
        memoryCount: memory.length,
        isSampleOnly: memory.length > 0 && memory.every((i) => i.isDemo),
        corpusDistribution,
        evaluatedAt: new Date().toISOString(),
      } as T;
    }

    case 'loadDemoDrills': {
      const byId = new Map(store.drills.map((d) => [d.drillId, d]));
      for (const d of DEMO_DRILLS) byId.set(d.drillId, JSON.parse(JSON.stringify(d)));
      store.drills = Array.from(byId.values());

      const incById = new Map(store.incidents.map((i) => [i.id, i]));
      for (const inc of DEMO_INCIDENTS) incById.set(inc.id, JSON.parse(JSON.stringify(inc)));
      store.incidents = Array.from(incById.values());

      const existingAttemptIds = new Set(store.attempts.map((a) => a.attemptId));
      for (const att of materializeSeedAttempts()) {
        if (!existingAttemptIds.has(att.attemptId)) {
          store.attempts.push(att);
        }
      }
      store.settings.demoMode = true;
      store.settings.onboarded = true;
      const counts: LoadDemoCounts = {
        drills: DEMO_DRILLS.length,
        incidents: DEMO_INCIDENTS.length,
      };
      return counts as T;
    }

    case 'clearDemo': {
      store.drills = store.drills.filter((d) => d.createdBy !== 'demo');
      store.incidents = store.incidents.filter((i) => !i.isDemo);
      store.attempts = store.attempts.filter((a) => !a.attemptId.startsWith('demo-'));
      store.settings.demoMode = false;
      return { ok: true } as T;
    }

    case 'getSettings': {
      return { ...store.settings } as T;
    }

    case 'saveSettings': {
      const changes = payload as Partial<FireDrillSettings>;
      store.settings = { ...store.settings, ...changes, demoMode: store.settings.demoMode, canManage: true };
      store.telemetry.unshift({
        eventId: `ev-${Date.now()}`,
        kind: 'audit',
        action: 'saveSettings',
        outcome: 'ok',
        actorHash: 'localpreview',
        createdAt: new Date().toISOString(),
      });
      return { ok: true } as T;
    }

    case 'draftDrillFromIncident': {
      const key = String(payload?.issueKey ?? '');
      const incident = store.incidents.find((i) => (i.jiraIssueKey ?? i.id) === key);
      if (!incident) {
        return { ok: false, errors: [`Source incident '${key}' is not in this preview.`] } as T;
      }
      const highest = store.drills
        .map((d) => Number(/DRILL-(\d+)/.exec(d.drillId)?.[1] ?? 0))
        .reduce((a, b) => Math.max(a, b), 100);
      const drillId = `DRILL-${highest + 1}`;
      const published = store.drills.filter(d => d.status === 'published' && d.sourceIncidentId === key);
      const services = Array.from(new Set([incident.service, ...published.flatMap((d) => d.services.map((s) => s.name))]));
      const built = buildDraftScenario(
        { incident, postmortem: incident.postmortem, knownServices: services },
        { drillId, createdAt: new Date().toISOString() },
      );
      if (!built.ok) return built as T;
      const check = validateScenario(built.scenario);
      if (!check.ok) return { ok: false, errors: check.errors } as T;
      store.drills.push(Object.assign(built.scenario, { sampleSource: incident.isDemo }));
      const out: DraftOutcome = {
        ok: true, drillId, title: built.scenario.title, serviceName: built.scenario.serviceName,
      };
      return out as T;
    }

    case 'saveCustomDrill': {
      const raw = payload?.scenario as Record<string, unknown> | undefined;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return { ok: false, errors: ['Provide a scenario to save.'] } as T;
      }
      const clean = redactObjectStrings(raw).value;
      const highest = store.drills
        .map((d) => Number(/DRILL-(\d+)/.exec(d.drillId)?.[1] ?? 0))
        .reduce((a, b) => Math.max(a, b), 103);
      const drillId = `DRILL-${highest + 1}`;
      const replaceSource = typeof payload?.replaceSourceId === 'string' ? payload.replaceSourceId.trim().toUpperCase() : '';
      const sourceIncidentId = /^CUSTOM-[A-Z0-9_-]{3,20}$/.test(replaceSource)
        ? replaceSource
        : `CUSTOM-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const {
        sourcePageId: _p,
        retiredAt: _r,
        superseded: _s,
        ...rest
      } = clean;
      const candidate = {
        ...rest,
        drillId,
        sourceIncidentId,
        status: 'draft' as const,
        createdBy: 'human' as const,
        sampleSource: true,
        createdAt: new Date().toISOString(),
      };
      const check = validateScenario(candidate);
      if (!check.ok) return { ok: false, errors: check.errors } as T;
      const scenario = candidate as unknown as DrillScenario;
      store.drills.push(scenario);
      const out: DraftOutcome = {
        ok: true,
        drillId: scenario.drillId,
        title: scenario.title,
        serviceName: scenario.serviceName,
      };
      return out as T;
    }

    case 'listIncidentIssues': {
      const list: IncidentIssueOption[] = store.incidents.map((i) => ({
        key: i.jiraIssueKey ?? i.id,
        summary: i.isDemo ? `Sample incident · ${i.title}` : i.title,
        resolved: true,
      }));
      return list as T;
    }

    default:
      throw new Error(`Unknown resolver '${resolver}'.`);
  }
}

// Deterministic browser fixtures, compiled out of the deployable UI.
const preview = new URLSearchParams(window.location.search);
let readinessFault = preview.get('readinessFault') === 'once';
if (preview.get('demo') === '1') void localInvoke('loadDemoDrills');
if (preview.get('role') === 'member') {
  store.settings = { ...store.settings, canManage: false };
}
