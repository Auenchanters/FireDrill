import { filterVisibleDrills, readablePages, sampleSource, requireAdmin, visibleDrill as getDrill, visibleDrills as listDrills } from '../services/access';
import { getAppContext } from '@forge/api';
import Resolver from '@forge/resolver';
import { buildAnalyticsBundle } from '../shared/analytics';
import { buildDiagnosticsBundle } from '../shared/diagnostics';
import { applyChoice, startState } from '../shared/engine';
import { capSymptomText, explainMatches, sweepThresholds } from '../shared/matcher';
import { loadReadiness } from '../services/readiness';
import { scoreAttempt, skippedGuidance } from '../shared/score';
import { validateScenario } from '../shared/validate';
import type {
  Debrief,
  DrillAttempt,
  DrillScenario,
  PlayState,
  ServiceReadiness,
} from '../shared/types';
import {
  getAllSettings,
  listAttempts,
  listDrills as listRawDrills,
  listFeedbackSummaries,
  listTelemetryEvents,
  changeDrillStatus,
  setSetting,
  setSettingsBatch,
  upsertFeedback,
  type FeedbackReason,
  type FeedbackTargetKind,
} from '../services/db';
import { hashActor, logEvent } from '../services/logger';
import { recordAttempt } from '../services/attempts';
import { clearDemo, loadDemo } from '../services/demo';
import { draftDrillFromIncident, saveCustomScenario } from '../services/drafting';
import { findConfluencePage } from '../services/confluence';
import { isJudgeEdition } from '../services/editionFlags';
import {
  getRespondersForService,
  listMergedIncidents,
} from '../services/incidents';
import {
  adfToText,
  getJiraIssue,
  getSiteIssueTypes,
  isIncident,
  isJiraAdmin,
  validIssueKey,
  listRecentIncidentIssues,
} from '../services/jira';

// Every UI resolver needs a signed-in Atlassian user. Forge sets context.accountId
// from the verified invocation principal. Wrapping define() fails closed for every
// resolver, including ones added later, before any database, Jira or Confluence call.
const forgeResolver = new Resolver();
const resolver = {
  define(name: string, handler: (args: any) => unknown): void {
    forgeResolver.define(name, async (args: any) => {
      const accountId = args?.context?.accountId;
      if (typeof accountId !== 'string' || !accountId.trim()) {
        throw new Error('Sign in to use FireDrill.');
      }
      return handler(args);
    });
  },
  getDefinitions: () => forgeResolver.getDefinitions(),
};

const ATTEMPT_KEY_RE = /^[A-Za-z0-9_-]{8,64}$/;
const PROJECT_KEY_RE = /^[A-Z][A-Z0-9_]*$/i;

async function requireAdminAudited(action: string, accountId?: string, targetRef?: string): Promise<void> {
  try {
    await requireAdmin();
  } catch (err) {
    await logEvent({
      kind: 'audit',
      action,
      outcome: 'denied',
      accountId,
      targetRef,
      reasonCode: 'not_admin',
    });
    throw err;
  }
}

