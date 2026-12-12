import api from '@forge/api';
import { isJudgeEdition } from './editionFlags';

interface GraphAssignee {
  issueId: string;
  accountId: string;
  displayName: string;
}

export interface GraphLinkedPage {
  id: string;
  title: string;
  url?: string;
}

// Teamwork Graph reads MUST run as the signed-in user (never in triggers).
// Returns [] gracefully on any error so callers fall back to Jira/Confluence REST.

const MAX_GRAPH_ISSUES = 15;

interface AssigneeResponse {
  data?: Record<string, { assignee?: { accountId?: string; name?: string } | null } | null>;
  errors?: unknown[];
}

const LINKED_PAGES_QUERY = `
  query FireDrillLinkedPages($issueAri: ID!) {
    graphStore {
      jiraIssueLinkedToConfluencePage(id: $issueAri, first: 10) {
        edges {
          node {
            ... on ConfluencePage {
              id
              title
            }
          }
        }
      }
    }
  }
`;

export async function findRespondersViaGraph(
  cloudId: string,
  issueIds: string[],
): Promise<GraphAssignee[]> {
  const ids = [...new Set(issueIds)].slice(0, MAX_GRAPH_ISSUES);
  if (!cloudId || !ids.length) return [];

  // Batch direct object lookups. Only array indexes enter the query text.
  const variables: Record<string, string> = {};
  const parameters = ids.map((id, i) => {
    variables[`id${i}`] = `ari:cloud:jira:${cloudId}:issue/${id}`;
    return `$id${i}: ID!`;
  });
  const fields = ids.map((_, i) => `
    issue${i}: jiraWorkItem(id: $id${i}) {
      assignee { ... on AtlassianUser { accountId name } }
    }`);
  const query = `query FireDrill_issueAssignees(${parameters.join(', ')}) {
    ${fields.join('\n')}
  }`;

  try {
    const res = await api.asUser().requestTeamworkGraph(query, variables);
    if (!res.ok) {
      console.warn('FireDrill Graph responders: HTTP', res.status);
      return [];
    }

    const body = (await res.json()) as AssigneeResponse;
    const assignees: GraphAssignee[] = [];
    // GraphQL may return valid siblings alongside errors for individual fields.
    for (const [i, issueId] of ids.entries()) {
      const person = body.data?.[`issue${i}`]?.assignee;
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

export async function findLinkedPagesViaGraph(
  issueAri: string,
): Promise<GraphLinkedPage[]> {
  if (!isJudgeEdition() || !issueAri) return [];

  try {
    const res = await api
      .asUser()
      .requestTeamworkGraph(LINKED_PAGES_QUERY, { issueAri });
    if (!res.ok) return [];
    const body = (await res.json()) as {
      data?: {
        graphStore?: {
          jiraIssueLinkedToConfluencePage?: {
            edges?: { node?: { id?: string; title?: string } }[];
          };
        };
      };
    };
    const edges =
      body.data?.graphStore?.jiraIssueLinkedToConfluencePage?.edges ?? [];
    return edges
      .map((e) => e.node)
      .filter((n): n is { id: string; title: string } => Boolean(n?.id && n?.title));
  } catch (err) {
    console.warn('Teamwork Graph linked page lookup failed (falling back):', err);
    return [];
  }
}
