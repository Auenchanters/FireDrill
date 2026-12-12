import {
  formatActionOutput,
  formatIncidentDetailsSummary,
} from '../shared/format';
import type { IncidentMemory } from '../shared/types';
import { findConfluencePage } from '../services/confluence';
import { getAllSettings, getIncident, listDrills } from '../services/db';
import { isJudgeEdition } from '../services/editionFlags';
import { findLinkedPagesViaGraph } from '../services/graph';
import { enrichVisibleIncident, publishedDrillsBySource } from '../services/incidents';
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

    let source: IncidentMemory | undefined;
    const jiraIssue = await getJiraIssue(issueKey, 'asUser');
    if (jiraIssue) {
      source = mapJiraIssueToIncident(jiraIssue);
    } else if ((await getAllSettings()).demoMode) {
      // A missing Jira response may mean access was revoked. Only the enabled
      // synthetic fixtures may be read directly from incident memory.
      const saved = await getIncident(issueKey);
      if (saved?.isDemo && saved.id === issueKey) source = saved;
    }

    if (!source) {
      return `FireDrill couldn't find incident "${issueKey}" because it is not in incident memory or accessible in Jira. Try checking the issue key or loading demo drills.`;
    }

    const [drills, saved] = await Promise.all([
      listDrills({ status: 'published' }),
      source.isDemo ? null : getIncident(source.id),
    ]);
    const incident = enrichVisibleIncident(source, saved, publishedDrillsBySource(drills));
    let postmortem = incident.postmortem ?? '';
    const cloudId = context?.cloudId ?? payload?.context?.cloudId;
    const jiraIssueId = jiraIssue?.id;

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

    // A draft from an unrelated issue can contain service names from its report.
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
