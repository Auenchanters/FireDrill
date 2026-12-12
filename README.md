<div align="center">

<img src="docs/listing/logo-144.png" alt="FireDrill logo" width="96" height="96">

# FireDrill

### Practise real outages inside Jira before 2 AM, and get the verified fix the moment one happens again.

[![Codegeist 2026](https://img.shields.io/badge/Codegeist_2026-Apps_for_Software_Teams-0052CC?logo=atlassian&logoColor=white)](https://codegeist2026.devpost.com/)
[![Atlassian Forge](https://img.shields.io/badge/Atlassian_Forge-Runs_on_Atlassian-0052CC?logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![Rovo agent + skill](https://img.shields.io/badge/Rovo-agent_%2B_skill-6554C0)](#four-ways-in-one-brain)
[![MCP server](https://img.shields.io/badge/MCP-4_read--only_tools-111827)](docs/MCP.md)
[![Teamwork Graph](https://img.shields.io/badge/Teamwork_Graph-consumer-00875A)](docs/GRAPH_NOTES.md)
<br>
[![CI](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml/badge.svg)](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml)
[![tests](https://img.shields.io/badge/tests-154_passing-3FB950)](test/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-UI-61DAFB?logo=react&logoColor=black)](static/main-ui/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**FireDrill is a flight simulator for on-call engineers, built into Jira.** It turns a team's own past incidents and runbooks into playable outage drills, then brings the verified fix back the moment a similar outage happens again: in Jira, in Rovo chat, and inside the developer's coding agent over MCP.

<img src="docs/listing/banner-1120x548.png" alt="FireDrill: incident drills for Jira" width="820">

</div>

---

## Table of contents

- [The problem](#the-problem)
- [What FireDrill does](#what-firedrill-does)
- [Verified results](#verified-results)
- [Screenshots](#screenshots)
- [Four ways in, one brain](#four-ways-in-one-brain)
- [Why it is different](#why-it-is-different)
- [Judge walkthrough](#judge-walkthrough)
- [Quickstart for developers](#quickstart-for-developers)
- [Testing and quality](#testing-and-quality)
- [Security and privacy](#security-and-privacy)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Team and license](#team-and-license)

---

## The problem

Teams write postmortems and runbooks that nobody reads until production is down. At 2 AM an on-call engineer guesses (restart the database, flush the cache), and a five-minute glitch becomes a two-hour outage. Last October's fix sits on a page nobody remembers.

The cost is real. In Uptime Institute's *Annual outage analysis 2026*, 57% of operators said their most recent major outage cost more than $100,000, and **failure to follow established procedures is the leading driver of human-error outages** ([sources](docs/IMPACT.md)). Google SRE has a name for the cure: *Disaster Role Playing*, or "Wheel of Misfortune". FireDrill makes that practice playable inside the tool where incidents already live.

## What FireDrill does

| | Feature | What happens | Where |
|---|---|---|---|
| 🔥 | **Playable drills** | A branching outage: an alert, three steps, three or four choices per step. Diagnostic moves cost time and reveal clues; traps spread the outage across a live **Blast Map**; the root fix stops the clock. Score and debrief at the end. | War Room (Jira project page) |
| 🧠 | **Outage matcher (MCP)** | A coding agent sends an error string. FireDrill returns the matching past incident, the trap to avoid and the verified fix, *before* the agent restarts anything. | `rovo:mcp` → Claude Code, Cursor |
| 🤖 | **Drill coach (Rovo)** | "Turn INC-251 into a FireDrill." Rovo reads the incident and postmortem and writes a drill; FireDrill's validator checks it; it is saved as a draft and a human publishes it. | `rovo:agent` + `rovo:skill` |
| 👥 | **Who knows this service?** | People who resolved a service's incidents (Teamwork Graph), next to who has passed its drill: readiness per service. Never a ranking of individuals. | Readiness tab |
| ⚡ | **Live Mode** | When a new incident issue is filed, FireDrill posts one comment with the matching past incident, the trap and the fix. | Jira trigger |

**The knowledge loop:** past incidents → Rovo builds drill drafts → the team plays them → readiness per service → the next live outage gets the matcher and a Live Mode warning → a new postmortem → back to the start.

## Verified results

Every number here comes from a test or a recorded live check. None is a projection.

| Check | Result | Evidence |
|---|---|---|
| **Drill scoring**, DRILL-101 trap path → expert path | **55 → 100** (restart the primary DB costs −25 and −20 for time) | [`test/shared/score.test.ts`](test/shared/score.test.ts) |
| **MCP matcher, live** (Claude Code → Judge app), 5 independent calls | `RedisTimeoutError checkout-api` → **INC-204 at 86%, 5 out of 5**, with the trap and `RETRY_JITTER=true` | [Terminal report](docs/evidence/fd-004-mcp.png) · [MCP guide](docs/MCP.md) |
| **MCP surface** | Exactly **4 read-only tools** exposed; write actions never reach agents | [`test/actions/mcp.test.ts`](test/actions/mcp.test.ts) |
| **Rovo drill authoring, live** | A valid `DRILL-104` draft on the first try from a ~3.5 KB scenario | [BLUEPRINT V5](docs/BLUEPRINT.md#30-day-1-verification-list) |
| **Unit and integration tests** | **154 passing** across 19 files, in CI on every push | [CI](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml) |
| **Fresh-site install** | All 12 scopes install cleanly; Live Mode fires on an `incident`-labelled issue with no custom issue type | [BLUEPRINT V6/V11](docs/BLUEPRINT.md#30-day-1-verification-list) |

## Screenshots

**The War Room.** One wrong move, *restart the primary database*, and the Blast Map turns orders-api and billing-worker red while the clock runs.

![FireDrill War Room with Blast Map](docs/listing/highlight-1-war-room.png)

| | |
|:---:|:---:|
| ![Debrief](docs/listing/extra-1-debrief.png) **Debrief.** The score, every deduction explained, and what to ask next time. | ![Readiness](docs/listing/highlight-3-readiness.png) **Readiness.** Who has resolved each service's incidents, and who has drilled it. |
| ![Drill Library](docs/listing/extra-2-library.png) **Drill Library.** Demo drills, Rovo drafts and published drills; turn any resolved incident into a drill. | ![First run](docs/listing/extra-5-first-run.png) **First run.** Onboarding with demo drills, or start from your own incidents. |

## Four ways in, one brain

Four entry points share **one set of six actions**, one drill engine and one matcher, so a fix learned in a drill shows up in Jira, in Rovo and in the coding agent.

```mermaid
flowchart TB
    subgraph In["Ways in"]
        UI["Jira screens<br/>War Room · Library · Readiness · Issue panel"]
        ROVO["Rovo agent + skill<br/>FireDrill Incident Coach"]
        MCP["MCP server<br/>4 read-only tools"]
        TRIG["Live Mode trigger<br/>avi:jira:created:issue"]
    end
    ACT["6 shared actions<br/>match · runbook · responders · readiness · incident details · save draft"]
    subgraph Core["src/shared: pure TypeScript, fully unit-tested"]
        ENG["Drill engine + scoring"]
        VAL["Scenario validator"]
        MAT["Incident matcher"]
        RDY["Readiness"]
    end
    subgraph Data["Atlassian platform"]
        SQL[("Forge SQL")]
        JIRA["Jira"]
        CONF["Confluence"]
        TWG["Teamwork Graph<br/>(as the user)"]
    end
    UI -- resolvers --> ACT
    ROVO --> ACT
    MCP --> ACT
    TRIG --> MAT
    ACT --> ENG & VAL & MAT & RDY
    ACT --> SQL & JIRA & CONF & TWG
```

**Design principles**

- **AI proposes, code decides, a human publishes.** Rovo writes drill drafts; `validateScenario` enforces 14 rules (a reachable root fix, no trap without an escape, every service declared); only a person publishes.
- **Agents read, never write.** MCP exposes only the four read-only actions.
- **Runs on Atlassian.** No external servers, no third-party fetches and no Forge LLM calls; Rovo supplies the AI, and data stays in Forge SQL.
- **Permission-aware.** Incident text is returned only when the current user can see that Jira issue; Teamwork Graph is queried as the user and never from triggers.
- **Two editions, one codebase.** `npm run build:judge` (Jira + Confluence + Graph) and `npm run build:marketplace` (free, Jira-only) generate the manifest from [`manifest.template.yml`](manifest.template.yml).

## Why it is different

Incident tools *manage* incidents, and game-day tools run *outside* the tracker. FireDrill turns **your own Jira incident history** into practice, and pushes the lessons into the places engineers act: the issue being filed, the Rovo chat and the coding agent about to touch the service.

| Codegeist bonus | FireDrill module | Proof |
|---|---|---|
| Best Agents: Rovo | `rovo:agent` **FireDrill Incident Coach** + reusable `rovo:skill` **incident-to-drill** + 6 actions other agents can call | [Skill](skills/incident-to-drill/SKILL.md) · [manifest](manifest.template.yml) |
| Best app with Atlassian MCP | `rovo:mcp` with 4 read-only tools, verified live from Claude Code | [MCP guide](docs/MCP.md) |
| Best Teamwork Graph integration | Consumes the Graph (as the user) for responders per service | [Graph notes](docs/GRAPH_NOTES.md) |
| Best Marketplace app | Free, Jira-only Marketplace edition | [Listing copy](docs/LISTING.md) · [Privacy](https://auenchanters.github.io/FireDrill/privacy.html) |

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


**Connect a coding agent:** see the [MCP guide](docs/MCP.md) to add FireDrill to Claude Code and check the four tools.

## Quickstart for developers

Requires Node.js 22 or 24 LTS.

```bash
git clone https://github.com/Auenchanters/FireDrill.git
cd FireDrill
npm ci && npm ci --prefix static/main-ui

npm test                              # 154 tests, no network (Forge APIs mocked)
npm run typecheck                     # strict TypeScript, no output files
npm --prefix static/main-ui run dev   # full UI on http://localhost:5173 with demo data, no Forge needed
```

Deploy to your own free Atlassian developer site ([go.atlassian.com/cloud-dev](https://go.atlassian.com/cloud-dev)) with the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/):

| Command | Does |
|---|---|
| `npm run build:judge` | Generates `manifest.yml` and the edition flag for the full edition (Jira, Confluence, Teamwork Graph) |
| `npm run build:marketplace` | The same for the free, Jira-only Marketplace edition |
| `npm run deploy:judge` | Build → test → typecheck → UI build → `forge lint` → `forge deploy`; any failure stops the chain |
| `npm run deploy:marketplace` | The same checks, then deploy the Marketplace app to production |

`manifest.yml` is generated and gitignored: edit [`manifest.template.yml`](manifest.template.yml). On Windows, run `forge` from PowerShell or cmd, not Git Bash.

## Testing and quality

- **154 tests across 19 files** ([vitest](vitest.config.mts)), run by [CI](.github/workflows/ci.yml) with a strict typecheck on every push and pull request.
- `src/shared` (engine, scoring, validator, matcher, readiness, format) is pure TypeScript with no `@forge/*` imports, so the logic that decides scores and matches is tested in isolation.
- The blueprint's must-pass cases are encoded as tests: the four DRILL-101 scoring paths, every validator rule with a passing and a failing case, and matcher ranking.
- Action handlers are tested against simulated Jira and Confluence responses, including HTTP 401, 403, 404 and 500, revoked access and hidden issues, so permission boundaries are checked and not assumed.
- Tooling is tested too: edition switching and deploy order ([`test/tooling`](test/tooling)) and the judge walkthrough end to end ([`test/triggers/judge-walkthrough.test.mjs`](test/triggers/judge-walkthrough.test.mjs)).
- Every screen designs its loading, empty, error and success states. Marketplace copy is length-checked by [`scripts/check-listing.mjs`](scripts/check-listing.mjs).

## Security and privacy

- **Runs on Atlassian:** Forge hosting and Forge SQL only, no egress to non-Atlassian hosts, no Forge LLM calls.
- **Least privilege:** 12 scopes, listed and explained in [`manifest.template.yml`](manifest.template.yml); the Marketplace edition drops every Confluence scope.
- **User-scoped reads:** incident details and Teamwork Graph queries run as the signed-in user. The only write to Jira is a single Live Mode comment.
- **Human in the loop:** AI output is validated and saved as a draft; nothing AI-written plays until a person publishes it.
- [Privacy policy](https://auenchanters.github.io/FireDrill/privacy.html) · [Security policy](SECURITY.md)

## Project structure

```
src/
  shared/        pure TypeScript core: types (frozen contract), engine, score, validate, matcher, readiness, format
  actions/       the 6 actions shared by Rovo, MCP and the screens
  resolvers/     backends for the Jira screens
  services/      Forge-facing data access: Forge SQL, Jira, Confluence, Teamwork Graph, demo data
  triggers/      Live Mode (avi:jira:created:issue)
  demo/          demo drills, incidents and responders (the only place demo IDs live)
static/main-ui/  React + Vite UI: War Room, Blast Map, Debrief, Library, Readiness, Settings, issue panel
skills/          Rovo skill: incident-to-drill
scripts/         manifest and edition builder, listing checks
test/            vitest suites mirroring src/, plus tooling and walkthrough tests
docs/            blueprint, MCP guide, Graph notes, impact research, listing assets, privacy page
manifest.template.yml · editions.json   one template, two editions
```

## Documentation

| Document | What it covers |
|---|---|
| [docs/BLUEPRINT.md](docs/BLUEPRINT.md) | The full design: contracts, engine, scoring and validator specs, data model, schedule, verification log |
| [docs/MCP.md](docs/MCP.md) | Connecting a coding agent, plus the live verification record |
| [docs/GRAPH_NOTES.md](docs/GRAPH_NOTES.md) | Teamwork Graph query, scopes and proof procedure |
| [docs/IMPACT.md](docs/IMPACT.md) | Sourced research behind every number in the pitch |
| [docs/LISTING.md](docs/LISTING.md) | Marketplace listing copy and image specs |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How the team builds: setup, relay handoffs, conventions |
| [AGENTS.md](AGENTS.md) | Rules for every coding agent working in this repo |

## Team and license

Built for [Codegeist 2026](https://codegeist2026.devpost.com/) (*Apps for Software Teams*) by team **Auenchanters**, a six-person team that builds in relay with AI coding agents. The live baton is [HANDOFF.md](HANDOFF.md) and the ticket board is [docs/STATUS.md](docs/STATUS.md).

[MIT](LICENSE) © 2026 Auenchanters
