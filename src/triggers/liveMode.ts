import { formatLiveModeCommentText } from '../shared/format';
import { matchIncidents } from '../shared/matcher';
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
    const issue = await getJiraIssue(issueKey, 'asApp');
    if (!issue) return;

    if (!isIncident(issue, settings)) {
      return;
    }

    if (await hasLiveComment(issueKey)) {
      return;
    }

    const summary = issue.fields?.summary ?? '';
    const descText = adfToText(issue.fields?.description);
    const symptomText = `${summary}\n${descText}`.trim();
    if (!symptomText) return;

    const firstComponent = issue.fields?.components?.[0]?.name?.trim();
    // The app can read projects that readers of this issue cannot, so a comment may only
    // quote demo data or an incident from the same project.
    const memory = (await listMergedIncidents('asApp')).filter(
      (inc) =>
        inc.id !== issueKey &&
        inc.jiraIssueKey !== issueKey &&
        (inc.isDemo || projectOf(inc.jiraIssueKey ?? inc.id) === projectOf(issueKey)),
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

    const matchedInc = memory.find((inc) => inc.id === top.incidentId);
    const resolvedByNames =
      matchedInc?.resolvedBy.map((p) => p.displayName) ?? [];

    const commentText = formatLiveModeCommentText(top, resolvedByNames);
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
