# FireDrill — Developer & Judge Site Setup Notes (V13)

Practical steps to prepare a fresh Atlassian Cloud site (including `go.atlassian.com/cloud-dev` or a Forge demo site) to test every FireDrill feature: War Room, Live Mode, Turn into drill, Teamwork Graph, Confluence, and external MCP.

## 1. Provision a free developer site

Two options (both come with Jira Cloud and Confluence Cloud, and make you site admin):

- **Web (`go.atlassian.com/cloud-dev`):** Sign in with your Atlassian account and choose a unique site name (`https://<name>.atlassian.net`).
- **Forge CLI (90-day demo site, verified 13 Dec 2026 on `one-atlas-lyot.atlassian.net`):**
  ```powershell
  forge site provision
  ```
  *(On Windows, run `forge` only from standard PowerShell or cmd — never Git Bash, which breaks Forge credential locking.)*

## 2. Install FireDrill

- **Judges (install link):** Open the Judge production shareable install link while signed in as a **site admin**, and install FireDrill into **Jira** (and optionally **Confluence** for postmortem/runbook reading).
- **Teammates (development build)** need Developer contributor access to the Judge app. On Windows use PowerShell or cmd. Running the deploy script from Git Bash can remove the Forge login. The example targets the shared `development` environment explicitly. Otherwise [Forge uses your default development environment](https://developer.atlassian.com/platform/forge/environments-and-versions/), which can differ between teammates.
  ```powershell
  npm run deploy:judge -- -e development
  forge install --site <your-site>.atlassian.net -p Jira -e development
  forge install --site <your-site>.atlassian.net -p Confluence -e development
  ```
- **Scopes granted (Judge edition, 10 total; verified in V11):**
  `read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`, `report:personal-data`, `read:graph:issue:jira`, `read:graph:user:atlassian`, `read:confluence-content.summary`, `read:confluence-content.all`, `search:confluence`.
  *(The free Marketplace edition omits the 3 Confluence scopes: 7 scopes total, including Teamwork Graph and `report:personal-data`.)*

## 3. Rovo: not needed (removed 14 Dec, FD-059)

- FireDrill no longer has a Rovo agent or skill. **Turn into drill** builds the draft inside the app with fixed rules, so it works
  on sites without Rovo. Nothing to enable.
- The MCP server is still declared with Forge's `rovo:mcp` module. Whether a site needs Rovo turned on for external MCP is
  **not yet verified**; check it on a site without Rovo before the 16 Dec review (see `HANDOFF.md`).

## 4. Teamwork Graph (`V7`)

- **No separate admin toggle required on Jira Cloud:** Once the app is installed with `read:graph:issue:jira` and `read:graph:user:atlassian`, FireDrill automatically queries Atlassian's `/graphql/twg` endpoint **as the signed-in user** (`api.asUser().requestTeamworkGraph`) using batch `objects(ids: [ID!]!)` whenever Readiness or Debrief loads responders for resolved incidents (verified live 13 Dec 2026 on `one-atlas-lyot.atlassian.net`: `issues: 1, responders: 1, errors: 0`).
- **Fallback:** If a site has no resolved incidents yet, or Graph returns partial errors, FireDrill falls back per issue to the permission-filtered Jira REST search and (when demo mode is on) demo responders.

## 5. Incident detection on sites without an `Incident` issue type

- Most fresh Jira Software sites only ship `Epic`, `Task`, `Story`, `Bug`, `Subtask` (no `Incident` issue type).
- FireDrill detects this automatically (Settings shows `Incident` with a **`not on this site`** badge) and falls back to any issue carrying the **`incident`** label (configurable in Settings).
- **Important for Live Mode:** Add the `incident` label **before clicking Create** so the `avi:jira:created:issue` trigger sees it immediately.

## 6. External MCP for coding agents (Claude Code, Cursor)

External MCP access is **off by default** on every site for security:

1. Sign in as a **site or organization admin** and open **Atlassian Administration** → **Apps** → **Sites** → **`<your-site>`** → **Connected apps**.
2. Select **FireDrill** and turn on **Expose tools via external MCP endpoint**.
3. Enable all four read-only tools (`match-past-incident`, `get-verified-runbook`, `find-service-responders`, `get-service-readiness`).
4. Copy the MCP URL from FireDrill's **Settings** tab (`https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`) and connect your coding agent over OAuth 2.1. Full step-by-step instructions are in [MCP.md](MCP.md).

## 7. Two-user checks on a developer site (FD-025 and FD-033)

Follow the [Judge access and concurrent-save checklist](qa/INCIDENT_ACCESS.md) on the upgraded developer site.
When the projects use different issue types, compare the Settings choices against each person's Jira access.

For the replacement check, use a separate synthetic source with no component and a distinctive service
in its `Services:` line. Publish the first drill. Change the service in Jira and choose **Turn into drill**
again. Check the new service in Preview. Incident matches should retain the earlier service and drill ID
until publication, then switch together. Clearing the wrong move or fix in Jira should block the next draft
unless the linked postmortem still supplies it.
