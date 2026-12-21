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

function issueIdFromRow(row: GraphObjectRow, issueByAri: ReadonlyMap<string, string>): string | undefined {
  const issueId = typeof row.data?.issueId === 'string' ? row.data.issueId.trim() : undefined;
  const ari = typeof row.id === 'string' ? row.id.trim() : undefined;
  if (!ari) return issueId;
  // Match the whole requested ARI, including site and resource type. Both IDs must agree.
  const fromAri = issueByAri.get(ari);
  return issueId && issueId !== fromAri ? undefined : fromAri;
}

export async function findRespondersViaGraph(
  cloudId: string,
  issueIds: string[],
): Promise<GraphAssignee[]> {
  const ids = [...new Set(issueIds)].slice(0, MAX_GRAPH_ISSUES);
  if (!cloudId || !ids.length) return [];

  const issueByAri = new Map(ids.map((id) => [`ari:cloud:jira:${cloudId}:issue/${id}`, id]));
  const idSet = new Set(ids);

  try {
    const res = await api.asUser().requestTeamworkGraph(ISSUE_ASSIGNEES_QUERY, { ids: [...issueByAri.keys()] });
    if (!res.ok) {
      console.warn('FireDrill Graph responders: HTTP', res.status);
      return [];
    }

    const body = (await res.json()) as AssigneeResponse;
    const rows = body.data?.objects ?? [];
    const byIssue = new Map<string, GraphAssignee | null>();
    // A partial or reordered response cannot identify an issue by position.
    for (const row of rows) {
      if (!row) continue;
      const issueId = issueIdFromRow(row, issueByAri);
      if (!issueId || !idSet.has(issueId)) continue;
      const person = row.data?.assignee;
      if (typeof person?.accountId !== 'string' || !person.accountId.trim()) continue;
      if (typeof person.name !== 'string' || !person.name.trim()) continue;
      const previous = byIssue.get(issueId);
      if (previous === undefined) {
        byIssue.set(issueId, { issueId, accountId: person.accountId, displayName: person.name });
      } else if (previous && previous.accountId !== person.accountId) {
        // Conflicting rows leave this issue to Jira, even if a third row follows.
        byIssue.set(issueId, null);
      }
    }
    const assignees = [...byIssue.values()].filter((person) => person !== null);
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
