<div align="center">

<img src="docs/listing/logo-144.png" alt="FireDrill logo" width="96" height="96">

# FireDrill

### Practise incident response in Jira and learn from previous outages.

[![Codegeist 2026](https://img.shields.io/badge/Codegeist_2026-Apps_for_Software_Teams-0052CC?logo=atlassian&logoColor=white)](https://codegeist2026.devpost.com/)
[![Atlassian Forge](https://img.shields.io/badge/Atlassian_Forge-Runs_on_Atlassian-0052CC?logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![MCP server](https://img.shields.io/badge/MCP-4_read--only_tools-111827)](docs/MCP.md)
[![Teamwork Graph](https://img.shields.io/badge/Teamwork_Graph-consumer-00875A)](docs/GRAPH_NOTES.md)
<br>
[![CI](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml/badge.svg)](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml)
[![tests](https://img.shields.io/badge/tests-333_passing-3FB950)](test/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-UI-61DAFB?logo=react&logoColor=black)](static/main-ui/)

**FireDrill turns resolved Jira incidents into training drills.** On-call engineers can practise response decisions, inspect service dependencies and look up previous resolutions in Jira or a connected coding agent. Administrators review drafts built from incident text using fixed rules.

<img src="docs/listing/banner-1120x548.png" alt="FireDrill: incident drills for Jira" width="820">

</div>

---

## Table of contents

- [The problem](#the-problem)
- [What FireDrill does](#what-firedrill-does)
- [Verified results](#verified-results)
- [Screenshots](#screenshots)
- [How FireDrill works](#how-firedrill-works)
- [Why it is different](#why-it-is-different)
- [Judge walkthrough](#judge-walkthrough)
- [Quickstart for developers](#quickstart-for-developers)
- [Testing and quality](#testing-and-quality)
- [Security and privacy](#security-and-privacy)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Team](#team)

---

## The problem

Teams write postmortems and runbooks that nobody reads until production is down. At 2 AM an on-call engineer guesses (restart the database, flush the cache), and a five-minute glitch becomes a two-hour outage. Last October's fix sits on a page nobody remembers.

The cost is real. In Uptime Institute's *Annual outage analysis 2026*, 57% of operators said their most recent major outage cost more than $100,000, and **failure to follow established procedures is the leading driver of human-error outages** ([sources](docs/IMPACT.md)). Google SRE has a name for the cure: *Disaster Role Playing*, or "Wheel of Misfortune". FireDrill makes that practice playable inside the tool where incidents already live.

## What FireDrill does

| Feature | What happens | Where |
|---|---|---|
| **Incident simulation** | Investigate an outage, inspect dependencies and compare simulated recovery time with the target. | Simulation |
| **Incident search** | Compare symptoms against past incidents, check pre-flight change risk, and review historical resolutions. | Jira issue panel and five read-only MCP tools |
| **Drill authoring** | Jira administrators create a draft from a resolved incident and review the decisions before publishing. | Drill library |
| **Service readiness** | See how many listed assignees scored at least 85 on a published service drill in the last 90 days. | Readiness |
| **Automatic comments** | When enabled, a qualifying repeat incident receives one prompt to open the issue panel. | Site settings |

See the [enterprise review and action plan](docs/qa/ENTERPRISE_REVIEW.md) for the pilot decision and known limitations.

## Verified results

Every number here comes from a test or a recorded live check. None is a projection.

| Check | Result | Evidence |
|---|---|---|
| **Drill scoring**, DRILL-101 trap path → expert path | **55 → 100** (restart the primary DB costs −25 and −20 for time) | [`test/shared/score.test.ts`](test/shared/score.test.ts) |
| **MCP matcher, 13 Dec live build** (Claude Code → Judge app), 5 independent calls | `RedisTimeoutError checkout-api` → **INC-204 at 86%, 5 out of 5**, with the trap and `RETRY_JITTER=true` | [Terminal report](docs/evidence/fd-004-mcp.png) · [MCP guide](docs/MCP.md) |
| **MCP surface** | Exactly **5 read-only tools** exposed (including `check-change-risk`); write actions never reach agents | [`test/actions/mcp.test.ts`](test/actions/mcp.test.ts) |
| **Drafts without AI** | Every demo incident and the judge sample become valid drills that score 100 clean and under 70 with the wrong move; a 1,500-case fuzz never yields an invalid drill | [`test/shared/draft.test.ts`](test/shared/draft.test.ts) |
| **UI smoke test** | 104 checks covering training, retirement, source navigation, settings and incident guidance | [Product review](docs/qa/FD_062.md) |
| **Unit and integration tests** | **333 passing** across 26 files | [Test suite](test/) |
| **Matcher benchmark**, 19 realistic error texts, 16 lookalikes | Right incident first **19 of 19**, also among 100 unrelated incidents; 17/19 reached the default Live Mode threshold with a component. No false matches among 16 negative cases | [Benchmark](docs/qa/MATCHER_BENCHMARK.md) |
| **Fresh-site install, earlier build** | The app installs cleanly with all its scopes; Live Mode fires on an `incident`-labelled issue with no custom issue type | [BLUEPRINT V6/V11](docs/BLUEPRINT.md#30-day-1-verification-list) |

## Screenshots

**Incident simulation.** Restarting the primary database affects two downstream services. The action history records the symptoms and elapsed time.

![Incident simulation with service dependencies](docs/listing/highlight-1-war-room.png)

| | |
|:---:|:---:|
| ![Debrief](docs/listing/extra-1-debrief.png) **Debrief.** The score, every deduction explained, and what to ask next time. | ![Readiness](docs/listing/highlight-3-readiness.png) **Readiness.** The share of incident assignees scoring 85 or higher in the last 90 days. |
| ![Drill Library](docs/listing/extra-2-library.png) **Drill Library.** Search published drills and review drafts from resolved incidents. | ![First run](docs/listing/extra-5-first-run.png) **First run.** Onboarding with demo drills, or start from your own incidents. |

## How FireDrill works

Jira screens call resolvers. Coding agents use five read-only MCP actions. The Live Mode trigger uses the same matcher and leaves source details in the permission-checked panel.

![FireDrill architecture: Jira screens, drafting, four read-only MCP actions and Live Mode, a pure TypeScript core, Atlassian platform](docs/img/architecture.svg)

**Design principles**

- **Fixed rules draft, code decides, a human publishes.** `buildDraftScenario` turns an incident's own text into a drill with no AI; `validateScenario` checks the scenario (a reachable root fix, no trap without an escape, every service declared); only a person publishes.
- **Agents read, never write.** MCP exposes only the five read-only actions.
- **Runs on Atlassian, no paid AI.** No external servers, no third-party fetches, no Forge LLM calls and no Rovo; data stays in Forge SQL.
- **Permission-aware.** Interactive searches use the caller's Jira access. Readiness falls back to Jira when Graph cannot identify the assignee reliably. [Drill sharing and Live Mode](SECURITY.md) have different visibility rules.
- **Two editions, one codebase.** `npm run build:judge` (Jira + Teamwork Graph + Confluence) and `npm run build:marketplace` (free, Jira + Teamwork Graph, no Confluence) generate the manifest from [`manifest.template.yml`](manifest.template.yml).

## Why it is different

Incident tools *manage* incidents, and game-day tools run *outside* the tracker. FireDrill turns **your own Jira incident history** into practice, and pushes the lessons into the places engineers act: the issue being filed and the coding agent about to touch the service.

| Codegeist bonus | FireDrill module | Proof |
|---|---|---|
| Best app with Atlassian MCP | `rovo:mcp` with 5 read-only tools (incident match, runbook, responders, readiness, pre-flight change risk) | [MCP guide](docs/MCP.md) |
| Best Teamwork Graph integration | Consumes the Graph (as the user) for responders per service | [Graph notes](docs/GRAPH_NOTES.md) |
| Best Marketplace app | Free, Jira-only Marketplace edition | [Listing copy](docs/LISTING.md) · [Privacy](https://auenchanters.github.io/FireDrill/privacy.html) |

## Judge walkthrough

Use a Jira administrator account on a free developer site with synthetic data and the updated Judge edition installed. Open
**FireDrill** in a project. Automatic comments start off on fresh installations. Existing sites retain the earlier enabled state until an administrator changes it.
Create each issue as a Bug (or a Task, if the project has no Bug type) with the label `incident` **before clicking Create**. Adding the label later
doesn't fire the issue-created trigger. No Incident issue type or Jira component is required.

### Try the demo drills

Choose **Load samples and start** to practise **Checkout latency +400%**.

1. Restart the primary database. Watch orders-api and billing-worker turn red under **Service dependencies**. Inspect the Redis connection pool, then set `RETRY_JITTER=true`. Expect 55/100.
2. Choose **Repeat drill**, check the checkout-api dashboards, consult previous responders,
   then set the same flag. Expect 100/100.

Create a labelled issue with this summary and an empty description.

**Checkout summary** `RedisTimeoutError on checkout-api`

On a site with only samples, the FireDrill issue panel should find no match. Sample incidents never supply live Jira guidance or trigger comments.

### Turn your own incident into a drill

This path needs no AI and no demo data. To test it in isolation, choose
**Set up Jira incidents** on a fresh installation. Create a labelled issue with these fields.

**Search summary** `Search results empty after index rebuild`

**Search description**

```text
What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes. The indexer logged EmptyIndexError. Error rate stayed 0% because empty results are valid responses.
Wrong move: On-call restarted search-api twice; the index was still empty and the restart dropped the query cache.
Verified fix: Point the search alias back to the previous index (products_v41), then re-run the rebuild with validation on.
Services: search-api depends on search-index and product-db.
```

1. Move this issue to **Done**. Note its Jira key.
2. In **Drill library → Create drill from incident**, select a recent incident and choose **Create draft**, or enter an older issue key and select **Draft by key**.
3. Choose **Preview**. Return to **Drill library → Review for publication** and inspect the resolution,
   dependencies and outcomes. Select **Publish drill**, then **Start drill**. To test the optional Jira comment,
   enable **Settings → Post automatic Jira comments** at 60/100 and save before creating the next incident.
4. In the same project, create a second issue with the `incident` label, this summary and an empty description.

**Search follow-up** `search-api: Search results empty after index rebuild (EmptyIndexError)`

If enabled, look for one FireDrill comment directing you to the panel. There, verify the first issue's key, drill ID, warning about restarting search-api and the suggested switch back to `products_v41`.

**Connect a coding agent:** see the [MCP guide](docs/MCP.md) to add FireDrill to Claude Code and check the four tools.

### Manage follow-up and practice

- **Minimum match score** sets the similarity needed for an automatic Jira comment. At Balanced (60), a match of 68 can qualify. At Strict (90) it cannot. The slider has no effect on practice scores.
- **Source links** recheck access when opened. Start a related drill directly from the incident panel and return to the issue afterward.
- **Retire** withdraws outdated drills from play and guidance while keeping saved attempts. Publishing a newer draft for the same source replaces the earlier version. Administrators can inspect **Retired drills**.
- **Readiness** and the coding-agent tools use up to 50 incidents per service from the 500 most recently resolved incidents visible to you across the site. Older assignments can fall outside this window.

## Quickstart for developers

Requires Node.js 22 or 24 LTS.

```bash
git clone https://github.com/Auenchanters/FireDrill.git
cd FireDrill
npm ci && npm ci --prefix static/main-ui

npm test                              # 333 tests, no network (Forge APIs mocked)
npm run typecheck                     # strict TypeScript, no output files
npm --prefix static/main-ui run dev   # full UI on http://localhost:5173 with demo data, no Forge needed
```

Deploy to your own free Atlassian developer site ([go.atlassian.com/cloud-dev](https://go.atlassian.com/cloud-dev)) with the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/):

| Command | Does |
|---|---|
| `npm run build:judge` | Generates `manifest.yml` and the edition flag for the full edition (Jira, Teamwork Graph, Confluence) |
| `npm run build:marketplace` | The same for the free Marketplace edition (Jira + Teamwork Graph, no Confluence) |
| `npm run deploy:judge` | Build → test → typecheck → UI build → `forge lint` → `forge deploy`; any failure stops the chain |
| `npm run deploy:marketplace` | The same checks, then deploy the Marketplace app to production |

`manifest.yml` is generated and gitignored: edit [`manifest.template.yml`](manifest.template.yml). On Windows, run `forge` from PowerShell or cmd, not Git Bash. The same goes for `npm run deploy:judge` and `npm run deploy:marketplace`, which call `forge`: started from Git Bash (or an agent's bash tool) they delete the Forge login.

## Testing and quality

- **333 tests across 26 files** ([vitest](vitest.config.mts)), run by [CI](.github/workflows/ci.yml) with a strict typecheck on every push to main and every pull request.
- `src/shared` (engine, scoring, validator, matcher, readiness, format) is pure TypeScript with no `@forge/*` imports, so the logic that decides scores and matches is tested in isolation.
- The blueprint's must-pass cases are encoded as tests: the four DRILL-101 scoring paths, every validator rule with a passing and a failing case, and matcher ranking.
- Action handlers are tested against simulated Jira and Confluence responses, including HTTP 401, 403, 404 and 500, revoked access and hidden issues, so permission boundaries are checked and not assumed.
- Tooling is tested too: edition switching and deploy order ([`test/tooling`](test/tooling)) and the judge walkthrough end to end ([`test/triggers/judge-walkthrough.test.mjs`](test/triggers/judge-walkthrough.test.mjs)).
- Every screen designs its loading, empty, error and success states. Marketplace copy is length-checked by [`scripts/check-listing.mjs`](scripts/check-listing.mjs).

See the [product review](docs/qa/FD_062.md) for local results, known limits and live checks still required.

## Security and privacy

- **Runs on Atlassian:** Forge hosting and Forge SQL only, no egress to non-Atlassian hosts, no Forge LLM calls.
- **Least privilege:** 10 scopes, listed and explained in [`manifest.template.yml`](manifest.template.yml); the Marketplace edition drops every Confluence scope.
- **User-scoped reads:** incident details and Teamwork Graph queries run as the signed-in user. The only write to Jira is a single Live Mode comment.
- **Account privacy:** player account IDs are reported to Atlassian weekly, and the attempts of closed accounts are deleted.
- **Human in the loop:** every generated drill is validated and saved as a draft; a draft can be previewed, but it joins the drill list, readiness and advice only after a person publishes it.
- [Privacy policy](https://auenchanters.github.io/FireDrill/privacy.html) · [Security policy](SECURITY.md)

## Project structure

```
src/
  shared/        pure TypeScript core: types (frozen contract), engine, score, validate, draft, matcher, readiness, format
  actions/       the 5 read-only MCP actions
  resolvers/     backends for the Jira screens
  services/      Forge-facing data access: Forge SQL, Jira, Confluence, Teamwork Graph, demo data
  triggers/      Live Mode (avi:jira:created:issue)
  demo/          demo drills, incidents and responders (the only place demo IDs live)
static/main-ui/  React + Vite UI: Simulation, service dependencies, results, Library, Readiness, Settings, issue panel
scripts/         manifest and edition builder, listing checks, UI smoke test
test/            vitest suites mirroring src/, plus tooling and walkthrough tests
docs/            blueprint, MCP guide, Graph notes, impact research, diagrams, listing assets, privacy page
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

## Team

Built for [Codegeist 2026](https://codegeist2026.devpost.com/) (*Apps for Software Teams*) by a six-person team that builds in relay with AI coding agents. The live baton is [HANDOFF.md](HANDOFF.md) and the ticket board is [docs/STATUS.md](docs/STATUS.md).
