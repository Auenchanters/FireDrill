# FireDrill

**A flight simulator for on-call engineers, inside Jira.** FireDrill turns a team's past incidents and runbooks
into playable outage drills, and brings the verified fix back the moment a similar outage happens again:
in Jira, in Rovo chat, and inside the developer's coding agent (MCP).

Atlassian Forge app for **Codegeist 2026**, category *Apps for Software Teams*. The full design is
[docs/BLUEPRINT.md](docs/BLUEPRINT.md).

## Judge walkthrough

Use a free Jira developer site with synthetic data and the Judge edition installed. Open
**FireDrill War Room** in a project. Both examples use the default 60% Live Mode threshold.
Create each Bug with the label `incident` **before clicking Create**. Adding the label later
doesn't fire the issue-created trigger. No Incident issue type or Jira component is required.

### Try the demo drills

Choose **Try the demo drills** and play **Checkout latency +400%**.

1. Restart the primary database. Watch orders-api and billing-worker turn red on the Blast
   Map. Inspect the Redis connection pool, then set `RETRY_JITTER=true`. Expect 55/100.
2. Choose **Replay drill**, check the checkout-api dashboards, ask who knows this service,
   then set the same flag. Expect 100/100.

Create a labelled Bug with this summary and an empty description.

**Checkout summary** `RedisTimeoutError on checkout-api`

Look for one FireDrill comment naming the checkout retry storm, warning about restarting the
primary database and recommending `RETRY_JITTER=true`. It should include the drill ID.

### Turn your own incident into a drill

This path needs Rovo. It also works without demo data. To test it in isolation, choose
**Use my own incidents** on a fresh installation. Create a labelled Bug with these fields.

**Search summary** `Search results empty after index rebuild`

**Search description**

```text
What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes. The indexer logged EmptyIndexError. Error rate stayed 0% because empty results are valid responses.
Wrong move: On-call restarted search-api twice; the index was still empty and the restart dropped the query cache.
Verified fix: Point the search alias back to the previous index (products_v41), then re-run the rebuild with validation on.
Services: search-api depends on search-index and product-db.
```

1. Move this issue to **Done**. Note its Jira key.
2. In **Drill Library → + New drill from an incident**, find that key, choose **Turn into drill**
   and send the suggested prompt to FireDrill Incident Coach.
3. Once Rovo saves the draft, click **Refresh** in the Library. Check the source key and
   choose **Preview**. Return to the Library, **Publish** the drill and **Play** it to the
   end. Note the drill ID.
4. Create a second Bug with the `incident` label, this summary and an empty description.

**Search follow-up** `search-api: Search results empty after index rebuild (EmptyIndexError)`

Check for one FireDrill comment on the second Bug. It should name the first Bug's key and the
new drill ID, warn about restarting search-api and suggest switching back to `products_v41`.

## Start here (every teammate)

1. Install Node.js 22 LTS or 24 LTS, Git, and your coding agent (Claude Code, Antigravity, Cursor...).
2. Clone and install:
   ```
   git clone https://github.com/Auenchanters/FireDrill.git
   cd FireDrill
   npm install
   npm test
   ```
3. Open your agent in the repo folder and type `/pickup` (Claude Code) or
   "follow the Pickup protocol in AGENTS.md" (any other agent).
4. Forge setup when your ticket needs it: BLUEPRINT section 22 (Forge CLI, API token, your own free
   developer site at go.atlassian.com/cloud-dev, Forge MCP for your agent).

## How we build: the relay

One teammate builds until their AI usage runs low, then hands off; the next teammate pulls and carries on.

