import api from '@forge/api';
import { isJudgeEdition } from './editionFlags';

export interface GraphResponder {
  accountId: string;
  displayName: string;
  isDemo: boolean;
}

export interface GraphLinkedPage {
  id: string;
  title: string;
  url?: string;
}

// Teamwork Graph reads MUST run as the signed-in user (never in triggers).
// Returns [] gracefully on any error so callers fall back to Jira/Confluence REST.

const ISSUE_ASSIGNEE_QUERY = `
  query FireDrillIssueAssignees($issueAri: ID!) {
    graphStore {
      jiraIssueHasAssignee(id: $issueAri, first: 20) {
        edges {
          node {
            ... on AtlassianAccountUser {
              accountId
              name
            }
          }
        }
      }
    }
  }
`;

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
  issueAris: string[],
): Promise<GraphResponder[]> {
  if (issueAris.length === 0) return [];

  const seen = new Set<string>();
  const responders: GraphResponder[] = [];

  for (const issueAri of issueAris.slice(0, 15)) {
    try {
      const res = await api
        .asUser()
        .requestTeamworkGraph(ISSUE_ASSIGNEE_QUERY, { issueAri });
      if (!res.ok) continue;
      const body = (await res.json()) as {
        data?: {
          graphStore?: {
            jiraIssueHasAssignee?: {
              edges?: { node?: { accountId?: string; name?: string } }[];
            };
          };
        };
      };
      const edges = body.data?.graphStore?.jiraIssueHasAssignee?.edges ?? [];
      for (const edge of edges) {
        const accountId = edge.node?.accountId;
        const displayName = edge.node?.name;
        if (accountId && displayName && !seen.has(accountId)) {
          seen.add(accountId);
          responders.push({ accountId, displayName, isDemo: false });
        }
      }
    } catch (err) {
      console.warn('Teamwork Graph responder lookup failed (falling back):', err);
      return responders;
    }
  }

  return responders;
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
