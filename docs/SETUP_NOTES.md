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
- The MCP server is still declared with Forge's `rovo:mcp` module. **Verified live 15 Dec 2026 (Pravardhan) on a site without a Rovo entitlement (`pravardhan26.atlassian.net`, Judge `development` `v3.8.0`):** `Atlassian apps` had no Rovo / Rovo Dev app (`Active Rovo users: 0`), Atlassian Admin allowed enabling **Expose tools to MCP-compatible apps** with no Rovo license gate, and an OAuth 2.1 MCP client (`mcp-remote` auth + Streamable HTTP `2025-03-26`) listed only the 4 read-only tools and passed 8/8 calls (5/5 `match-past-incident` → `INC-204` at 86% with `DRILL-101` and `(runbook RB-checkout step 4)`, `get-verified-runbook` → `RB-checkout step 4`, `find-service-responders` & `get-service-readiness` → `2 of 5 drilled`). External MCP does **not** require a Rovo entitlement.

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
3. Enable all five read-only tools (`match-past-incident`, `check-change-risk`, `get-verified-runbook`, `find-service-responders`, `get-service-readiness`).
4. Copy the MCP URL from FireDrill's **Settings** tab (`https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`) and connect your coding agent over OAuth 2.1. Full step-by-step instructions are in [MCP.md](MCP.md).

## 7. Two-user checks on a developer site (FD-025 and FD-033)

Follow the [Judge access and concurrent-save checklist](qa/INCIDENT_ACCESS.md) on the upgraded developer site.
When the projects use different issue types, compare the Settings choices against each person's Jira access.

For the replacement check, use a separate synthetic source with no component and a distinctive service
in its `Services:` line. Publish the first drill. Change the service in Jira and choose **Turn into drill**
again. Check the new service in Preview. Incident matches should retain the earlier service and drill ID
until publication, then switch together. Clearing the wrong move or fix in Jira should block the next draft
unless the linked postmortem still supplies it.

## 8. Forge lint without a login (checked 15 Dec 2026, `@forge/lint` 6.4.2 = Forge CLI 16.1.0)

`node scripts/forge-lint-local.mjs` runs Forge's 16 client-side linters, including the scope check, on every
file in `src` against the generated `manifest.yml` (build the edition and the UI first; install
`@forge/lint` globally). No Atlassian login is needed; the scope check needs internet access.

- **Why a script:** `@forge/lint`'s `lint()` keeps only `.ts` files listed in tsconfig's `include`. Ours lists
  folders (`src`, `test`), so it skips every TypeScript file and checks only the manifest. The script calls
  the same linters on each file. `forge lint` uses the same function, so it may be skipping our code too.
- **Judge edition:** 0 errors, 0 warnings. A handler pointing at a missing export and a misspelled scope are
  both caught, so the run is live.
- **FD-060 update.** `npm run lint:forge` checked 27 files with 16 linters for each generated edition.
  Both passed with zero errors and warnings. The Marketplace transport is a generated stub. The Judge transport
  calls Confluence using the existing permissions. Authenticated deployment remains a separate release check.
- **Historical finding before FD-060, Marketplace edition (1 error).** `src/services/confluence.ts` calls `GET /wiki/rest/api/content/search`,
  which needs `search:confluence`, a scope this edition leaves out on purpose. At runtime the call never
  happens (`isJudgeEdition()` returns first), but the check reads the code, not the flag. It was in the code
  when Marketplace `v2.0.0` deployed. If a future `forge lint` or `forge deploy` reads our files and blocks on
  it, the team decides between a build step that swaps in a stub `confluence.ts` for the Marketplace edition
  and asking Atlassian to accept the guarded call.