async function deriveAttemptId(
  accountId: string,
  drillId: string,
  attemptKey?: unknown,
): Promise<string> {
  if (attemptKey === undefined) return crypto.randomUUID();
  if (typeof attemptKey !== 'string' || !ATTEMPT_KEY_RE.test(attemptKey)) {
    throw new Error('Invalid attempt key.');
  }
  const bytes = new TextEncoder().encode(`${accountId}:${drillId}:${attemptKey}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 36);
}


function replay(drill: DrillScenario, state: PlayState, next?: string): PlayState {
  if (!Array.isArray(state?.path) || state.path.length + (next === undefined ? 0 : 1) > 100 ||
      state.path.some(id => typeof id !== 'string' || !id || id.length > 100)) {
    throw new Error('Invalid attempt. Restart the drill and use at most 100 steps.');
  }
  let result = startState(drill);
  for (const id of state.path) result = applyChoice(drill, result, id);
  return next === undefined ? result : applyChoice(drill, result, next);
}

function extractAppId(): string | undefined {
  try {
    const ctx = getAppContext();
    return ctx?.appAri ? String(ctx.appAri) : undefined;
  } catch {
    return undefined;
  }
}

resolver.define('getContextInfo', async ({ context }) => {
  const settings = await getAllSettings();
  const ext = (context.extension ?? {}) as {
    issue?: { key?: string };
    project?: { key?: string };
  };
  return {
    moduleKey: context.moduleKey,
    issueKey: ext.issue?.key,
    projectKey: ext.project?.key,
    appId: extractAppId(),
    isJudgeEdition: isJudgeEdition(),
    demoMode: settings.demoMode,
  };
});

// Single-hop Project Page bootstrap: loads settings + visible drills in one FaaS invocation
// with parallel SQL/Jira reads and zero redundant round-trips.
resolver.define('getProjectBootstrap', async () => {
  const [settings, issueTypes, canManage, rawDrills] = await Promise.all([
    getAllSettings(),
    getSiteIssueTypes('asUser'),
    isJiraAdmin(),
    listRawDrills(),
  ]);
  const drills = await filterVisibleDrills(rawDrills, settings.demoMode);
  const targetLower = settings.incidentIssueType.trim().toLowerCase();
  const issueTypeExists = issueTypes.some(
    (t) => t.trim().toLowerCase() === targetLower,
  );
  return {
    settings: {
      ...settings,
      canManage,
      issueTypeExists,
      availableIssueTypes: issueTypes,
      appId: extractAppId(),
    },
    drills,
  };
});

// Single-hop Issue Panel bootstrap: loads settings, match explanations, and linked postmortem
// page IDs in one FaaS invocation (replacing 4 separate round-trips on issue open).
resolver.define('getIssuePanelData', async ({ payload }) => {
  const { issueKey } = (payload ?? {}) as { issueKey?: string };
  const [settings, issueTypes, canManage, issue] = await Promise.all([
    getAllSettings(),
    getSiteIssueTypes('asUser'),
    isJiraAdmin(),
    validIssueKey(issueKey) ? getJiraIssue(issueKey, 'asUser') : Promise.resolve(null),
  ]);
  const targetLower = settings.incidentIssueType.trim().toLowerCase();
  const issueTypeExists = issueTypes.some(
    (t) => t.trim().toLowerCase() === targetLower,
  );
  const uiSettings = {
    ...settings,
    canManage,
    issueTypeExists,
    availableIssueTypes: issueTypes,
    appId: extractAppId(),
  };

  if (!issue || !validIssueKey(issueKey) || !isIncident(issue, settings)) {
    return {
      settings: uiSettings,
      match: { matches: [], isIncident: false, isResolved: false },
      linkedPages: {} as Record<string, string>,
    };
  }

  const summary = issue.fields?.summary ?? '';
  const desc = adfToText(issue.fields?.description);
  const symptom = capSymptomText(`${summary}\n${desc}`.trim());
  const firstComponent = issue.fields?.components?.[0]?.name?.trim();
  const memory = (await listMergedIncidents('asUser')).filter(
    (inc) => !inc.isDemo && inc.id.toUpperCase() !== issueKey.toUpperCase() && inc.jiraIssueKey?.toUpperCase() !== issueKey.toUpperCase(),
  );
  const explanations = explainMatches(symptom, memory, {
    ...(firstComponent ? { service: firstComponent } : {}),
    limit: 3,
  });
  const matches = explanations.map((e) => e.result);

  const linkedPages: Record<string, string> = {};
  const matchedDrillIds = new Set(matches.flatMap((m) => (m.drillId ? [m.drillId] : [])));
  if (matchedDrillIds.size > 0 && isJudgeEdition()) {
    // Reuse the invocation-cached drills and Confluence page-ACL cache (zero extra Jira search).
    const candidates = (await listRawDrills({ status: 'published' })).filter(
      (d) => matchedDrillIds.has(d.drillId) && Boolean(d.sourcePageId),
    );
    if (candidates.length > 0) {
      const readable = await readablePages(candidates, true);
      for (const d of readable) {
        if (d.sourcePageId) linkedPages[d.drillId] = d.sourcePageId;
      }
    }
  }

  return {
    settings: uiSettings,
    match: {
      matches,
      ...(explanations.length > 0 ? { explanations } : {}),
      isIncident: true,
      isResolved: issue.fields?.status?.statusCategory?.key === 'done',
    },
    linkedPages,
  };
});

// Policy (SECURITY.md): non-admins may list and preview source-checked published and draft
// drills; retired drills are strictly admin-only.
resolver.define('listDrills', async ({ payload }) => {
  const p = (payload ?? {}) as { status?: DrillScenario['status']; service?: string };
  if (p.status === 'retired') await requireAdmin();
  if (p.status !== undefined && !['draft', 'published', 'retired'].includes(p.status)) throw new Error('Invalid drill status.');
  if (p.service !== undefined && (typeof p.service !== 'string' || p.service.length > 255)) throw new Error('Invalid service.');
  return listDrills({ status: p.status, service: p.service });
});

resolver.define('getDrill', async ({ payload }) => {
  const { drillId } = (payload ?? {}) as { drillId?: unknown };
  if (typeof drillId !== 'string' || drillId.length > 64) {
    throw new Error('Invalid drill ID.');
  }
  const drill = await getDrill(drillId);
  if (!drill) {
    throw new Error(`Drill '${drillId}' not found.`);
  }
  return drill;
});

// Return identifiers, never caller-supplied URLs. Recheck visibility at click time.
resolver.define('resolveSource', async ({ payload }) => {
  const p = (payload ?? {}) as { kind?: string; issueKey?: string; drillId?: string };
  if (p.kind === 'issue' && validIssueKey(p.issueKey)) {
    const [issue, settings] = await Promise.all([
      getJiraIssue(p.issueKey, 'asUser', 'issuetype,labels'),
      getAllSettings(),
    ]);
    if (!issue || issue.key.toUpperCase() !== p.issueKey.toUpperCase() ||
        !isIncident(issue, settings)) return null;
    return { kind: 'issue', id: issue.key };
  }
  if (!isJudgeEdition() || (p.kind !== 'runbook' && p.kind !== 'postmortem')) return null;
  const drill = await getDrill(p.drillId);
  if (!drill || sampleSource(drill)) return null;
  // visibleDrill already verified the originating page using the caller's permissions.
  if (p.kind === 'postmortem') return drill.sourcePageId ? { kind: 'page', id: drill.sourcePageId } : null;
  const ref = drill.runbookRef?.trim();
  if (!ref) return null;
  const page = await findConfluencePage(ref);
  if (!page || !/^\d+$/.test(page.id) || (page.id !== ref && page.title.trim() !== ref)) return null;
  return { kind: 'page', id: page.id };
});

resolver.define('startAttempt', async ({ payload }) => {
  const { drillId } = (payload ?? {}) as { drillId: string };
  const drill = await getDrill(drillId);
  if (!drill) {
    throw new Error(`Drill '${drillId}' not found.`);
  }
  return startState(drill);
});

resolver.define('choose', async ({ payload }) => {
  const { drillId, state, choiceId } = (payload ?? {}) as {
    drillId: string;
    state: PlayState;
    choiceId: string;
  };
  const drill = await getDrill(drillId);
  if (!drill) {
    throw new Error(`Drill '${drillId}' not found.`);
  }
  if (typeof choiceId !== 'string' || !choiceId || choiceId.length > 100) throw new Error('Invalid choice.');
  return replay(drill, state, choiceId);
});

resolver.define('finishAttempt', async ({ payload, context }): Promise<Debrief> => {
  const { drillId, state, preview, attemptKey } = (payload ?? {}) as {
    preview?: boolean;
    drillId: string;
    state: PlayState;
    attemptKey?: string;
  };
  if (typeof drillId !== 'string' || drillId.length > 64) {
    throw new Error('Invalid drill ID.');
  }
  const drill: DrillScenario | null = await getDrill(drillId);
  if (!drill) {
    throw new Error(`Drill '${drillId}' not found.`);
  }

  // Server-authoritative replay from path so client cannot tamper with clock or score
  const replayed = replay(drill, state);
  if (!context.accountId) throw new Error('Sign in to record this attempt.');
  if (!replayed.resolved) {
    throw new Error('Drill attempt is not yet resolved.');
  }

  const scored = scoreAttempt(drill, replayed);
  const mistakesMade = replayed.trapsHit.map((trapId) => {
    const entry = replayed.log.find((l) => l.choiceId === trapId);
    return entry?.label ?? trapId;
  });

  const attemptId = await deriveAttemptId(context.accountId, drill.drillId, attemptKey);
  const attempt: DrillAttempt = {
    attemptId,
    drillId: drill.drillId,
    accountId: context.accountId,
    path: replayed.path,
    simulatedMttrMinutes: replayed.clockMinutes,
    score: scored.score,
    band: scored.band,
    mistakesMade,
    completedAt: new Date().toISOString(),
  };
  // A draft preview is a review, not practice: once the draft is published under the same ID,
  // a stored preview would count its reviewer as drilled on Readiness. Store published plays only.
  // A draft may have been published in a different tab during the preview.
  // This flag can only suppress a write, never authorize one.
  // The write (rate check, insert, retention prune) and the contacts lookup are independent:
  // run them together so the debrief waits for the slower one, not for both in turn.
  const store = drill.status === 'published' && preview !== true
    ? recordAttempt(attempt)
    : Promise.resolve(null);
  const lookup = getRespondersForService(drill.serviceName, {
    allowGraph: true,
    cloudId: context.cloudId,
  }).catch(() => {
    // Retrying a saved attempt solely to look up contacts would record it twice.
    console.warn('FireDrill: incident contacts unavailable for the drill results.');
    return null;
  });
  const [, responders] = await Promise.all([store, lookup]);

  const skippedKnowledge = skippedGuidance(drill, replayed);

  const whoToAsk = (responders ?? [])
    .filter(r => r.isDemo === sampleSource(drill))
    .map((r) => r.displayName)
    .sort((a, b) => a.localeCompare(b));

  return {
    attempt,
    ...(responders === null ? { contactsUnavailable: true } : {}),
    deductions: scored.deductions,
    skippedKnowledge,
    whoToAsk,
    verifiedFixSummary: drill.verifiedFixSummary,
  };
});

// Bring your own incident: builds a draft from the incident's own text, with no AI. A person publishes it.
resolver.define('draftDrillFromIncident', async ({ payload, context }) => {
  const { issueKey } = (payload ?? {}) as { issueKey?: string };
  await requireAdminAudited('draftDrillFromIncident', context.accountId, typeof issueKey === 'string' ? issueKey : undefined);
  if (!validIssueKey(issueKey)) return { ok: false, errors: ['Select a valid incident key.'] };
  const result = await draftDrillFromIncident(issueKey.toUpperCase());
  await logEvent({
    kind: 'audit',
    action: 'draftDrillFromIncident',
    outcome: result.ok ? 'ok' : 'skipped',
    accountId: context.accountId,
    targetRef: result.ok ? result.drillId : issueKey.toUpperCase(),
  });
  return result;
});

resolver.define('saveCustomDrill', async ({ payload, context }) => {
  await requireAdminAudited('saveCustomDrill', context.accountId);
  const { scenario, replaceSourceId } = (payload ?? {}) as {
    scenario?: unknown;
    replaceSourceId?: unknown;
  };
  if (!scenario || typeof scenario !== 'object' || Array.isArray(scenario)) {
    return { ok: false, errors: ['Provide a scenario to save.'] };
  }
  const result = await saveCustomScenario(
    scenario as Record<string, unknown>,
    typeof replaceSourceId === 'string' ? replaceSourceId : undefined,
  );
  await logEvent({
    kind: 'audit',
    action: 'saveCustomDrill',
    outcome: result.ok ? 'ok' : 'skipped',
    accountId: context.accountId,
    targetRef: result.ok ? result.drillId : undefined,
  });
  return result;
});

resolver.define('publishDrill', async ({ payload, context }): Promise<{ ok: boolean; errors?: string[] }> => {
  const { drillId } = (payload ?? {}) as { drillId?: string };
  await requireAdminAudited('publishDrill', context.accountId, drillId);
  const drill = drillId ? await getDrill(drillId) : null;
  if (!drill) return { ok: false };
  if (drill.status !== 'draft') return { ok: false, errors: ['Only a current draft can be published.'] };
  if (!sampleSource(drill)) {
    const [issue, settings] = await Promise.all([
      getJiraIssue(drill.sourceIncidentId, 'asUser'), getAllSettings(),
    ]);
    if (!issue || !isIncident(issue, settings) || issue.fields?.status?.statusCategory?.key !== 'done') {
      return { ok: false, errors: ['The source must still be a resolved incident. Check it in Jira before publishing.'] };
    }
  }
  // The Library disables Publish for an invalid draft, but any caller can reach this resolver.
  // A published drill feeds Live Mode comments and MCP answers, so check it here too.
  const validation = validateScenario(drill);
  if (!validation.ok) return { ok: false, errors: validation.errors };
  const ok = await changeDrillStatus(drill, 'publish');
  await logEvent({
    kind: 'audit',
    action: 'publishDrill',
    outcome: ok ? 'ok' : 'skipped',
    accountId: context.accountId,
    targetRef: drill.drillId,
  });
  return { ok };
});

resolver.define('retireDrill', async ({ payload, context }) => {
  const drillId = (payload as { drillId?: string } | undefined)?.drillId;
  await requireAdminAudited('retireDrill', context.accountId, drillId);
  const drill = await getDrill(drillId);
  if (!drill || drill.status !== 'published' || drill.createdBy === 'demo') return { ok: false };
  const ok = await changeDrillStatus(drill, 'retire');
  await logEvent({
    kind: 'audit',
    action: 'retireDrill',
    outcome: ok ? 'ok' : 'skipped',
    accountId: context.accountId,
    targetRef: drill.drillId,
  });
  return { ok };
});

resolver.define('getReadiness', async ({ payload, context }): Promise<ServiceReadiness[]> => {
  const { service } = (payload ?? {}) as { service?: string };
  if (service !== undefined && (typeof service !== 'string' || service.length > 255)) throw new Error('Invalid service.');
  return loadReadiness(service, context.cloudId);
});

resolver.define('getAnalytics', async ({ context }) => {
  const [readinessRows, drills, incidents] = await Promise.all([
    loadReadiness(undefined, context.cloudId),
    listDrills({ status: 'published' }),
    listMergedIncidents('asUser'),
  ]);
  const ids = drills.map((d) => d.drillId);
  const attempts = ids.length ? await listAttempts({ drillIds: ids, limit: 2000 }) : [];
  return buildAnalyticsBundle(readinessRows, attempts, drills, incidents, new Date());
});

resolver.define('getIssueMatch', async ({ payload }) => {
  const { issueKey } = (payload ?? {}) as { issueKey: string };
  const settings = await getAllSettings();
  if (!validIssueKey(issueKey)) return { matches: [], isIncident: false, isResolved: false };
  const issue = await getJiraIssue(issueKey, 'asUser');
  if (!issue || !isIncident(issue, settings)) {
    return { matches: [], isIncident: false, isResolved: false };
  }

  const summary = issue.fields?.summary ?? '';
  const desc = adfToText(issue.fields?.description);
  const symptom = capSymptomText(`${summary}\n${desc}`.trim());
  const firstComponent = issue.fields?.components?.[0]?.name?.trim();
  const memory = (await listMergedIncidents('asUser')).filter(
    (inc) => !inc.isDemo && inc.id.toUpperCase() !== issueKey.toUpperCase() && inc.jiraIssueKey?.toUpperCase() !== issueKey.toUpperCase(),
  );
  const explanations = explainMatches(symptom, memory, {
    ...(firstComponent ? { service: firstComponent } : {}),
    limit: 3,
  });
  const matches = explanations.map((e) => e.result);

  return {
    matches,
    ...(explanations.length > 0 ? { explanations } : {}),
    isIncident: true,
    isResolved: issue.fields?.status?.statusCategory?.key === 'done',
  };
});

resolver.define('simulateMatch', async ({ payload }) => {
  const p = (payload ?? {}) as {
    symptom?: unknown;
    service?: unknown;
    includeSamples?: unknown;
    limit?: unknown;
  };
  if (typeof p.symptom !== 'string' || !p.symptom.trim() || p.symptom.trim().length > 4000) {
    throw new Error('Enter an error or symptom between 1 and 4,000 characters.');
  }
  if (p.service !== undefined && (typeof p.service !== 'string' || p.service.length > 100)) {
    throw new Error('Service name must be at most 100 characters.');
  }
  const symptom = p.symptom.trim();
  const service = typeof p.service === 'string' && p.service.trim() ? p.service.trim() : undefined;
  const limit =
    typeof p.limit === 'number' && Number.isFinite(p.limit)
      ? Math.max(1, Math.min(5, Math.floor(p.limit)))
      : 5;

  const settings = await getAllSettings();
  const includeSamples = p.includeSamples === true && settings.demoMode;
  const visible = await listMergedIncidents('asUser');
  const memory = includeSamples ? visible : visible.filter((inc) => !inc.isDemo);
  const allMatches = explainMatches(symptom, memory, {
    ...(service ? { service } : {}),
    limit: Math.max(limit, memory.length),
  });
  const matches = allMatches.slice(0, limit);
  const corpusDistribution = sweepThresholds(
    allMatches.map((m) => m.result.score),
    40,
    90,
    5,
  );
  const isSampleOnly = memory.length > 0 && memory.every((inc) => inc.isDemo);
  return {
    matches,
    memoryCount: memory.length,
    isSampleOnly,
    corpusDistribution,
    evaluatedAt: new Date().toISOString(),
  };
});

resolver.define('loadDemoDrills', async ({ context }) => {
  await requireAdminAudited('loadDemoDrills', context.accountId);
  const res = await loadDemo();
  await logEvent({ kind: 'audit', action: 'loadDemoDrills', outcome: 'ok', accountId: context.accountId });
  return res;
});

resolver.define('clearDemo', async ({ context }) => {
  await requireAdminAudited('clearDemo', context.accountId);
  const res = await clearDemo();
  await logEvent({ kind: 'audit', action: 'clearDemo', outcome: 'ok', accountId: context.accountId });
  return res;
});

resolver.define('getDiagnostics', async ({ context }) => {
  await requireAdminAudited('getDiagnostics', context.accountId);
  const sinceIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const [events, drills] = await Promise.all([
    listTelemetryEvents({ sinceIso, limit: 500 }),
    listDrills({ status: 'published' }),
  ]);
  return buildDiagnosticsBundle(events, drills, new Date());
});

const VALID_FEEDBACK_KINDS = new Set<FeedbackTargetKind>(['drill', 'match']);
const VALID_FEEDBACK_REASONS = new Set<FeedbackReason>([
  'helpful', 'realistic', 'outdated', 'wrong_match', 'too_easy', 'too_hard',
]);

resolver.define('submitFeedback', async ({ payload, context }) => {
  if (!context.accountId) throw new Error('Sign in to submit feedback.');
  const p = (payload ?? {}) as {
    targetKind?: unknown;
    targetId?: unknown;
    vote?: unknown;
    reason?: unknown;
    confidence?: unknown;
  };
  if (typeof p.targetKind !== 'string' || !VALID_FEEDBACK_KINDS.has(p.targetKind as FeedbackTargetKind)) {
    throw new Error('Invalid feedback target kind.');
  }
  if (typeof p.targetId !== 'string' || !p.targetId.trim() || p.targetId.trim().length > 64) {
    throw new Error('Invalid feedback target ID.');
  }
  if (p.vote !== 1 && p.vote !== -1) {
    throw new Error('Vote must be 1 or -1.');
  }
  if (typeof p.reason !== 'string' || !VALID_FEEDBACK_REASONS.has(p.reason as FeedbackReason)) {
    throw new Error('Invalid feedback reason.');
  }
  let confidence: number | null = null;
  if (p.confidence !== undefined && p.confidence !== null) {
    if (typeof p.confidence !== 'number' || !Number.isInteger(p.confidence) || p.confidence < 1 || p.confidence > 5) {
      throw new Error('Confidence must be an integer between 1 and 5.');
    }
    confidence = p.confidence;
  }

  const targetKind = p.targetKind as FeedbackTargetKind;
  const targetId = p.targetId.trim();
  const actorHash = (await hashActor(context.accountId)) ?? 'anon';
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${actorHash}:${targetKind}:${targetId}`)),
  );
  const feedbackId = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 36);

  await Promise.all([
    upsertFeedback({
      feedbackId,
      targetKind,
      targetId,
      vote: p.vote,
      reason: p.reason as FeedbackReason,
      confidence,
      actorHash,
      createdAt: new Date().toISOString(),
    }),
    logEvent({
      kind: 'feedback',
      action: `${targetKind}:${p.reason}`,
      outcome: 'ok',
      accountId: context.accountId,
      targetRef: targetId,
    }),
  ]);

  const summaries = await listFeedbackSummaries(targetKind);
  const summary = summaries.find((s) => s.targetId === targetId) ?? null;
  return { ok: true, summary };
});

