# Teamwork Graph responder check (FD-004 / FD-023)

**V7 is verified live (13 Dec 2026).** On `one-atlas-lyot.atlassian.net` (`development` **`v3.5.0`**),
a signed-in user retrieved a real responder through `api.asUser().requestTeamworkGraph(...)` with
zero GraphQL errors across five consecutive invocations:

```text
FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }
```

## Why the initial query failed and what works live

- The draft query in `c5724d9` called root field `jiraWorkItem(id: $id0)` directly on `Query`.
  Live against `/graphql/twg`, Atlassian rejected it with:
  `Validation error (FieldUndefined@[jiraWorkItem]) : Field 'jiraWorkItem' in type 'Query' is undefined`.
- Schema introspection on `/graphql/twg` showed that batch direct-object lookups use root field
  **`objects(ids: [ID!]!)`**, which returns `ObjectResult { id data }` where `data` is the
  `CypherQueryResultData` union containing `JiraWorkItem` (`issueId`, `assignee: User` with
  `... on AtlassianUser { accountId name }`).

## How the lookup works

1. [Jira](../src/services/jira.ts) searches for up to 50 resolved incidents with the requested
   component. The search uses the configured label and includes the issue type only when it exists.
   [Jira filters the issue type list by project access](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-types/#api-rest-api-3-issuetype-get).
   FireDrill reuses that list only within the same installation, [Forge invocation](https://developer.atlassian.com/platform/forge/runtime-reference/app-context-api/)
   and authentication mode. With no invocation ID it reads Jira again.
   For issues without a component, the highest numbered published drill for each source supplies the service.
2. [The responder service](../src/services/incidents.ts) uses numeric issue IDs from those results.
   It skips Graph without a cloud ID, a user flow or usable issue IDs. Live Mode never calls Graph.
3. [The Graph client](../src/services/graph.ts) looks up the first 15 distinct ARIs in one static
   `api.asUser().requestTeamworkGraph(query, { ids })` call. A row needs a requested issue ID
   or the full requested issue ARI. When both are present they must agree. Missing identifiers,
   an unmatched ARI or conflicting assignees leave the issue with its Jira assignee. The client
   never guesses from row order. Other identified rows still contribute.
4. Responders are deduplicated by account ID. Demo mode also includes the seeded roster.
   Real responders must come from the visible, resolved issues for that component. SQL incident
   memory alone cannot add names to Readiness.

## Confirmed live query

```graphql
query FireDrill_issueAssignees($ids: [ID!]!) {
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
}
```

- **Variable:** `ids` is an array of `ari:cloud:jira:<cloudId>:issue/<numericIssueId>` strings (max 15).
- **Confirmed scopes (both editions):** `read:graph:issue:jira` and `read:graph:user:atlassian`.
- **Verified live run (13 Dec 2026):**
  - **Site:** `one-atlas-lyot.atlassian.net` (`PLAT-33510`, synthetic resolved Bug labelled `incident`, assigned to the signed-in tester, linked via published drill `DRILL-104` for `search-api`).
  - **Deployed version:** Judge `development` `v3.5.0` (Runs on Atlassian eligible).
  - **Redacted counts from `forge logs -e development`:** `issues: 1, responders: 1, errors: 0` (5/5 invocations, logged before REST and demo merge).

## Separate MCP check for FD-004

On 12 Dec 2026, Claude Code 2.1.346 authenticated to the Judge MCP endpoint and listed
exactly four tools. The [redacted terminal report](evidence/fd-004-mcp.png) shows the tool list
and [eight live calls](MCP.md#rehearse-firedrill-in-claude-code-fd-035). Both responder
tools returned the five demo responders. This verifies V9.
