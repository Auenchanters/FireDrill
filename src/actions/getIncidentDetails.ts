import {
  formatActionOutput,
  formatIncidentDetailsSummary,
} from '../shared/format';
import type { IncidentMemory } from '../shared/types';
import { findConfluencePage } from '../services/confluence';
import { getIncident, listDrills } from '../services/db';
import { isJudgeEdition } from '../services/editionFlags';
import { findLinkedPagesViaGraph } from '../services/graph';
import { getJiraIssue, mapJiraIssueToIncident } from '../services/jira';

interface IncidentPayload {
  issueKey?: string;
  inputs?: { issueKey?: string };
  context?: { cloudId?: string };
}

const SCHEMA_REMINDER =
  'Write valid DrillScenario JSON: 3 nodes (n1,n2,n3), 2-4 choices each, unique choice ids, diagnostic cost 1-5 (clue >= 15 chars), cascade_trap cost 10-20 with >=1 affectedServices in services, exactly one root_fix with nextNodeId null, targetMttrMinutes 5-30, drillId "DRILL-000" (replaced on save).';

export async function handler(
  payload: IncidentPayload,
  context?: { cloudId?: string },
): Promise<string> {
  try {
    const issueKey = (
      payload?.issueKey ??
      payload?.inputs?.issueKey ??
      ''
    ).trim();
    if (!issueKey) {
      return "FireDrill couldn't fetch incident details because no issueKey was provided. Try passing a Jira issue key or incident ID.";
    }

    let incident: IncidentMemory | null = await getIncident(issueKey);
    let jiraIssueId: string | undefined;

    const jiraIssue = await getJiraIssue(issueKey, 'asUser');
    if (jiraIssue) {
      jiraIssueId = jiraIssue.id;
      const mapped = mapJiraIssueToIncident(jiraIssue);
      incident = incident
        ? {
            ...mapped,
            trap: incident.trap || mapped.trap,
            verifiedFix: incident.verifiedFix || mapped.verifiedFix,
            postmortem: incident.postmortem || mapped.postmortem,
            runbookRef: incident.runbookRef || mapped.runbookRef,
            drillId: incident.drillId || mapped.drillId,
          }
        : mapped;
    }

    if (!incident) {
      return `FireDrill couldn't find incident "${issueKey}" because it is not in incident memory or accessible in Jira. Try checking the issue key or loading demo drills.`;
    }

    let postmortem = incident.postmortem ?? '';
    const cloudId = context?.cloudId ?? payload?.context?.cloudId;

    if (isJudgeEdition()) {
      if (jiraIssueId && cloudId) {
        const linked = await findLinkedPagesViaGraph(
          `ari:cloud:jira:${cloudId}:issue/${jiraIssueId}`,
        );
        if (linked.length > 0 && !postmortem) {
          const page = await findConfluencePage(linked[0].title, 'asUser');
          if (page) postmortem = page.excerpt;
        }
      }
      if (!postmortem) {
        const page = await findConfluencePage(
          `Postmortem ${issueKey}`,
          'asUser',
        );
        if (page) postmortem = page.excerpt;
      }
    }

    const drills = await listDrills();
    const knownServices = Array.from(
      new Set([
        incident.service,
        ...drills.flatMap((d) => d.services.map((s) => s.name)),
      ]),
    ).filter(Boolean);

    const result = {
      incident,
      postmortem,
      services: knownServices,
      schemaReminder: SCHEMA_REMINDER,
    };

    const text = formatIncidentDetailsSummary(incident, knownServices);
    return formatActionOutput(text, result);
  } catch (err) {
    console.error('get-incident-details failed:', err);
    return "FireDrill couldn't load the incident details because of an internal error. Try verifying the issue key and retrying.";
  }
}
