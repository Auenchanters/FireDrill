<div align="center">

<img src="docs/listing/logo-144.png" alt="FireDrill logo" width="96" height="96">

# FireDrill

### Practise real outages inside Jira before 2 AM, and get the verified fix the moment one happens again.

[![Codegeist 2026](https://img.shields.io/badge/Codegeist_2026-Apps_for_Software_Teams-0052CC?logo=atlassian&logoColor=white)](https://codegeist2026.devpost.com/)
[![Atlassian Forge](https://img.shields.io/badge/Atlassian_Forge-Runs_on_Atlassian-0052CC?logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![MCP server](https://img.shields.io/badge/MCP-4_read--only_tools-111827)](docs/MCP.md)
[![Teamwork Graph](https://img.shields.io/badge/Teamwork_Graph-consumer-00875A)](docs/GRAPH_NOTES.md)
<br>
[![CI](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml/badge.svg)](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml)
[![tests](https://img.shields.io/badge/tests-314_passing-3FB950)](test/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-UI-61DAFB?logo=react&logoColor=black)](static/main-ui/)

**FireDrill is a flight simulator for on-call engineers, built into Jira.** It turns a team's own past incidents and runbooks into playable outage drills, then brings the verified fix back the moment a similar outage happens again: in Jira, and inside the developer's coding agent over MCP. No AI service is needed: drills are built from the incident's own text.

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

| | Feature | What happens | Where |
|---|---|---|---|
| 🔥 | **Playable drills** | A branching outage: an alert and two to four choices at each decision. Diagnostic moves cost time and reveal clues; traps spread the outage across a live **Blast Map**; the root fix stops the clock. Score and debrief at the end. | War Room (Jira project page) |
| 🧠 | **Outage matcher (MCP)** | A coding agent sends an error string. FireDrill returns the matching past incident, the trap to avoid and the verified fix, *before* the agent restarts anything. | `rovo:mcp` → Claude Code, Cursor |
| 🛠️ | **Your incidents become drills** | Jira administrators use **Turn into drill** on a resolved incident. FireDrill reads its *Wrong move* and *Verified fix* lines (and a linked Confluence postmortem) and builds a three-step drill with fixed rules, no AI. The validator checks it; it is saved as a draft and a human publishes it. | Issue panel, Drill Library |
| 👥 | **Who knows this service?** | People who resolved a service's incidents (Teamwork Graph), next to who has passed its drill: readiness per service. Never a ranking of individuals. | Readiness tab |
| ⚡ | **Live Mode** | A qualifying same-project repeat gets a single prompt to open the issue panel. The panel checks the reader’s access before showing the trap and verified fix. | Jira trigger |

**The knowledge loop:** past incidents → FireDrill drafts drills from them → the team plays them → readiness per service → the next live outage gets the matcher and a Live Mode warning → a new postmortem → back to the start.

## Verified results

Every number here comes from a test or a recorded live check. None is a projection.

| Check | Result | Evidence |
|---|---|---|
| **Drill scoring**, DRILL-101 trap path → expert path | **55 → 100** (restart the primary DB costs −25 and −20 for time) | [`test/shared/score.test.ts`](test/shared/score.test.ts) |
| **MCP matcher, 13 Dec live build** (Claude Code → Judge app), 5 independent calls | `RedisTimeoutError checkout-api` → **INC-204 at 86%, 5 out of 5**, with the trap and `RETRY_JITTER=true` | [Terminal report](docs/evidence/fd-004-mcp.png) · [MCP guide](docs/MCP.md) |
| **MCP surface** | Exactly **4 read-only tools** exposed; write actions never reach agents | [`test/actions/mcp.test.ts`](test/actions/mcp.test.ts) |
| **Drafts without AI** | Every demo incident and the judge sample become valid drills that score 100 clean and under 70 with the wrong move; a 1,500-case fuzz never yields an invalid drill | [`test/shared/draft.test.ts`](test/shared/draft.test.ts) |
| **UI smoke test** | 60/60 checks in the local preview: demo 55 → 100, Turn into drill → preview 100 → publish, Clear demo, issue panel, keyboard tabs | [`docs/qa/UI_SMOKE.md`](docs/qa/UI_SMOKE.md) |
| **Unit and integration tests** | **314 passing** across 25 files | [Test suite](test/) |
| **Matcher benchmark**, 19 realistic error texts, 16 lookalikes | Right incident first **19 of 19**, also among 100 unrelated incidents; 17/19 reached the default Live Mode threshold with a component. No false matches among 16 negative cases | [Benchmark](docs/qa/MATCHER_BENCHMARK.md) |
| **Fresh-site install, earlier build** | The app installs cleanly with all its scopes; Live Mode fires on an `incident`-labelled issue with no custom issue type | [BLUEPRINT V6/V11](docs/BLUEPRINT.md#30-day-1-verification-list) |

## Screenshots

**The War Room.** One wrong move, *restart the primary database*, and the Blast Map turns orders-api and billing-worker red while the clock runs.

![FireDrill War Room with Blast Map](docs/listing/highlight-1-war-room.png)

| | |
|:---:|:---:|
| ![Debrief](docs/listing/extra-1-debrief.png) **Debrief.** The score, every deduction explained, and what to ask next time. | ![Readiness](docs/listing/highlight-3-readiness.png) **Readiness.** Who has resolved each service's incidents, and who has drilled it. |
| ![Drill Library](docs/listing/extra-2-library.png) **Drill Library.** Demo drills, drafts and published drills; turn any resolved incident into a drill. | ![First run](docs/listing/extra-5-first-run.png) **First run.** Onboarding with demo drills, or start from your own incidents. |

## How FireDrill works

Jira screens call resolvers. Coding agents use four read-only MCP actions. The Live Mode trigger uses the same matcher and leaves source details in the permission-checked panel.

![FireDrill architecture: Jira screens, drafting, four read-only MCP actions and Live Mode, a pure TypeScript core, Atlassian platform](docs/img/architecture.svg)

**Design principles**

- **Fixed rules draft, code decides, a human publishes.** `buildDraftScenario` turns an incident's own text into a drill with no AI; `validateScenario` checks the scenario (a reachable root fix, no trap without an escape, every service declared); only a person publishes.
- **Agents read, never write.** MCP exposes only the four read-only actions.
- **Runs on Atlassian, no paid AI.** No external servers, no third-party fetches, no Forge LLM calls and no Rovo; data stays in Forge SQL.
- **Permission-aware.** Interactive searches use the caller's Jira access. Readiness falls back to Jira when Graph cannot identify the assignee reliably. [Drill sharing and Live Mode](SECURITY.md) have different visibility rules.
- **Two editions, one codebase.** `npm run build:judge` (Jira + Teamwork Graph + Confluence) and `npm run build:marketplace` (free, Jira + Teamwork Graph, no Confluence) generate the manifest from [`manifest.template.yml`](manifest.template.yml).

## Why it is different

Incident tools *manage* incidents, and game-day tools run *outside* the tracker. FireDrill turns **your own Jira incident history** into practice, and pushes the lessons into the places engineers act: the issue being filed and the coding agent about to touch the service.

| Codegeist bonus | FireDrill module | Proof |
|---|---|---|
| Best app with Atlassian MCP | `rovo:mcp` with 4 read-only tools, verified live from Claude Code | [MCP guide](docs/MCP.md) |
| Best Teamwork Graph integration | Consumes the Graph (as the user) for responders per service | [Graph notes](docs/GRAPH_NOTES.md) |
| Best Marketplace app | Free, Jira-only Marketplace edition | [Listing copy](docs/LISTING.md) · [Privacy](https://auenchanters.github.io/FireDrill/privacy.html) |

## Judge walkthrough

Use a Jira administrator account on a free developer site with synthetic data and the updated Judge edition installed. Open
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

Open the FireDrill issue panel for the checkout retry storm, the warning about restarting the primary database and the fix `RETRY_JITTER=true`. A sample alone never triggers a Jira comment.

### Turn your own incident into a drill

This path needs no AI and no demo data. To test it in isolation, choose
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
2. In **Drill Library → + New drill from an incident**, find that key and choose **Turn into drill**.
   FireDrill builds the draft from the *Wrong move* and *Verified fix* lines (the **Turn into drill**
   button on the issue's FireDrill panel does the same).
3. The draft appears in the Library with its validator ticks. Check the source key and
   choose **Preview**. Return to the Library, **Publish** the drill and **Play** it to the
   end. Note the drill ID.
4. In the same project, create a second Bug with the `incident` label, this summary and an empty description.

**Search follow-up** `search-api: Search results empty after index rebuild (EmptyIndexError)`

Look for one FireDrill comment directing you to the panel. There, verify the first Bug's key, drill ID, warning about restarting search-api and the suggested switch back to `products_v41`.

**Connect a coding agent:** see the [MCP guide](docs/MCP.md) to add FireDrill to Claude Code and check the four tools.

## Quickstart for developers

Requires Node.js 22 or 24 LTS.

```bash
git clone https://github.com/Auenchanters/FireDrill.git
cd FireDrill
npm ci && npm ci --prefix static/main-ui

npm test                              # 314 tests, no network (Forge APIs mocked)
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

- **314 tests across 25 files** ([vitest](vitest.config.mts)), run by [CI](.github/workflows/ci.yml) with a strict typecheck on every push to main and every pull request.
- `src/shared` (engine, scoring, validator, matcher, readiness, format) is pure TypeScript with no `@forge/*` imports, so the logic that decides scores and matches is tested in isolation.
- The blueprint's must-pass cases are encoded as tests: the four DRILL-101 scoring paths, every validator rule with a passing and a failing case, and matcher ranking.
- Action handlers are tested against simulated Jira and Confluence responses, including HTTP 401, 403, 404 and 500, revoked access and hidden issues, so permission boundaries are checked and not assumed.
- Tooling is tested too: edition switching and deploy order ([`test/tooling`](test/tooling)) and the judge walkthrough end to end ([`test/triggers/judge-walkthrough.test.mjs`](test/triggers/judge-walkthrough.test.mjs)).
- Every screen designs its loading, empty, error and success states. Marketplace copy is length-checked by [`scripts/check-listing.mjs`](scripts/check-listing.mjs).

See the [release review](docs/qa/RELEASE_REVIEW.md) for local results, known limits and live checks still required.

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
  actions/       the 4 read-only MCP actions
  resolvers/     backends for the Jira screens
  services/      Forge-facing data access: Forge SQL, Jira, Confluence, Teamwork Graph, demo data
  triggers/      Live Mode (avi:jira:created:issue)
  demo/          demo drills, incidents and responders (the only place demo IDs live)
static/main-ui/  React + Vite UI: War Room, Blast Map, Debrief, Library, Readiness, Settings, issue panel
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
