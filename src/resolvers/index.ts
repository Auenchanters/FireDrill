import { getAppContext } from '@forge/api';
import Resolver from '@forge/resolver';
import { applyChoice, startState } from '../shared/engine';
import { matchIncidents } from '../shared/matcher';
import { readiness } from '../shared/readiness';
import { scoreAttempt } from '../shared/score';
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
  getDrill,
  insertAttempt,
  listAttempts,
  listDrills,
  publishDrill,
  setSetting,
} from '../services/db';
import { clearDemo, getAllDemoServices, loadDemo } from '../services/demo';
import { draftDrillFromIncident } from '../services/drafting';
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
  listRecentIncidentIssues,
} from '../services/jira';

const resolver = new Resolver();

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

resolver.define('listDrills', async ({ payload }) => {
  const p = (payload ?? {}) as { status?: 'draft' | 'published'; service?: string };
  return listDrills({ status: p.status, service: p.service });
});

resolver.define('getDrill', async ({ payload }) => {
  const { drillId } = (payload ?? {}) as { drillId: string };
  const drill = await getDrill(drillId);
  if (!drill) {
    throw new Error(`Drill '${drillId}' not found.`);
  }
  return drill;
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
  return applyChoice(drill, state, choiceId);
});

resolver.define('finishAttempt', async ({ payload, context }): Promise<Debrief> => {
  const { drillId, state } = (payload ?? {}) as {
    drillId: string;
    state: PlayState;
  };
  const drill: DrillScenario | null = await getDrill(drillId);
  if (!drill) {
    throw new Error(`Drill '${drillId}' not found.`);
  }

  // Server-authoritative replay from path so client cannot tamper with clock or score
  let replayed = startState(drill);
  for (const choiceId of state.path ?? []) {
    replayed = applyChoice(drill, replayed, choiceId);
  }
  if (!replayed.resolved) {
    throw new Error('Drill attempt is not yet resolved.');
  }

  const scored = scoreAttempt(drill, replayed);
  const mistakesMade = replayed.trapsHit.map((trapId) => {
    const entry = replayed.log.find((l) => l.choiceId === trapId);
    return entry?.label ?? trapId;
  });

  const attempt: DrillAttempt = {
    attemptId: `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    drillId: drill.drillId,
    accountId: context.accountId ?? 'unknown',
    path: replayed.path,
    simulatedMttrMinutes: replayed.clockMinutes,
    score: scored.score,
    band: scored.band,
    mistakesMade,
    completedAt: new Date().toISOString(),
  };
  // A draft preview is a review, not practice: once the draft is published under the same ID,
  // a stored preview would count its reviewer as drilled on Readiness. Store published plays only.
  if (drill.status === 'published') await insertAttempt(attempt);

  let skippedKnowledge: string | null = null;
  if (!replayed.consultedBeforeTrapOrFix) {
    for (const node of Object.values(drill.nodes)) {
      const k = node.choices.find((c) => c.consultsKnowledge);
      if (k) {
        skippedKnowledge = `${k.label} — ${k.clueOrBlastMessage}`;
        break;
      }
    }
  }

  const responders = await getRespondersForService(drill.serviceName, {
    allowGraph: true,
    cloudId: context.cloudId,
  });
  const whoToAsk = responders
    .map((r) => r.displayName)
    .sort((a, b) => a.localeCompare(b));

  return {
    attempt,
    deductions: scored.deductions,
    skippedKnowledge,
    whoToAsk,
    verifiedFixSummary: drill.verifiedFixSummary,
  };
});

// Bring your own incident: builds a draft from the incident's own text, with no AI. A person publishes it.
resolver.define('draftDrillFromIncident', async ({ payload }) => {
  const { issueKey } = (payload ?? {}) as { issueKey?: string };
  return draftDrillFromIncident(issueKey ?? '');
});

resolver.define('publishDrill', async ({ payload }): Promise<{ ok: boolean; errors?: string[] }> => {
  const { drillId } = (payload ?? {}) as { drillId?: string };
  const drill = drillId ? await getDrill(drillId) : null;
  if (!drill) return { ok: false };
  // The Library disables Publish for an invalid draft, but any caller can reach this resolver.
  // A published drill feeds Live Mode comments and MCP answers, so check it here too.
  const validation = validateScenario(drill);
  if (!validation.ok) return { ok: false, errors: validation.errors };
  const ok = await publishDrill(drill.drillId);
  return { ok };
});

resolver.define('getReadiness', async ({ payload, context }): Promise<ServiceReadiness[]> => {
  const { service } = (payload ?? {}) as { service?: string };
  const [settings, drills] = await Promise.all([
    getAllSettings(),
    listDrills({ status: 'published' }),
  ]);

  // readiness() ignores letter case, so list each service once under its first spelling.
  const byName = new Map<string, string>();
  for (const name of [
    ...drills.map((d) => d.serviceName),
    ...(settings.demoMode ? getAllDemoServices() : []),
  ]) {
    const key = name.toLowerCase();
    if (!byName.has(key)) byName.set(key, name);
  }
  const serviceList = service
    ? [service]
    : Array.from(byName.values()).sort((a, b) => a.localeCompare(b));

  if (serviceList.length === 0) return [];

  const publishedIds = drills.map((d) => d.drillId);
  const attempts =
    publishedIds.length > 0 ? await listAttempts({ drillIds: publishedIds }) : [];
  const now = new Date();

  const rows: ServiceReadiness[] = [];
  for (const svc of serviceList) {
    const responders = await getRespondersForService(svc, {
      allowGraph: true,
      cloudId: context.cloudId,
    });
    rows.push(readiness(svc, responders, attempts, drills, now));
  }
  return rows;
});

resolver.define('getIssueMatch', async ({ payload }) => {
  const { issueKey } = (payload ?? {}) as { issueKey: string };
  const settings = await getAllSettings();
  const issue = await getJiraIssue(issueKey, 'asUser');
  if (!issue || !isIncident(issue, settings)) {
    return { matches: [], isIncident: false };
  }

  const summary = issue.fields?.summary ?? '';
  const desc = adfToText(issue.fields?.description);
  const symptom = `${summary}\n${desc}`.trim();
  const firstComponent = issue.fields?.components?.[0]?.name?.trim();
  const memory = (await listMergedIncidents('asUser')).filter(
    (inc) => inc.id !== issueKey && inc.jiraIssueKey !== issueKey,
  );
  const matches = matchIncidents(symptom, memory, {
    ...(firstComponent ? { service: firstComponent } : {}),
    limit: 3,
  });

  return { matches, isIncident: true };
});

resolver.define('loadDemoDrills', async () => {
  return loadDemo();
});

resolver.define('clearDemo', async () => {
  return clearDemo();
});

resolver.define('getSettings', async () => {
  const [settings, issueTypes] = await Promise.all([
    getAllSettings(),
    getSiteIssueTypes('asUser'),
  ]);
  const targetLower = settings.incidentIssueType.trim().toLowerCase();
  const issueTypeExists = issueTypes.some(
    (t) => t.trim().toLowerCase() === targetLower,
  );
  return {
    ...settings,
    issueTypeExists,
    availableIssueTypes: issueTypes,
    appId: extractAppId(),
  };
});

resolver.define('saveSettings', async ({ payload }) => {
  const p = (payload ?? {}) as {
    demoMode?: boolean;
    matchThreshold?: number;
    incidentIssueType?: string;
    incidentLabel?: string;
    onboarded?: boolean;
  };
  if (typeof p.demoMode === 'boolean') {
    await setSetting('demoMode', String(p.demoMode));
  }
  if (typeof p.matchThreshold === 'number' && Number.isFinite(p.matchThreshold)) {
    const clamped = Math.max(40, Math.min(90, Math.round(p.matchThreshold)));
    await setSetting('matchThreshold', String(clamped));
  }
  if (typeof p.incidentIssueType === 'string' && p.incidentIssueType.trim()) {
    await setSetting('incidentIssueType', p.incidentIssueType.trim());
  }
  if (typeof p.incidentLabel === 'string' && p.incidentLabel.trim()) {
    await setSetting('incidentLabel', p.incidentLabel.trim());
  }
  if (typeof p.onboarded === 'boolean') {
    await setSetting('onboarded', String(p.onboarded));
  }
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
  return memory.map((m) => ({
    key: m.jiraIssueKey ?? m.id,
    summary: m.title,
    resolved: true,
  }));
});

export const handler = resolver.getDefinitions();
