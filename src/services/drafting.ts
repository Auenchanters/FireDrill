// Drafts a drill from an incident the signed-in person can open. No AI: src/shared/draft.ts builds
// the drill from the incident's own text, validateScenario checks it, and a person publishes it.
import { buildDraftScenario } from '../shared/draft';
import { redactObjectStrings, redactSecrets } from '../shared/sanitize';
import type { DrillScenario, IncidentMemory } from '../shared/types';
import { validateScenario } from '../shared/validate';
import { readablePages, sampleSource } from './access';
import { findPostmortemPage } from './confluence';
import {
  getAllSettings,
  getIncident,
  insertDrill,
  listDrills,
  nextDrillId,
  upsertIncident,
} from './db';
import { isJudgeEdition } from './editionFlags';
import { enrichVisibleIncident, publishedDrillsBySource } from './incidents';
import { getJiraIssue, getLinkedUrls, isIncident, mapJiraIssueToIncident } from './jira';

const MAX_ID_ATTEMPTS = 10;

export interface IncidentDetails {
  incident: IncidentMemory;
  /** Jira text plus the linked Confluence postmortem (Judge edition). */
  postmortem: string;
  /** The incident's service and the services of published drills. Never those of unpublished drafts. */
  services: string[];
  sourcePageId?: string;
}

export type DraftOutcome =
  | { ok: true; drillId: string; title: string; serviceName: string }
  | { ok: false; errors: string[] };

/**
 * Reads an incident as the signed-in person. Returns null when Jira does not show it to them,
 * unless it is a synthetic demo incident and demo mode is on.
 */
export async function loadIncidentDetails(
  issueKey: string,
  purpose: 'display' | 'draft' = 'display',
): Promise<IncidentDetails | null> {
  const key = issueKey.trim();
  if (!key) return null;

  let source: IncidentMemory | undefined;
  const jiraIssue = await getJiraIssue(key, 'asUser');
  if (jiraIssue) {
    source = mapJiraIssueToIncident(jiraIssue);
  } else if ((await getAllSettings()).demoMode) {
    // A missing Jira response may mean access was revoked. Only the enabled
    // synthetic fixtures may be read directly from incident memory.
    const saved = await getIncident(key);
    if (saved?.isDemo && saved.id === key) source = saved;
  }
  if (!source) return null;

  const [allDrills, saved] = await Promise.all([
    listDrills({ status: 'published' }),
    source.isDemo || purpose === 'draft' ? null : getIncident(source.id),
  ]);
  const drills = await readablePages(allDrills.filter(d =>
    d.sourceIncidentId === source.id && sampleSource(d) === source.isDemo));
  // A replacement must read the current source. The previous publication can supply
  // advice for display, but must never fill missing fields or override a new Services line.
  const incident = purpose === 'draft'
    ? source
    : enrichVisibleIncident(source, saved, publishedDrillsBySource(drills));
  // The Jira text says what people reported; the Confluence page usually says why it happened.
  let sourcePageId: string | undefined;
  let postmortem = incident.postmortem ?? '';
  if (jiraIssue && isJudgeEdition()) {
    const linkedUrls = await getLinkedUrls(source.id, 'asUser');
    const page = await findPostmortemPage(source.id, linkedUrls);
    if (page) {
      sourcePageId = page.id;
      postmortem = [postmortem, `Confluence page "${page.title}": ${page.excerpt}`].filter(Boolean).join('\n\n');
    }
  }

  // A draft from an unrelated issue can contain service names from its report.
  const services = Array.from(
    new Set([incident.service, ...drills.flatMap(d => d.services.map(s => s.name))]),
  ).filter(Boolean);

  return { incident, postmortem, services, sourcePageId };
}

/**
 * Validates and saves a draft for a source the person can open (or an enabled demo incident).
 * The drill ID is assigned here; a draft never overwrites another one saved at the same moment.
 */
