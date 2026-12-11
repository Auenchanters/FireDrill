import {
  formatActionOutput,
  formatSaveDrillFailure,
  formatSaveDrillSuccess,
} from '../shared/format';
import type { DrillScenario } from '../shared/types';
import { validateScenario } from '../shared/validate';
import {
  getIncident,
  nextDrillId,
  upsertDrill,
  upsertIncident,
} from '../services/db';
import { getJiraIssue, mapJiraIssueToIncident } from '../services/jira';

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

    const scenario = candidate as unknown as DrillScenario;
    await upsertDrill(scenario);

    // Enrich or create incident memory record with the verified fix and warning
    const existingInc = await getIncident(issueKey);
    if (existingInc) {
      await upsertIncident({
        ...existingInc,
        drillId: scenario.drillId,
        trap: existingInc.trap || scenario.doNotRepeatWarning,
        verifiedFix: existingInc.verifiedFix || scenario.verifiedFixSummary,
      });
    } else {
      const jiraIssue = await getJiraIssue(issueKey, 'asUser');
      if (jiraIssue) {
        const mapped = mapJiraIssueToIncident(jiraIssue);
        await upsertIncident({
          ...mapped,
          service:
            mapped.service === 'general' ? scenario.serviceName : mapped.service,
          drillId: scenario.drillId,
          trap: mapped.trap || scenario.doNotRepeatWarning,
          verifiedFix: mapped.verifiedFix || scenario.verifiedFixSummary,
        });
      }
    }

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
