# FireDrill over MCP: connect and verify

FireDrill exposes four **read-only** tools through `rovo:mcp`, so a coding agent (Claude Code, Cursor, any MCP client) can check incident history before it touches a service. This page is the connection guide and the record of the live verification.

## Rehearse FireDrill in Claude Code (FD-035)

**Verified 12 Dec 2026.** On the Judge test installation, Claude Code 2.1.346 listed only the
four read-only tools below. All eight calls passed. Five independent searches for
`RedisTimeoutError checkout-api` returned `INC-204` first at 86%, with `DRILL-101`.
The runbook returned `RB-checkout step 4`. Both responder tools agreed on 2 of 5 drilled.
The [redacted terminal report](evidence/fd-004-mcp.png) shows the live results.
A local test driver supplied the tool inputs to the authenticated client. This checked the
MCP calls without asking a language model to choose a tool.

Run `npm test -- test/actions/mcp.test.ts` for a separate offline check of the four handlers
with local data.

### Connect the Judge installation

1. Use a free developer site with **only synthetic data**. In FireDrill, load the demo drills.
   Open **Settings → MCP server for coding agents** and copy the URL. Confirm its UUID matches
   the Judge app in [editions.json](../editions.json). Local preview has a placeholder URL.
2. In [Atlassian Administration](https://admin.atlassian.com/), a site admin expands **Apps → Sites**
   in the sidebar and selects the test site. Under **Connected apps**, find **FireDrill** and
   select **View app details → Tools**. Enable external access for the four tools below on that
   installation. FireDrill displays its server URL even when external access is off.
   [Atlassian setup guide](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/)
3. From the project directory, replace the quoted placeholder with the copied URL and run
   `claude mcp add --transport http firedrill "<copied URL>"`. Start Claude Code in the same
   directory. Use `/mcp` to authenticate, choose the developer site and review the consent screen.
   [Claude Code MCP guide](https://code.claude.com/docs/en/mcp)

   On a remote terminal, run `claude mcp login firedrill --no-browser` if your CLI supports it.
   Open the printed Atlassian sign-in link in the browser profile where you can open FireDrill
   in Jira. If the site selector is empty, check that this account can open FireDrill in the
   test project and verify step 2 on that same site. No change to **App URLs** is needed.
   If the browser cannot reach localhost after consent, copy the full address, including the
   query string after `/callback?`, into the waiting login prompt only. Keep it out of chat,
   screenshots and logs.
   If login times out, start a new login and use the new link. Run `claude mcp get firedrill`
   to check the connection.
4. Inspect FireDrill's tools in `/mcp`. Expect exactly the four below. If either
   `get-incident-details` or `save-drill-scenario` appears, stop and check the installation.

**Using another email?** Ask the site admin to [invite that account](https://support.atlassian.com/user-management/docs/invite-a-user/)
to Jira on the test site and grant it project access. Confirm FireDrill opens in that account
before starting OAuth.

**Checking deployment access without the CLI?** Open [My apps](https://developer.atlassian.com/console/myapps/),
select FireDrill and check **App ID** against the Judge entry in [editions.json](../editions.json).
Check **Your role** on Overview and the environment under [Monitor → Installations](https://developer.atlassian.com/platform/forge/view-app-installations/).
For development deployment, the app admin can [add a Forge contributor](https://developer.atlassian.com/platform/forge/manage-app-contributors/)
with the Developer role. This step is separate from MCP sign-in.

### Verify the calls

Ask Claude to call each named FireDrill tool with the input shown. Inspect the tool calls and
their returned text and JSON. A response from the model alone does not establish that a tool ran.

| Tool | Input | Expected with the original demo data |
|---|---|---|
| `match-past-incident` | `symptom` = `RedisTimeoutError checkout-api` | Checkout retry storm first, warning about restarting the primary DB, then the `RETRY_JITTER=true` fix and a drill ID |
| `get-verified-runbook` | `serviceName` = `checkout-api` | Retry jitter, the known trap and the checkout runbook reference |
| `find-service-responders` | `serviceName` = `checkout-api` | Five demo responders in alphabetical order, two marked drilled |
| `get-service-readiness` | `serviceName` = `checkout-api` | Two of five drilled in the last 90 days, with the same responders and the published drill |
| `check-change-risk` | `serviceName` = `checkout-api`, `changedPaths` = `src/redis/client.ts`, `diffSummary` = `reduce retry backoff and remove jitter` | `HIGH` risk with matching past incident, `RETRY_JITTER` guardrail, known trap, readiness count, and recommended drill ID |

The two roster tools use the same Readiness calculation as the project page. They count unique assignees from up to 50 incidents per service among the 500 most recently resolved incidents visible to you on the site. This can exclude older responders. When a service has multiple recorded fixes, match the symptoms to the cited source. The JSON `verifiedSteps` field can contain independent remedies.

Run the matcher **five times** with the exact symptom above. Confirm a fresh tool call each time.
Compare the top incident and drill IDs with [the seed data](../src/demo/incidents.json). Additional
incidents can change the score. If the tools are missing, check the selected site, app UUID,
admin setting and sign-in before retrying.

Record the site, edition, date, four tool results, and number of successful matches in the
[handoff](../HANDOFF.md). Capture a redacted screenshot for FD-004 and FD-055. Update
[V9](BLUEPRINT.md#30-day-1-verification-list) after live verification. Keep tokens,
account IDs and real incident text out of the evidence.