| File | What it is |
|---|---|
| [HANDOFF.md](HANDOFF.md) | The baton: where things stand and the exact next steps. Read it first. |
| [docs/STATUS.md](docs/STATUS.md) | Ticket board (FD-###): who is doing what, what is done. |
| [AGENTS.md](AGENTS.md) | Rules for every coding agent, plus the Pickup and Handoff protocols. |
| [CLAUDE.md](CLAUDE.md) | Claude Code entry point: loads AGENTS.md and HANDOFF.md, explains the usage guard. |

- **Starting:** `git pull`, then `/pickup`.
- **Stopping:** `/handoff` (or "follow the Handoff protocol in AGENTS.md"). It rewrites HANDOFF.md, updates the
  board, runs the tests, commits and pushes to `main`.
- **Automatic handoff in Claude Code (terminal):** the project status line shows your 5-hour and weekly usage.
  When either reaches **95%**, a hook tells Claude to stop new work and run the handoff. In the Claude desktop
  app Claude checks usage with its own tool instead. Other agents can't see usage: say "handoff" yourself
  when you're close to your limit.

## Scripts

| Command | Does |
|---|---|
| `npm test` | Unit tests (vitest) |
| `npm run typecheck` | TypeScript check, no output files |
| `npm run build:judge` | Generates `manifest.yml` + edition flag for the judge edition (day-to-day) |
| `npm run build:marketplace` | Same for the free Jira-only Marketplace edition |
| `npm run deploy:judge` | Build Judge → test → typecheck → UI build → Forge lint → deploy to the configured default environment |
| `npm run deploy:marketplace` | Run the same checks for Marketplace and deploy that app to production |

`manifest.yml` is generated and gitignored: edit `manifest.template.yml`, then run a `build:*` script.
Both deploy commands regenerate the app ID and runtime flag before running checks. A failed step
stops the chain. Check the Judge environment with `forge settings list` before deploying.
To test switching editions offline, run `npm test -- test/tooling/deploy-editions.test.mjs`.

## Rehearse FireDrill in Claude Code (FD-035)

**Verified 12 Dec 2026.** On the Judge test installation, Claude Code 2.1.346 listed only the
four read-only tools below. All eight calls passed. Five independent searches for
`RedisTimeoutError checkout-api` returned `INC-204` first at 86%, with `DRILL-101`.
The runbook returned `RB-checkout step 4`. Both responder tools agreed on 2 of 5 drilled.
The [redacted terminal report](docs/evidence/fd-004-mcp.png) shows the live results.
A local test driver supplied the tool inputs to the authenticated client. This checked the
MCP calls without asking a language model to choose a tool.

Run `npm test -- test/actions/mcp.test.ts` for a separate offline check of the four handlers
with local data.

### Connect the Judge installation

1. Use a free developer site with **only synthetic data**. In FireDrill, load the demo drills.
   Open **Settings → MCP server for coding agents** and copy the URL. Confirm its UUID matches
   the Judge app in [editions.json](editions.json). Local preview has a placeholder URL.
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
   in Jira. If the site selector is empty, check that this account can open the War Room in the
   test project and verify step 2 on that same site. No change to **App URLs** is needed.
   If the browser cannot reach localhost after consent, copy the full address, including the
   query string after `/callback?`, into the waiting login prompt only. Keep it out of chat,
   screenshots and logs.
   If login times out, start a new login and use the new link. Run `claude mcp get firedrill`
   to check the connection.
4. Inspect FireDrill's tools in `/mcp`. Expect exactly the four below. If either
   `get-incident-details` or `save-drill-scenario` appears, stop and check the installation.

**Using another email?** Ask the site admin to [invite that account](https://support.atlassian.com/user-management/docs/invite-a-user/)
to Jira on the test site and grant it project access. Confirm the War Room opens in that account
before starting OAuth.

**Checking deployment access without the CLI?** Open [My apps](https://developer.atlassian.com/console/myapps/),
select FireDrill and check **App ID** against the Judge entry in [editions.json](editions.json).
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

Run the matcher **five times** with the exact symptom above. Confirm a fresh tool call each time.
Compare the top incident and drill IDs with [the seed data](src/demo/incidents.json). Additional
incidents can change the score. If the tools are missing, check the selected site, app UUID,
admin setting and sign-in before retrying.

Record the site, edition, date, four tool results, and number of successful matches in the
[handoff](HANDOFF.md). Capture a redacted screenshot for FD-004 and FD-055. Update
[V9](docs/BLUEPRINT.md#30-day-1-verification-list) after live verification. Keep tokens,
account IDs and real incident text out of the evidence.

## Layout

```
docs/BLUEPRINT.md        single source of truth for what we build
src/shared/              pure TypeScript: types (frozen), engine, score, validator, matcher, readiness
src/services/            Forge-facing data access (SQL, Jira, Confluence, Teamwork Graph)
src/actions/             Rovo + MCP actions          src/resolvers/   screen backends
src/triggers/            live-mode Jira trigger      src/demo/        demo drills, incidents, responders
static/main-ui/          React + Vite + Atlaskit UI  skills/          Rovo skill (SKILL.md)
scripts/                 build-manifest.mjs          test/            vitest
.claude/                 team Claude Code tooling: status line, usage guard hook, /pickup and /handoff skills
```

Folders appear as their tickets land (BLUEPRINT section 5 has the full tree).
