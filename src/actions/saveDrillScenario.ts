import {
  formatActionOutput,
  formatSaveDrillFailure,
  formatSaveDrillSuccess,
} from '../shared/format';
import type { DrillScenario } from '../shared/types';
import { validateScenario } from '../shared/validate';
import {
  getAllSettings,
  getIncident,
  insertDrill,
  nextDrillId,
  upsertIncident,
} from '../services/db';
import { getJiraIssue, mapJiraIssueToIncident } from '../services/jira';

const MAX_ID_ATTEMPTS = 10;

interface SaveDrillPayload {
  issueKey?: string;
  scenarioJson?: string;
  inputs?: { issueKey?: string; scenarioJson?: string };
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function handler(payload: SaveDrillPayload): Promise<string> {
  try {
    const issueKey = (
      payload?.issueKey ??
      payload?.inputs?.issueKey ??
      ''
    ).trim();
    const rawJson = (
      payload?.scenarioJson ??
      payload?.inputs?.scenarioJson ??
      ''
    ).trim();

    if (!issueKey || !rawJson) {
      return "FireDrill couldn't save the drill because both issueKey and scenarioJson are required. Try calling save-drill-scenario with both fields.";
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(stripCodeFences(rawJson));
    } catch (parseErr) {
      const msg =
        parseErr instanceof Error ? parseErr.message : 'Invalid JSON syntax';
      const errors = [`scenarioJson is not valid JSON: ${msg}.`];
      return formatActionOutput(formatSaveDrillFailure(errors), {
        ok: false,
        errors,
      });
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      const errors = ['scenarioJson must parse to a JSON object.'];
      return formatActionOutput(formatSaveDrillFailure(errors), {
        ok: false,
        errors,
      });
    }

    // A published drill attaches its advice to this source for everyone, so the source must be
    // an issue this user can open or an enabled demo incident. Same rule as get-incident-details.
    const jiraIssue = await getJiraIssue(issueKey, 'asUser');
    const saved = await getIncident(issueKey);
    if (!jiraIssue && !(saved?.isDemo && saved.id === issueKey && (await getAllSettings()).demoMode)) {
      const errors = [`Source incident '${issueKey}' does not exist or you cannot open it in Jira.`];
      return formatActionOutput(formatSaveDrillFailure(errors), { ok: false, errors });
    }

    const assignedId = await nextDrillId();
    const candidate = {
      ...(parsed as Record<string, unknown>),
      drillId: assignedId,
      sourceIncidentId: issueKey,
      status: 'draft' as const,
      createdBy: 'rovo' as const,
      createdAt: new Date().toISOString(),
    };

    const validation = validateScenario(candidate);
    if (!validation.ok) {
      return formatActionOutput(formatSaveDrillFailure(validation.errors), {
        ok: false,
        errors: validation.errors,
      });
    }

    // Someone else can save at the same moment and take this ID. Never overwrite their draft:
    // pick the next free ID and try again.
    let scenario = candidate as unknown as DrillScenario;
    for (let attempt = 1; !(await insertDrill(scenario)); attempt += 1) {
      if (attempt === MAX_ID_ATTEMPTS) throw new Error('No free drill ID after repeated attempts.');
      scenario = { ...scenario, drillId: await nextDrillId() };
    }

    // Only the drill stores proposed advice. Incident reads attach it after publication.
    // Leave existing incident and demo records intact when drafting a replacement.
    // People are looked up in Jira or the Teamwork Graph on every read, so keep no copy here.
    if (!saved && jiraIssue) await upsertIncident({ ...mapJiraIssueToIncident(jiraIssue), resolvedBy: [] });

    const text = formatSaveDrillSuccess(
      scenario.drillId,
      scenario.title,
      scenario.serviceName,
    );
    return formatActionOutput(text, { ok: true, drillId: scenario.drillId });
  } catch (err) {
    console.error('save-drill-scenario failed:', err);
    return "FireDrill couldn't save the drill scenario because of an internal error. Try calling save-drill-scenario again.";
  }
}