resolver.define('getFeedbackSummary', async ({ payload }) => {
  const kind = (payload as { targetKind?: unknown } | undefined)?.targetKind;
  if (kind !== undefined && (typeof kind !== 'string' || !VALID_FEEDBACK_KINDS.has(kind as FeedbackTargetKind))) {
    throw new Error('Invalid feedback target kind.');
  }
  const targetKind = kind as FeedbackTargetKind | undefined;
  const rows = await listFeedbackSummaries(targetKind);
  if (rows.length === 0) return rows;

  const needDrills = rows.some((r) => r.targetKind === 'drill');
  const needMatches = rows.some((r) => r.targetKind === 'match');
  const [visibleDrillRows, visibleIncidentRows] = await Promise.all([
    needDrills ? listDrills() : Promise.resolve([]),
    needMatches ? listMergedIncidents('asUser') : Promise.resolve([]),
  ]);
  const allowedDrillIds = new Set(visibleDrillRows.map((d) => d.drillId));
  const allowedMatchIds = new Set<string>();
  for (const inc of visibleIncidentRows) {
    allowedMatchIds.add(inc.id);
    if (inc.jiraIssueKey) allowedMatchIds.add(inc.jiraIssueKey);
  }
  return rows.filter((r) =>
    r.targetKind === 'drill' ? allowedDrillIds.has(r.targetId) : allowedMatchIds.has(r.targetId),
  );
});

