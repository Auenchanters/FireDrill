import { capSymptom, matchIncidents } from '../shared/matcher';
import { capSymptomText, matchIncidents } from '../shared/matcher';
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
import { logEvent } from '../services/logger';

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
  const started = Date.now();
  try {
    const issueKey = event?.issue?.key ?? event?.issueKey;
    if (!issueKey) return;
    const project = projectOf(issueKey);
    const trace = (
      outcome: 'ok' | 'skipped' | 'error',
      reasonCode: string,
      score?: number,
    ) =>
      logEvent({
        kind: 'live_mode',
        action: outcome === 'ok' ? 'comment_posted' : 'comment_skipped',
        outcome,
        targetRef: project,
        reasonCode,
        ...(score !== undefined ? { score } : {}),
        durationMs: Date.now() - started,
      });

    const settings = await getAllSettings();
    if (!settings.automaticComments) {
      await trace('skipped', 'comments_disabled');
      return;
    }
    const allowedProjects = settings.commentProjectKeys ?? [];
    if (allowedProjects.length > 0 && !allowedProjects.includes(project)) {
      await trace('skipped', 'project_not_allowlisted');
      return;
    }
    const fields = event.issue?.fields;
    if (fields?.issuetype?.name && Array.isArray(fields.labels) && !isIncident({ key: issueKey, fields }, settings)) {
      await trace('skipped', 'not_incident');
      return;
    }
    const issue = await getJiraIssue(issueKey, 'asApp');
    if (!issue) {
      await trace('skipped', 'not_incident');
      return;
    }

    if (!isIncident(issue, settings)) {
      await trace('skipped', 'not_incident');
      return;
    }

    if (await hasLiveComment(issueKey)) {
      await trace('skipped', 'already_commented');
      return;
    }

    const summary = issue.fields?.summary ?? '';
    // Descriptions are attacker-editable: cap them like the MCP tool does (EXP-01).
    const descText = capSymptom(adfToText(issue.fields?.description));
    const symptomText = capSymptom(`${summary}\n${descText}`.trim());
    if (!symptomText) return;
    const descText = adfToText(issue.fields?.description);
    const symptomText = capSymptomText(`${summary}\n${descText}`.trim());
    if (!symptomText) {
      await trace('skipped', 'empty_symptom');
      return;
    }

    const firstComponent = issue.fields?.components?.[0]?.name?.trim();
    const memory = (await listMergedIncidents('asApp', undefined, project)).filter(
      inc => !inc.isDemo && inc.id !== issueKey && inc.jiraIssueKey !== issueKey &&
        projectOf(inc.jiraIssueKey ?? inc.id) === project,
    );
    if (memory.length === 0) {
      await trace('skipped', 'no_memory');
      return;
    }

    const matches = matchIncidents(symptomText, memory, {
      ...(firstComponent ? { service: firstComponent } : {}),
      limit: 3,
    });
    const top = matches[0];
    if (!top || top.score < settings.matchThreshold) {
      await trace('skipped', 'below_threshold', top?.score ?? 0);
      return;
    }

    // A permanent Jira comment can outlive the reader's access to the source.
    // Keep private incident text, names and identifiers in the permission-checked panel.
    const commentText = 'FireDrill found a possible repeat incident. Open the FireDrill issue panel to review the earlier incident and its recorded resolution.';
    // Jira can deliver one event twice at the same moment. Claim the issue before posting, so
    // only one delivery comments, and release the claim if Jira refuses the comment.
    if (!(await claimLiveComment(issueKey, top.incidentId))) {
      await trace('skipped', 'claim_lost_race', top.score);
      return;
    }
    const posted = await postJiraComment(issueKey, commentText, 'asApp');
    if (!posted) {
      await releaseLiveComment(issueKey);
      await trace('error', 'jira_post_failed', top.score);
      return;
    }
    await trace('ok', 'comment_posted', top.score);
  } catch (err) {
    // Log errors, never throw from live-mode trigger.
    console.error('firedrill-live-mode trigger failed:', err);
  }
}
