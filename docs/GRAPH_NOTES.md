# Teamwork Graph responder check (FD-004 / FD-023)

**V7 is open.** The query below is implemented in `c5724d9` and tested with mocked responses.
A signed-in user still needs to retrieve at least one assignee through the deployed Forge resolver.
A responder shown in Readiness can come from Jira REST or demo data, so the screen alone cannot prove V7.

## How the lookup works

1. [Jira](../src/services/jira.ts) searches for up to 50 resolved incidents with the requested
   component. The search uses the configured label and includes the issue type only when it exists.
   Resolved issues without a component are added when a published drill made from them names the service.
2. [The responder service](../src/services/incidents.ts) uses numeric issue IDs from those results.
   It skips Graph without a cloud ID, a user flow or usable issue IDs. Live Mode never calls Graph.
3. [The Graph client](../src/services/graph.ts) looks up the first 15 distinct IDs in one
   `api.asUser().requestTeamworkGraph(query, variables)` call. For each issue without a usable
   Graph assignee, the service uses the assignee from the same Jira search. This covers partial
   errors, unavailable Graph and issues beyond the batch limit.
4. Responders are deduplicated by account ID. Demo mode also includes the seeded roster.
   Real responders must come from the visible, resolved issues for that component. SQL incident
   memory alone cannot add names to Readiness.

## Query to verify

For one issue, the generated operation is equivalent to the following. Additional issues add
aliases `issue1`, `issue2`, etc. and their corresponding variables.

```graphql
query FireDrill_issueAssignees($id0: ID!) {
  issue0: jiraWorkItem(id: $id0) {
    assignee {
      ... on AtlassianUser {
        accountId
        name
      }
    }
  }
}
```

The `id0` variable is `ari:cloud:jira:<cloudId>:issue/<numericIssueId>`.
The existing manifest declares `read:graph:issue:jira` and `read:graph:user:atlassian` in
both editions. The minimum scopes and exact response shape still need live confirmation.

Checked through Forge MCP on 12 Dec 2026 against Atlassian's [direct object queries](https://developer.atlassian.com/platform/teamwork-graph/direct-object-querying/),
[Jira work item](https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/JiraWorkItem/),
[Atlassian user](https://developer.atlassian.com/platform/teamwork-graph/api-reference/object-types/AtlassianUser/),
[Graph scopes](https://developer.atlassian.com/platform/teamwork-graph/scopes/) and
[Forge backend example](https://developer.atlassian.com/platform/forge/call-the-teamwork-graph-api/).

## Live check on the Judge developer site

1. Run `npm test -- test/services/graph-responders.test.ts` locally. With a Forge account that
   has access to the Judge app, run `npm run deploy:judge` for development. Confirm the
   development installation on the team's free developer site is running that build.
2. Choose a component matching a published drill's service. Use a synthetic incident visible
   to the tester, assign it to a consenting test user, and move it to Done. Confirm the label
   matches Settings. Prefer a service with just one matching incident to isolate the test.
3. Reload the FireDrill project page and open Readiness. Expand that service and compare the
   displayed responder with the assignee. Check `forge logs -e development` for the same invocation.
4. Find **FireDrill Graph responders**. For a single matching issue, look for `issues: 1`,
   `responders: 1`, `errors: 0`. The counts are logged before REST and demo results are merged.
   Zero responders, an HTTP warning or a request failure leaves V7 open. If there is no entry,
   check the selected installation, component, issue visibility, resolution and cloud ID.
5. If the query fails, check the single-issue operation in the site's Teamwork Graph explorer.
   Verify the argument type and assignee fragment against that site's schema. Test the deployed
   resolver again after any change. Avoid logging response bodies or personal data.
6. Record the date, deployed version, confirmed query, scopes and redacted counts here.
   Update [V7](BLUEPRINT.md#30-day-1-verification-list) and the [board](STATUS.md).

## Separate MCP check for FD-004

On 12 Dec 2026, Claude Code 2.1.346 authenticated to the Judge MCP endpoint and listed
exactly four tools. The [redacted terminal report](evidence/fd-004-mcp.png) shows the tool list
and [eight live calls](MCP.md#rehearse-firedrill-in-claude-code-fd-035). Both responder
tools returned the five demo responders. This verifies V9. V7 still requires resolver logs
showing a real Graph result from a synthetic Jira issue on the development build.
