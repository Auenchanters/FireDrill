import api from '@forge/api';

interface GraphAssignee {
  issueId: string;
  accountId: string;
  displayName: string;
}

// Teamwork Graph reads MUST run as the signed-in user (never in triggers).
// Returns [] gracefully on any error so callers fall back to Jira/Confluence REST.

const MAX_GRAPH_ISSUES = 15;

const ISSUE_ASSIGNEES_QUERY = `query FireDrill_issueAssignees($ids: [ID!]!) {
  objects(ids: $ids) {
    id
    data {
      ... on JiraWorkItem {
        issueId
        assignee {
          ... on AtlassianUser {
            accountId
            name
          }
        }
      }
    }
  }
}`;

interface GraphObjectRow {
  id?: string | null;
  data?: {
    issueId?: string | null;
    assignee?: { accountId?: string; name?: string } | null;
  } | null;
}

interface AssigneeResponse {
  data?: {
    objects?: (GraphObjectRow | null)[] | null;
  } | null;
  errors?: unknown[];
}

function issueIdFromRow(row: GraphObjectRow): string | null {
  if (typeof row.data?.issueId === 'string' && row.data.issueId.trim()) {
    return row.data.issueId.trim();
  }
  if (typeof row.id === 'string') {
    const match = /\/(\d+)$/.exec(row.id.trim());
    if (match) return match[1];
  }
  return null;
}

export async function findRespondersViaGraph(
  cloudId: string,
  issueIds: string[],
): Promise<GraphAssignee[]> {
  const ids = [...new Set(issueIds)].slice(0, MAX_GRAPH_ISSUES);
  if (!cloudId || !ids.length) return [];

  const ariIds = ids.map((id) => `ari:cloud:jira:${cloudId}:issue/${id}`);
  const requested = new Set(ids);

  try {
    const res = await api.asUser().requestTeamworkGraph(ISSUE_ASSIGNEES_QUERY, { ids: ariIds });
    if (!res.ok) {
      console.warn('FireDrill Graph responders: HTTP', res.status);
      return [];
    }

    const body = (await res.json()) as AssigneeResponse;
    const rows = body.data?.objects ?? [];
    const assignees: GraphAssignee[] = [];
    // GraphQL may return valid siblings alongside errors for individual items.
    for (const [i, row] of rows.entries()) {
      if (!row) continue;
      const issueId = issueIdFromRow(row) ?? ids[i];
      if (!issueId || !requested.has(issueId)) continue;
      const person = row.data?.assignee;
      if (typeof person?.accountId !== 'string' || !person.accountId.trim()) continue;
      if (typeof person.name !== 'string' || !person.name.trim()) continue;
      assignees.push({ issueId, accountId: person.accountId, displayName: person.name });
    }
    console.log('FireDrill Graph responders', {
      issues: ids.length,
      responders: new Set(assignees.map((a) => a.accountId)).size,
      errors: body.errors?.length ?? 0,
    });
    return assignees;
  } catch {
    console.warn('FireDrill Graph responders: request or response failed, using Jira');
    return [];
  }
}