resolver.define('getSettings', async () => {
  const [settings, issueTypes, canManage] = await Promise.all([
    getAllSettings(),
    getSiteIssueTypes('asUser'),
    isJiraAdmin(),
  ]);
  const targetLower = settings.incidentIssueType.trim().toLowerCase();
  const issueTypeExists = issueTypes.some(
    (t) => t.trim().toLowerCase() === targetLower,
  );
  return {
    ...settings,
    canManage,
    issueTypeExists,
    availableIssueTypes: issueTypes,
    appId: extractAppId(),
  };
});

resolver.define('saveSettings', async ({ payload, context }) => {
  await requireAdminAudited('saveSettings', context.accountId);
  const p = (payload ?? {}) as {
    demoMode?: boolean;
    matchThreshold?: number;
    automaticComments?: boolean;
    commentProjectKeys?: unknown;
    incidentIssueType?: string;
    incidentLabel?: string;
    onboarded?: boolean;
  };
  // Demo rows and the flag change together, only through loadDemoDrills and clearDemo.
  for (const value of [p.incidentIssueType, p.incidentLabel]) {
    if (value !== undefined && (typeof value !== 'string' || value.length > 255 || /[\r\n]/.test(value))) {
      throw new Error('Use a single line of at most 255 characters.');
    }
  }
  if (p.automaticComments !== undefined && typeof p.automaticComments !== 'boolean') {
    throw new Error('Choose whether to allow automatic Jira comments.');
  }
  let normalizedProjects: string[] | undefined;
  if (p.commentProjectKeys !== undefined) {
    if (!Array.isArray(p.commentProjectKeys) || p.commentProjectKeys.length > 50) {
      throw new Error('Specify at most 50 valid Jira project keys.');
    }
    const keys: string[] = [];
    for (const raw of p.commentProjectKeys) {
      if (typeof raw !== 'string') throw new Error('Each project key must be a valid Jira key (e.g. OPS).');
      const trimmed = raw.trim().toUpperCase();
      if (!trimmed) continue;
      if (trimmed.length > 32 || !PROJECT_KEY_RE.test(trimmed)) {
        throw new Error(`Invalid Jira project key '${raw}'. Use letters, digits, or underscores (e.g. OPS).`);
      }
      keys.push(trimmed);
    }
    normalizedProjects = Array.from(new Set(keys));
  }
  // Disable before applying criteria. Batch criteria writes into one SQL round-trip,
  // then enable automatic comments only after the criteria write succeeds.
  if (p.automaticComments === false) await setSetting('automaticComments', 'false');
  const batch: [string, string][] = [];
  if (normalizedProjects !== undefined) {
    batch.push(['commentProjectKeys', JSON.stringify(normalizedProjects)]);
  }
  if (typeof p.matchThreshold === 'number' && Number.isFinite(p.matchThreshold)) {
    const clamped = Math.max(40, Math.min(90, Math.round(p.matchThreshold)));
    batch.push(['matchThreshold', String(clamped)]);
  }
  if (typeof p.incidentIssueType === 'string' && p.incidentIssueType.trim()) {
    batch.push(['incidentIssueType', p.incidentIssueType.trim()]);
  }
  if (typeof p.incidentLabel === 'string' && p.incidentLabel.trim()) {
    batch.push(['incidentLabel', p.incidentLabel.trim()]);
  }
  if (typeof p.onboarded === 'boolean') {
    batch.push(['onboarded', String(p.onboarded)]);
  }
  if (batch.length > 0) {
    if (typeof setSettingsBatch === 'function') {
      await setSettingsBatch(batch);
    } else {
      for (const [k, v] of batch) await setSetting(k, v);
    }
  }
  if (p.automaticComments === true) await setSetting('automaticComments', 'true');
  await logEvent({
    kind: 'audit',
    action: 'saveSettings',
    outcome: 'ok',
    accountId: context.accountId,
    meta: {
      ...(p.automaticComments !== undefined ? { automaticComments: p.automaticComments } : {}),
      ...(typeof p.matchThreshold === 'number' ? { matchThreshold: Math.max(40, Math.min(90, Math.round(p.matchThreshold))) } : {}),
      ...(normalizedProjects !== undefined ? { projectCount: normalizedProjects.length } : {}),
    },
  });
  return { ok: true };
});

resolver.define('listIncidentIssues', async () => {
  const settings = await getAllSettings();
  const jiraIssues = await listRecentIncidentIssues(settings, 'asUser');
  if (jiraIssues.length > 0 || !settings.demoMode) {
    return jiraIssues;
  }
  // When demo mode is active on a fresh site with no Jira incidents yet, surface demo incidents too
  const memory = await listMergedIncidents('asUser');
  return memory.filter(m => m.isDemo).map((m) => ({
    key: m.jiraIssueKey ?? m.id,
    summary: `Sample incident · ${m.title}`,
    resolved: true,
  }));
});

export const handler = resolver.getDefinitions();