export async function saveDraftScenario(
  issueKey: string,
  draft: Record<string, unknown>,
  createdBy: DrillScenario['createdBy'],
  origin?: Pick<IncidentDetails, 'incident' | 'sourcePageId'>,
): Promise<DraftOutcome> {
  // The source must still be visible, resolved and of the same origin at save time.
  const jiraIssue = await getJiraIssue(issueKey, 'asUser');
  const saved = await getIncident(issueKey);
  if (origin && jiraIssue && (!isIncident(jiraIssue, await getAllSettings()) ||
      jiraIssue.fields?.status?.statusCategory?.key !== 'done')) {
    return { ok: false, errors: ['Select a resolved incident. Move the issue to Done in Jira before drafting.'] };
  }
  if (origin && origin.incident.isDemo !== !jiraIssue) {
    return { ok: false, errors: [`Source incident '${issueKey}' does not exist or you cannot open it in Jira.`] };
  }
  if (!jiraIssue && !(saved?.isDemo && saved.id === issueKey && (await getAllSettings()).demoMode)) {
    return { ok: false, errors: [`Source incident '${issueKey}' does not exist or you cannot open it in Jira.`] };
  }

  const cleanDraft = redactObjectStrings(draft).value;
  const candidate = {
    ...cleanDraft,
    drillId: await nextDrillId(),
    sourceIncidentId: issueKey,
    status: 'draft' as const,
    createdBy,
    sampleSource: !jiraIssue,
    sourcePageId: jiraIssue ? origin?.sourcePageId : undefined,
    createdAt: typeof cleanDraft.createdAt === 'string' ? cleanDraft.createdAt : new Date().toISOString(),
  };
  const validation = validateScenario(candidate);
  if (!validation.ok) return { ok: false, errors: validation.errors };

  let scenario = candidate as unknown as DrillScenario;
  for (let attempt = 1; !(await insertDrill(scenario)); attempt += 1) {
    if (attempt === MAX_ID_ATTEMPTS) throw new Error('No free drill ID after repeated attempts.');
    scenario = { ...scenario, drillId: await nextDrillId() };
  }

  // Only the drill stores proposed advice. Incident reads attach it after publication.
  // Leave existing incident and demo records intact when drafting a replacement.
  // People are looked up in Jira or the Teamwork Graph on every read, so keep no copy here.
  if (!saved && jiraIssue) {
    const cleanIncident = redactObjectStrings({ ...mapJiraIssueToIncident(jiraIssue), resolvedBy: [] }).value;
    await upsertIncident(cleanIncident);
  }

  return { ok: true, drillId: scenario.drillId, title: scenario.title, serviceName: scenario.serviceName };
}

/** Builds a draft drill from the incident's own text and saves it. */
export async function draftDrillFromIncident(issueKey: string): Promise<DraftOutcome> {
  const key = (issueKey ?? '').trim();
  if (!key) return { ok: false, errors: ['Pick an incident to draft a drill from.'] };

  const details = await loadIncidentDetails(key, 'draft');
  if (!details) {
    return { ok: false, errors: [`Source incident '${key}' does not exist or you cannot open it in Jira.`] };
  }
  const cleanIncident: IncidentMemory = {
    ...details.incident,
    title: redactSecrets(details.incident.title).text,
    symptoms: redactSecrets(details.incident.symptoms).text,
    trap: redactSecrets(details.incident.trap).text,
    verifiedFix: redactSecrets(details.incident.verifiedFix).text,
  };
  const cleanPostmortem = redactSecrets(details.postmortem).text;
  const built = buildDraftScenario(
    { incident: cleanIncident, postmortem: cleanPostmortem, knownServices: details.services },
    { drillId: 'DRILL-000', createdAt: new Date().toISOString() },
  );
  if (!built.ok) return built;
  return saveDraftScenario(key, built.scenario as unknown as Record<string, unknown>, 'template', details);
}

/**
 * Validates, redacts, and saves a custom (non-Jira) drill draft.
 * Always forces status='draft', createdBy='human', sampleSource=true, and CUSTOM-* source ID
 * so custom scenarios never leak into real Jira incident matching or Live Mode.
 */
export async function saveCustomScenario(
  rawScenario: Record<string, unknown>,
  replaceSourceId?: string,
): Promise<DraftOutcome> {
  if (!rawScenario || typeof rawScenario !== 'object' || Array.isArray(rawScenario)) {
    return { ok: false, errors: ['Provide a valid scenario object.'] };
  }
  const clean = redactObjectStrings(rawScenario).value;
  const {
    drillId: _id,
    status: _status,
    createdBy: _by,
    sampleSource: _sample,
    sourcePageId: _page,
    superseded: _sup,
    retiredAt: _ret,
    sourceIncidentId: _src,
    ...rest
  } = clean;

  const trimmedReplace = typeof replaceSourceId === 'string' ? replaceSourceId.trim().toUpperCase() : '';
  const sourceIncidentId = /^CUSTOM-[A-Z0-9_-]{3,20}$/.test(trimmedReplace)
    ? trimmedReplace
    : `CUSTOM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

  const candidate = {
    ...rest,
    drillId: await nextDrillId(),
    sourceIncidentId,
    status: 'draft' as const,
    createdBy: 'human' as const,
    sampleSource: true,
    createdAt: new Date().toISOString(),
  };

  const validation = validateScenario(candidate);
  if (!validation.ok) return { ok: false, errors: validation.errors };

  let scenario = candidate as unknown as DrillScenario;
  for (let attempt = 1; !(await insertDrill(scenario)); attempt += 1) {
    if (attempt === MAX_ID_ATTEMPTS) throw new Error('No free drill ID after repeated attempts.');
    scenario = { ...scenario, drillId: await nextDrillId() };
  }

  return { ok: true, drillId: scenario.drillId, title: scenario.title, serviceName: scenario.serviceName };
}
