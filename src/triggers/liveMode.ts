import { capSymptom, matchIncidents } from '../shared/matcher';
import {
  claimLiveComment,
  getAllSettings,
  hasLiveComment,
  releaseLiveComment,
} from '../services/db';
import { listMergedIncidents } from '../services/incidents';
import {
  adfToText,
  getJiraIssue,
  isIncident,
  postJiraComment,
} from '../services/jira';

interface IssueCreatedEvent {
  issue?: {
    key?: string;
    id?: string;
    fields?: { issuetype?: { name?: string }; labels?: string[] };
  };
  issueKey?: string;
}

function projectOf(issueKey: string): string {
  return issueKey.slice(0, issueKey.lastIndexOf('-')).toUpperCase();
}

// Live-mode trigger runs strictly as the app (NEVER calls Teamwork Graph).
export async function handler(event: IssueCreatedEvent): Promise<void> {
  try {
    const issueKey = event?.issue?.key ?? event?.issueKey;
    if (!issueKey) return;

    const settings = await getAllSettings();
    if (!settings.automaticComments) return;
    const fields = event.issue?.fields;
    if (fields?.issuetype?.name && Array.isArray(fields.labels) && !isIncident({ key: issueKey, fields }, settings)) return;
    const issue = await getJiraIssue(issueKey, 'asApp');
    if (!issue) return;

    if (!isIncident(issue, settings)) {
      return;
    }

    if (await hasLiveComment(issueKey)) {
      return;
    }

    const summary = issue.fields?.summary ?? '';
    // Descriptions are attacker-editable: cap them like the MCP tool does (EXP-01).
    const descText = capSymptom(adfToText(issue.fields?.description));
    const symptomText = capSymptom(`${summary}\n${descText}`.trim());
    if (!symptomText) return;

    const firstComponent = issue.fields?.components?.[0]?.name?.trim();
    const project = projectOf(issueKey);
    const memory = (await listMergedIncidents('asApp', undefined, project)).filter(
      inc => !inc.isDemo && inc.id !== issueKey && inc.jiraIssueKey !== issueKey &&
        projectOf(inc.jiraIssueKey ?? inc.id) === project,
    );
    if (memory.length === 0) return;

    const matches = matchIncidents(symptomText, memory, {
      ...(firstComponent ? { service: firstComponent } : {}),
      limit: 3,
    });
    const top = matches[0];
    if (!top || top.score < settings.matchThreshold) {
      return;
    }

    // A permanent Jira comment can outlive the reader's access to the source.
    // Keep private incident text, names and identifiers in the permission-checked panel.
    const commentText = 'FireDrill found a possible repeat incident. Open the FireDrill issue panel to review the earlier incident and its recorded resolution.';
    // Jira can deliver one event twice at the same moment. Claim the issue before posting, so
    // only one delivery comments, and release the claim if Jira refuses the comment.
    if (!(await claimLiveComment(issueKey, top.incidentId))) return;
    const posted = await postJiraComment(issueKey, commentText, 'asApp');
    if (!posted) {
      await releaseLiveComment(issueKey);
    }
  } catch (err) {
    // Log errors, never throw from live-mode trigger.
    console.error('firedrill-live-mode trigger failed:', err);
  }
}
