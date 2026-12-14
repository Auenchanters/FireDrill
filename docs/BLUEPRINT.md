# FireDrill — Master Blueprint (v1.0)

> **This file is the single source of truth for the FireDrill build.** Put it in the repo at `docs/BLUEPRINT.md`. Every coding agent (Claude Code, Antigravity, Cursor) reads it, plus `CLAUDE.md` and `src/shared/types.ts`, before starting any task.
>
> Codegeist 2026 · Apps for Software Teams · Team of 6 · v1.2 FINAL, 10 Dec 2026 (full official event details in section 2 and Appendix A; getting-started video notes in sections 2.7 and 22)
>
> When this file and an agent's memory disagree, **this file wins**. When this file and the live Forge docs disagree, **the live docs win**: check with the Forge MCP server and tell P1, who updates this file.

---

## Table of contents

0. [Rules for agents (read first)](#0-rules-for-agents-read-first)
1. [The product in one page](#1-the-product-in-one-page)
2. [Hackathon facts that shape the build](#2-hackathon-facts-that-shape-the-build)
3. [Platform facts (verified)](#3-platform-facts-verified)
4. [Architecture](#4-architecture)
5. [Repository layout](#5-repository-layout)
6. [Contracts: `src/shared/types.ts`](#6-contracts-srcsharedtypests)
7. [Drill engine spec](#7-drill-engine-spec)
8. [Scoring spec](#8-scoring-spec)
9. [Validator spec](#9-validator-spec)
10. [Incident matcher spec](#10-incident-matcher-spec)
11. [Readiness spec](#11-readiness-spec)
12. [Data layer: Forge SQL](#12-data-layer-forge-sql)
13. [Actions (Rovo + MCP)](#13-actions-rovo--mcp)
14. [Resolvers (screens → backend)](#14-resolvers-screens--backend)
15. [Live mode (Jira trigger)](#15-live-mode-jira-trigger)
16. [Teamwork Graph, Jira and Confluence access](#16-teamwork-graph-jira-and-confluence-access)
17. [UI spec](#17-ui-spec)
18. [Manifest template](#18-manifest-template)
19. [Editions and the build script](#19-editions-and-the-build-script)
20. [Rovo skill: SKILL.md](#20-rovo-skill-skillmd)
21. [Demo data (full)](#21-demo-data-full)
22. [Setup](#22-setup)
23. [Team, ownership and backlog](#23-team-ownership-and-backlog)
24. [Schedule](#24-schedule)
25. [Testing and QA](#25-testing-and-qa)
26. [Submission](#26-submission)
27. [Demo video script](#27-demo-video-script)
28. [Risks and fallbacks](#28-risks-and-fallbacks)
29. [Judge Q&A](#29-judge-qa)
30. [Day-1 verification list](#30-day-1-verification-list)
31. [CLAUDE.md (copy to repo root)](#31-claudemd-copy-to-repo-root)
32. [First prompts for each member](#32-first-prompts-for-each-member)

Appendix A. [Official event page text](#appendix-a-official-event-page-text)

---

## 0. Rules for agents (read first)

> **14 Dec 2026, FD-059: Rovo is removed (the team avoids it because it is paid).** No `rovo:agent`, no `rovo:skill`, no
> `get-incident-details` / `save-drill-scenario` actions. **Turn into drill** calls the new resolver `draftDrillFromIncident`,
> which builds the draft with fixed rules in `src/shared/draft.ts` (no AI) from the incident's `Wrong move:` / `Verified fix:`
> lines and its linked Confluence postmortem; `validateScenario` checks it and a human publishes. `createdBy` gains
> `'template'` (`'rovo'` stays valid for drafts saved earlier). The MCP server stays: it is declared with Forge's `rovo:mcp`
> module and exposes the same 4 read-only actions. We no longer enter the *Best Agents* bonus. Sections below that still
> mention Rovo describe the earlier design or past live checks; where they disagree with this note, this note wins.

1. **Plan before code.** For every task: restate it, list the files you will touch, list risks, then wait for the human to approve.
2. **Stay in your lane.** Only edit the folders your ticket names (section 23). Never edit another role's folder without the owner agreeing.
3. **Contracts are frozen.** Do not change `src/shared/types.ts`, action keys, resolver names, SQL table names or manifest module keys unless the ticket says so. If you think a contract must change, stop and say why.
4. **Verify Forge facts.** Before using any Forge API, manifest field or scope, look it up with the Forge MCP server tools. Your training data is probably out of date for Forge, Rovo and the Teamwork Graph.
5. **No outside world.** No external servers, no `fetch` to non-Atlassian hosts, no Forge LLM calls, no new npm packages that call the network. No AI at all (FD-059).
6. **Pure logic stays pure.** `src/shared/` must never import `@forge/*`. It must be testable with `npm test` alone.
7. **Done means proven.** `npm test` passes, `forge lint` passes, `forge deploy` succeeds, and you clicked through the feature on the site. Paste the results.
8. **Never commit secrets.** No API tokens, no `.env`. App IDs are not secrets.
9. **Every screen has four states:** loading, empty, error, success.
10. **Blame-free.** Never build a screen or answer that ranks individual people.
11. **Small commits, clear messages.** Format: `FD-012: validator rejects unreachable nodes`.
12. **Stuck for more than 30 minutes on a Forge problem?** Tell your human to post on community.developer.atlassian.com with the tag `codegeist-2026` (include the error, the manifest snippet and what you tried).
13. **Ask a human** before: adding a scope, adding a module, changing a contract, deleting data, or anything in section 28 marked "decide".

---

## 1. The product in one page

**FireDrill is a flight simulator for on-call engineers, inside Jira.** It turns a team's past incidents and runbooks into playable outage drills, and brings the verified fix back the moment a similar outage happens again: in Jira and inside the developer's coding agent.

**Pitch line:** *"Practise real outages inside Jira before 2 AM, and get the verified fix the moment one happens again."*

### The problem

Teams write postmortems and runbooks that nobody reads until production is down. At 2 AM an on-call engineer guesses (restart the database, flush the cache) and a 5-minute glitch becomes a 2-hour outage. The fix from last October sits in a page nobody remembers.

### The five features

| # | Feature | What it does | Where |
|---|---|---|---|
| 1 | **Playable drills** | Branching outage: an alert, 3 steps, 3–4 choices per step. Diagnostic choices cost time and reveal clues; traps spread the outage on a live blast map; the root fix stops the clock. Score + debrief at the end. | War Room (Jira project page) |
| 2 | **Outage matcher (MCP)** | A coding agent sends an error text; FireDrill returns the matching past incident, the trap to avoid and the verified fix. | `rovo:mcp` → Claude Code, Cursor |
| 3 | **Your incidents become drills** | **Turn into drill** on a resolved incident: fixed rules (`src/shared/draft.ts`, no AI) build a 3-step drill from its wrong move, fix and postmortem; our validator checks it; it's saved as a draft; a human publishes. | Issue panel, Drill Library (FD-059; was the Rovo agent + skill) |
| 4 | **Who knows this service?** | People who resolved a service's incidents (Teamwork Graph) next to who has passed its drill: readiness per service. | Readiness tab, actions |
| 5 | **Live mode** | When a new Incident issue is created, FireDrill posts one comment with the matching past incident, trap, fix and drill. | Jira trigger |

### The knowledge loop

Past incidents → FireDrill drafts drills from them → team plays drills → readiness per service → next live outage gets matcher + live-mode warning → new postmortem → back to the start.

### Minimum winning version (must work on the team site by 16 Dec)

- "Load Demo Drills" seeds everything.
- DRILL-101 plays end to end with blast map, clock, score and debrief.
- `match-past-incident` works from Claude Code over MCP.
- **Turn into drill** builds one valid draft from a real incident, with no AI (FD-059; replaced "the Rovo agent answers").
- Readiness tab shows checkout-api.
- **Bring your own incident:** with demo data cleared, a judge-written incident issue becomes a valid draft drill through **Turn into drill**, is published and plays. (The judging asks for "not a single hardcoded demo path"; this is our proof.)

Everything else is polish. **A smaller app that works beats a bigger app that half works.**

---

## 2. Hackathon facts that shape the build

> Source: the official Codegeist 2026 page the team shared (full text in Appendix A). Where this section paraphrases, the official page and Official Rules win.

### 2.1 Key facts

| Fact | Value |
|---|---|
| Hackathon | Codegeist 2026: Atlassian's annual hackathon for apps built on Forge (Atlassian's serverless app platform), run on Devpost |
| Our category | **Apps for Software Teams**: "Give dev teams the context to ship with confidence. Think smarter code reviews, deployment awareness, issue triage that actually understands what matters." |
| Other categories (not ours) | Apps for Business Teams (marketing, sales, HR, finance, support, legal); Apps for Specialized Industries (healthcare, finance, manufacturing, automotive, other fields) |
| Core requirement | Build on Forge **and integrate with at least one** of: Jira, Confluence, Jira Service Management, Bitbucket, Teamwork Graph, Rovo. We use Jira, Rovo, Teamwork Graph and (judge edition) Confluence |
| Eligibility (Official Rules) | Forge manifest with at least one Forge module; new, or rebuilt on Forge during the submission period |
| Official deadline | 22 Dec 2026, 12:00 PM PT = **23 Dec, 1:30 AM IST** |
| Our deadline | **22 Dec, 8:00 PM IST** (5.5 h buffer). Early eligible submission **20 Dec** (see participation prize) |
| Forge LLMs | Optional. Not turned on by default in the Forge CLI; you're charged only if your code calls the Forge LLM APIs; Codegeist gives no Forge LLM credits. **We don't use them: Rovo does our AI** |
| Total prize pool | $120,000+ plus other prizes |
| 1st place | **$15,000**, 3 winners. Also: 2 tickets per winning team to **Team 2027 (AMER)** (travel not included), recognition on Atlassian's blog, signed limited-edition **Atlassian Williams Racing** swag |
| 2nd place | **$8,000**, 3 winners. Opportunity to be featured in the winner announcement on the Atlassian blog |
| 3rd place | **$5,000**, 3 winners. Same blog opportunity |
| Grand prize split | **Confirmed (V14):** the prize table gives Qty "3 (1 per Category)" for First, Second **and** Third Place. So we compete against the other *Apps for Software Teams* entries for one 1st, one 2nd and one 3rd |
| Bonus prizes | 4 bonuses × **$1,500**, **6 winners each** (section 2.4) |
| **Prize cap** | **One submission can win at most one Grand Prize and one Bonus Prize** (Official Rules). We qualify for all four bonuses = four chances; we push hardest on Agents and MCP |
| Participation prize | Atlassian Developer Swag Pack, 300 winners, **first come, first served** to entrants of eligible submissions, while supplies last, **max 4 per submission**. We are 6: P1 decides the 4 names fairly (draw lots) |
| Devpost achievements | Badges on Devpost profiles (First online hackathon, X Hackathons level 1, Hackathon Winner level 1, Generalist). No effect on judging |
| Judges | A panel selected by the Sponsor; may be Atlassian employees or third parties, may not be listed, and may change. Judging may run in several rounds |
| Team size (V14) | **No limit in the rules.** A Team is any number of Eligible Individuals, but it must "appoint and authorize one individual (the Representative)" to enter the Submission. Our 6 are fine. **Ours is Aayush Singh** (decided 13 Dec) |
| Who gets the money (V14) | Prizes are paid to the **Representative** for a Team, and it is "the responsibility of the winning Entrant's Representative to allocate the Prize among their Team". Agree the split in writing **before** submitting. Non-US winners may need a **W-8BEN**; Required Forms are due 10 business days after they are sent |
| Age / country eligibility (V14) | Age of majority where you reside. Not open to residents of Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria, Sudan, Myanmar or any other OFAC-designated country, to people on US denied-party lists, or to employees/agents of Atlassian or Devpost and their immediate family or household. **No student-specific rule exists** — being a student neither helps nor hurts. India is eligible |
| Editing after submitting (V14) | **Yes, until the deadline.** "Prior to the end of the Submission Period, you may save draft versions… Once the Submission Period has ended, you may not make any changes or alterations to your Submission." After the deadline, changes are allowed only if the Sponsor permits them to remove infringing material, PII or something inappropriate. This is what makes the early 20 Dec submission (FD-009) safe |
| Judging & announcement (V14) | Judging 5 Jan 2027 (1:00 pm PT) – 3 Feb 2027 (5:00 pm PT); winners on or around 15 Feb 2027. **The install link and both apps must keep working until at least early February** — do not delete or break the deployment after 22 Dec |
| Stage One gate (V14) | Before scoring, a pass/fail round checks the Project "reasonably fits the theme and reasonably applies the required APIs/SDKs" |
| Multiple submissions (V14) | Allowed if each is "unique and substantially different". Not our plan: one submission, one codebase, two app IDs |
| Language (V14) | All submission materials in English, or an English translation of the video, description and testing instructions |
| Participation prize (V14) | Max 4 per Submission, and "the same Entrant can only win up to one Participation Prize no matter how many unique Submissions". First 300 Entrants of Eligible Submissions |
| Category reassignment (V14) | The Sponsor "reserve[s] the right to reassign a Project from one Category or Bonus Prize to another if applicable" |

> **FD-00A done, 11 Dec 2026:** the Official Rules were read in full at <https://codegeist2026.devpost.com/rules>
> (Sponsor: Atlassian Pty Ltd; Administrator: Devpost, Inc.). Rows marked **(V14)** come from that reading.
> The rules may be amended at any time by posting on the Hackathon Website — re-read them before submitting.
> Where the Official Rules and anything in this blueprint disagree, the Official Rules win.

**Judges test the app themselves.** The install link must work on a clean site, as a site admin, and a judge must be playing a drill within 30 seconds. The rules require the Project to "be capable of being successfully installed in a judge's test environment via an installation link" and to "function as depicted in the video".

### 2.2 The challenge theme, and how FireDrill answers it

The official challenge, in short: AI can think, but knowing what to do takes context. Atlassian's Teamwork Graph connects goals, work, people, decisions and outcomes "like associative memory for your organization". Build a Forge app that uses that context to help teams **ship with confidence**: surfacing the right knowledge at the right moment, connecting work across silos, or turning organisational data into a decision that moves work forward.

| Words from the brief | FireDrill feature that proves it | Where judges see it |
|---|---|---|
| "Surfacing the right knowledge at the right moment" | Outage matcher in the coding agent (MCP) + live-mode comment the moment an incident is filed | Video 2:30, 3:20 |
| "Connecting work across silos" | One drill joins Jira incidents, Confluence postmortems/runbooks and people from the Teamwork Graph | Rovo builds a drill; debrief "Ask next time" |
| "Turning organizational data into a decision" | "Don't restart the DB; set RETRY_JITTER=true"; readiness per service tells a lead which service to drill next | Matcher output; Readiness tab |
| "Associative memory for your organization" | A symptom recalls the past incident, its trap, its fix and who fixed it | Matcher, live mode, issue panel |
| "Ship with confidence" | Engineers practise before 2 AM and coding agents check incident history before risky changes | Debrief 55 → 100; MCP scene |
| Category: "issue triage that actually understands what matters" | Live mode: a new incident gets the matching past incident and the trap to avoid | Video 3:20 |
| Category: "deployment awareness" | MCP: before an agent restarts or changes a service, it asks FireDrill what went wrong last time | Video 2:30 |

**Use these phrases word for word** in the Devpost write-up and the video voice-over (P6). Judges score against this brief.

### 2.3 Judging criteria → what we must build (20% each)

> **Checked against the Official Rules, 11 Dec 2026 (V14):** the five criteria below are the Stage Two list,
> word for word, and they are "equally weighted". Two things the rules add: Stage Two only happens after a
> **Stage One pass/fail** round on whether the Project "reasonably fits the theme and reasonably applies the
> required APIs/SDKs"; and **ties are broken by the first criterion in the list**, Technological
> Implementation, then down the list in order. So the bring-your-own-incident path is both our weakest
> assumption and our tie-breaker — build it first, demo it loudest.

| Criterion | Official question (from the page) | What it means for us | Build/demo requirement |
|---|---|---|---|
| **Technological Implementation** | Does the app feel like a genuine, working, non-trivial implementation when tested, "not just a shallow wrapper or a single hardcoded demo path"? | Demo drills alone could look hardcoded | **Bring-your-own-incident path must work** (section 26 judge step 4). Generic engine plays any valid drill; matcher and live mode work on the judge's own issues; validator loop is real; list the unit-test count in Devpost |
| **Design** | Does the project deliver a complete, coherent product experience, not just a technical proof of concept? | Feels like a product, not a hack | First-run onboarding, Settings tab, every state designed, one visual language, help text, issue panel (section 17) |
| **Potential Impact** | A credible, specific case for solving a real problem for a real audience, and does the solution actually address it "based on what's demonstrated"? | Claims must be shown, not said | Audience named precisely: on-call engineers and the leads who onboard them, on software teams that track incidents in Jira. Show the problem being solved: score 55 → 100, MCP stops the restart, live mode warns before the trap. Every statistic in the pitch has a source link; **no invented numbers** (P6) |
| **Innovation/Idea** | How creative and novel is the concept, and does it differ from existing concepts? | Must state the difference | Comparison in Devpost and a 5-second card in the video: incident tools (Phoenix, Runframe, AfterIncident) manage incidents; incident.io game days run outside Jira; FireDrill turns your own Jira incident history into playable drills and pushes it into coding agents |
| **Presentation** | Does the video show the project working end to end? Does the pitch say what problem is solved, who it's for and why it matters? Is it easy to follow? | First 30 s decide a lot | Problem, who, why in the first 30 s; one continuous story; on-screen chapter titles; captions (section 27) |

### 2.4 Bonus prizes: official wording and our proof

| Bonus ($1,500, 6 winners each) | Official requirement (paraphrased) | Our module(s) | Proof for judges |
|---|---|---|---|
| ~~**Best Agents: Rovo/Assignable agents**~~ **Dropped 14 Dec (FD-059, no Rovo).** | A Forge app including the `rovo:agent` module, **or** the `rovo:agentConnector` module, **or** reusable `rovo:skill` and action modules that other agents can invoke as tools | `rovo:agent` (FireDrill Incident Coach) **+** `rovo:skill` (incident-to-drill) **+** 6 actions. Say in Devpost that the skill and actions are reusable by other Rovo agents | Video 1:50; Devpost line. "Assignable" agents: see V12 and section 3 |
| **Best app with Atlassian MCP** | A Forge app exposing an MCP server | `rovo:mcp` with 4 read-only tools | Video 2:30 (Claude Code); judge step 6 |
| **Best apps with Teamwork Graph integration** | Connects data into the graph **and/or** consumes data from the Teamwork Graph API | We **consume** (responders). An app can read the graph or provide a connector, not both, so we only read | Video 1:20, 3:50; Readiness note |
| **Best Marketplace published app** | Published to the Marketplace or submitted for listing; give the listing link or the Marketplace review-ticket link | Free, Jira-only Marketplace edition (App ID #2) | Review-ticket link in Devpost; on screen at 4:10 |

### 2.5 What to submit (official list) → owner

| Item | Official wording (short) | Owner | Where |
|---|---|---|---|
| Access | Installation link for judges and the review team, plus **all necessary instructions**; create the link by following Atlassian's "Start sharing your app" guide | P1 | Section 26 |
| Demo video | **Under 5 minutes**, shows the project and any relevant bonus-prize specifics, uploaded to **YouTube** and **public** | P6 | Section 27 |
| Category | Name the category and the bonus prizes; provide the materials each bonus needs (review-ticket link) | P1 | Section 26 |
| Explanation | Describe how the project meets the main technology requirement | P1 + P4 | Template in section 26 |
| Submit | Complete the **entire** Devpost form before the deadline | P1 | Section 26 |

### 2.6 Official build sessions

| Session | When / who | What it covers | Our action |
|---|---|---|---|
| **Explore Forge Remote Agents** (live, registration required) | Wed 3 Dec 2026, 2:30 PM PST (= Thu 4 Dec, 4:00 AM IST). Caterina Curti (Senior Developer Advocate) and Lars Klint (Principal Developer Advocate) | How Forge Remote Agents connect externally hosted AI agents to Jira, for the Assignable Agents bonus; a working agent demo, a starter-app walkthrough, resources | Already happened. P4 watches the recording if published, notes anything about assignable agents (V12). We don't build a remote agent (section 3) |
| **Build AI workflows with Atlassian Forge and Rovo** (recording) | Danny Thompson (Senior Developer Advocate) and Adam Moore (Group Product Manager, Forge); live Q&A after | Building AI workflows with Forge and Rovo; set up Forge first to build along | **P4 + P1 watch on Day 1**; write any change to this blueprint in section 2.7 |
| **Codegeist 2026 getting-started video** (official, shared by the team) | Atlassian Developer channel | Free developer site, Forge CLI setup, where the docs, Forge MCP server and community forum are, the `codegeist-2026` forum tag | Done: notes in section 2.7; setup steps in section 22 follow it |

### 2.7 Notes from the session videos (fill in on Day 1)

| Video | Watched by | What it said that affects us | Blueprint change needed? |
|---|---|---|---|
| Codegeist 2026 getting-started video | Team (transcript) | 1) Get a **free developer site** at go.atlassian.com/cloud-dev and build there, even if you have admin on a company site: "build, test and break things safely". Pick a unique site name (e.g. your team name); it becomes the site URL. 2) The site comes with **standard cloud editions of Jira, Confluence, Jira Service Management** and more. **Rovo, Teamwork Graph, Bitbucket and Compass need extra setup**: follow the guides in the developer docs. 3) **Forge CLI** is the main tool to scaffold, develop, tunnel and deploy; step-by-step at go.atlassian.com/forge-101: install Node.js → install the CLI → create an Atlassian API token → `forge login` → `forge create`. 4) Docs hub: developer.atlassian.com/platform/forge (UI Kit, Custom UI, manifest, API references for Jira, Confluence and Rovo modules). 5) **Forge MCP server** pairs your AI coding IDE with Forge docs and code samples. 6) **Atlassian Developer YouTube channel**: tutorials on Forge apps, custom Rovo agents, MCP, platform APIs, plus hackathon live streams and office hours. 7) Stuck or want architecture feedback: **community.developer.atlassian.com**, and **tag every question `codegeist-2026`** so the Atlassian team and mentors find it fast. 8) Register on Devpost, spin up the dev site, start building. Slogan: "Build with context, ship with confidence." | Yes, applied: section 22 setup uses cloud-dev first and the forge-101 steps; Rovo/TWG setup on the team site is a Day-1 task (V13); forum tag rule added to section 0 and CLAUDE.md; the slogan goes into the video close |
| Build AI workflows with Forge and Rovo | P4 | | |
| Explore Forge Remote Agents | P4 | | |

---

## 3. Platform facts (verified)

These were checked against Atlassian docs and developer-community posts in Dec 2026. Re-check anything marked ⚠ on Day 1 (section 30).

**Forge basics**
- Runtime: `nodejs22.x`. Node.js 22 LTS (22.23.4+) or 24 LTS on laptops.
- CLI: `npm install -g @forge/cli@latest`; login with an API token created as "API token with scopes" → Forge.
- Free test site: **go.atlassian.com/cloud-dev** (recommended in the official getting-started video; comes with standard Jira, Confluence and Jira Service Management; Rovo and Teamwork Graph need setup from the docs). `forge install --demo-site` (90 days) is a backup.
- Getting started: go.atlassian.com/forge-101. Docs hub: developer.atlassian.com/platform/forge. Help: community.developer.atlassian.com with the tag `codegeist-2026`.
- Coding agents get current Forge knowledge from the Forge MCP server `https://mcp.atlassian.com/v1/forge/mcp`, or in Claude Code: `/plugin install forge-skills@atlassian-forge-skills` (adds Forge skills, Forge MCP and the Atlassian Design System MCP).

**Rovo**
- `rovo:agent` lists `actions` and `skills`. Agent descriptions and prompts drive tool choice.
- `rovo:skill` (Preview): `key`, `source.dir` (a folder with `SKILL.md`), `dependencies.tools` (action keys). The SKILL.md `name` must equal the folder name; `allowed-tools` is space-separated and must include every tool in `dependencies.tools`. ⚠ Confirm whether the manifest block also accepts `name`/`description`; assume not.
- `rovo:mcp`: lists action keys under **`tools:`** (not `actions:`); `name` max 30 characters. Exposes the tools at `https://mcp.atlassian.com/forge/<appId>`. External MCP access is **off by default**; a site admin turns it on (Administration → Apps → Sites → Connected apps). Tool calls run with the invoking user's permissions.
- `app.rovo` metadata: `tag` **max 8 characters** (we use `fdrill`), `description` **max 100 characters**, `keywords`. Required for apps with `rovo:mcp`/`rovo:skill` from 5 Jan 2027; include it now. ⚠ Some older CLI versions rejected `app.rovo` in lint: use the latest CLI.
- Actions: `actionVerb` GET/CREATE/UPDATE/DELETE/TRIGGER; typed `inputs` (string, number, integer, boolean). ⚠ Check the maximum length of a string input (our `scenarioJson`).
- `rovo.open(...)` from `@forge/bridge` opens Rovo chat with a chosen agent and a pre-filled prompt. ⚠ Check the exact parameters.

**Teamwork Graph**
- Read API is in Preview. Calls run **only as the user**: `api.asUser().requestTeamworkGraph(...)` in the backend or `requestTeamworkGraph()` from `@forge/bridge` in the UI. **Never from triggers** (no user there).
- Scopes are **per object type**: `read:graph:<object>:<product>`, e.g. `read:graph:issue:jira`, `read:graph:project:jira`, `read:graph:user:atlassian`, `read:graph:team:atlassian`, `read:graph:page:confluence`. The old `read:graph:jira`/`read:graph:confluence` are being retired. You need a scope for every object type a query starts from or returns.
- Apps with these scopes may need an **org admin** to install: tell judges to install as admins.
- Query styles: curated queries and persisted Cypher queries. ⚠ Confirm query syntax and naming on Day 1 with a working "hello graph" query.
- An app can read the graph **or** provide a graph connector, not both. We only read.

**Marketplace and editions**
- Apps compatible with Jira + Confluence (`app.compatibility`) can be listed **only as paid**. Our Marketplace edition is Jira-only and free.
- Once an app is submitted for listing it can't be shared by install link. Judges need an install link. So: **two app IDs** from one codebase (section 19).

**Agents in Jira ("assignable agents")**
- Agents in Jira (beta): Rovo agents and third-party agents can be **assigned work items, @mentioned in comments and added to workflow transitions**. A site admin turns it on; needs Rovo and Jira Cloud Standard, Premium or Enterprise; each invocation uses Rovo credits. Custom Rovo agents appear in the assignee list through the agent's "Work items" surface in Rovo Studio.
- ⚠ Whether **our Forge `rovo:agent`** can be assigned Jira work items is unconfirmed: V12. If yes, it's a free extra demo (FD-037): assign an incident to "FireDrill Incident Coach" and it builds the drill.
- Remote agents (`rovo:agentConnector`): agents hosted on **your own infrastructure**, spoken to over A2A-style JSON-RPC, with the Forge app as middleware. Invocations: work-item assignment, comment @mention, workflow transition, manual trigger, Automation, Rovo chat. Adding it makes the app's system user non-mentionable.
- **We don't use `rovo:agentConnector`:** it needs an external server, which breaks our "no servers, data stays in Atlassian" story and is too much for our team in 12 days. `rovo:agent` + `rovo:skill` + actions already qualify for the Agents bonus.

**Other**
- Forge SQL is available (`sql:` module). ⚠ Generate the exact manifest block with `forge module add`; check the import path and migration API with the Forge MCP.
- Jira event trigger for new issues: `avi:jira:created:issue` (runs as the app).
- Forge Realtime is GA but **not needed**; don't use it.

---

## 4. Architecture

One Forge app. Three ways in (screens, Rovo, MCP) plus one trigger, one set of actions, one engine, one matcher.

```
           On-call engineer          Team lead                 Coding agent
                 │                       │                           │
                 ▼                       ▼                           ▼
        ┌──────────────── FireDrill for Jira (one Forge app) ──────────────────┐
        │  Jira screens            Rovo agent + skill          MCP server       │
        │  (War Room, Library,     (FireDrill Incident Coach)  (rovo:mcp)       │
        │   Readiness, panel)              │                       │            │
        │        │ resolvers               └──────────┬────────────┘            │
        │        ▼                                    ▼                         │
        │  ┌──────────────────────── 6 shared actions ──────────────────────┐   │
        │  └────────────────────────────────────────────────────────────────┘   │
        │        ▼                     ▼                        ▼               │
        │   Drill engine          Incident matcher         Context services     │
        │   (src/shared)          (src/shared)             (graph, jira,        │
        │        │                     ▲                    confluence, db)     │
        │        ▼                     │                        │               │
        │    Forge SQL  ◄──────  Live-mode trigger  ◄── New Jira incident       │
        └───────────────────────────────────────────────────────────────────────┘
                                         │
                        Jira · Confluence · Teamwork Graph
             (graph as the user; Jira/Confluence REST as fallback and in the trigger)
```

**Principles**
- `src/shared` = pure TypeScript: types, engine, score, validator, matcher, readiness. 100% unit-tested. No `@forge/*` imports.
- Actions and resolvers are thin: read data via `src/services`, call `src/shared`, format output.
- Rovo writes drill **drafts**; `validateScenario` decides legality; a human publishes.
- MCP exposes only read-only actions.
- Demo mode makes everything work on a fresh, single-user site.

---

## 5. Repository layout

```
firedrill/
  CLAUDE.md                     # agent rules (section 31); copy as AGENTS.md for Antigravity
  AGENTS.md
  README.md                     # setup + scripts
  docs/BLUEPRINT.md             # this file
  docs/TEAM_BRIEF.pdf           # the visual brief
  editions.json                 # app IDs + texts per edition (section 19)
  manifest.template.yml         # EDIT THIS (section 18)
  manifest.yml                  # GENERATED, never edit by hand (gitignored: run npm run build:judge)
  HANDOFF.md                    # the relay baton (AGENTS.md)
  docs/STATUS.md                # ticket board
  package.json
  tsconfig.json
  vitest.config.mts
  scripts/
    build-manifest.mjs          # section 19
  skills/
    incident-to-drill/SKILL.md  # section 20
  src/
    shared/                     # pure logic, no @forge imports (P2, P3)
      types.ts                  # section 6 — FROZEN
      engine.ts                 # applyChoice, startState (P2)
      score.ts                  # scoreAttempt, band (P2)
      validate.ts               # validateScenario (P2)
      matcher.ts                # normalise, matchIncidents (P3)
      readiness.ts              # readiness (P3)
      format.ts                 # text formatting for actions (P4)
    services/                   # Forge-facing data access
      db.ts                     # Forge SQL helpers + migrations (P2)
      jira.ts                   # Jira REST (P3)
      confluence.ts             # Confluence REST, judge edition only (P3)
      graph.ts                  # Teamwork Graph, asUser only (P3)
      demo.ts                   # demo seeder (P2)
      editionFlags.ts           # isJudgeEdition() etc. (P1)
    actions/                    # one file per action (P4)
      matchPastIncident.ts
      getVerifiedRunbook.ts
      findServiceResponders.ts
      getIncidentDetails.ts
      saveDrillScenario.ts
      getServiceReadiness.ts
    resolvers/
      index.ts                  # all resolvers (P5 War Room ones, P6 the rest)
    triggers/
      liveMode.ts               # (P4)
      privacyReport.ts          # weekly personal data report (P1)
    demo/                       # demo content as JSON (P2) — section 21
      drills/DRILL-101.json  DRILL-102.json  DRILL-103.json
      incidents.json
      responders.json
  static/
    main-ui/                    # React + Vite Custom UI (P5, P6)
      src/
        App.tsx                 # routes by module (project page vs issue panel)
        warroom/                # P5
        library/  readiness/  panel/   # P6
        lib/api.ts              # typed invoke() wrappers (P6 owns, all use)
  static/icons/firedrill.svg
  test/                         # vitest: shared/*.test.ts
```

**Branches:** ~~`p1-integration`, `p2-engine`, … PR into `main` daily~~ Replaced on 11 Dec by the **relay** in `AGENTS.md`: everyone works on `main`, small commits pushed often, `HANDOFF.md` passes the baton when a teammate's usage runs low. P1 still deploys and smoke-tests at 9 PM.

---

## 6. Contracts: `src/shared/types.ts`

Copy exactly. **Frozen** after Day 1.

```ts
// ===== Drills =====
export type ChoiceType = 'diagnostic' | 'cascade_trap' | 'root_fix';

export interface DrillChoice {
  id: string;                       // unique within the drill, e.g. 'c1b'
  label: string;                    // "Restart the primary database"
  outcomeType: ChoiceType;
  timeCostMinutes: number;          // diagnostic 1-5, trap 10-20, fix 1-5
  clueOrBlastMessage: string;       // clue (diagnostic), what broke (trap), what happened (fix)
  affectedServices: string[];       // traps: services that go DOWN; else []
  consultsKnowledge?: boolean;      // runbook / "who knows" choices: earn the +5 bonus
  nextNodeId: string | null;        // null = resolved (only for root_fix)
}

export interface DrillNode {
  nodeId: string;                   // 'n1'
  prompt: string;
  choices: DrillChoice[];           // 2-4
}

export interface DrillService {
  name: string;                     // 'checkout-api'
  dependsOn: string[];              // edges for the blast map
}

export interface DrillScenario {
  drillId: string;                  // 'DRILL-101'
  title: string;
  serviceName: string;              // primary service
  services: DrillService[];         // every service on the blast map
  initialDegraded: string[];        // amber at start, e.g. ['checkout-api', 'redis-cache']
  alert: { severity: 'Sev-1' | 'Sev-2' | 'Sev-3'; time: string; text: string };
  sourceIncidentId: string;         // 'INC-204' (incident ID, not necessarily a Jira key)
  targetMttrMinutes: number;        // 10
  startNodeId: string;              // 'n1'
  nodes: Record<string, DrillNode>;
  verifiedFixSummary: string;
  doNotRepeatWarning: string;
  runbookRef?: string;              // 'RB-checkout step 4' or a Confluence page id
  status: 'draft' | 'published';
  createdBy: 'demo' | 'rovo' | 'human';
  createdAt: string;                // ISO
}

// ===== Playing =====
export type ServiceStatus = 'healthy' | 'degraded' | 'down';

export interface PlayState {
  drillId: string;
  currentNodeId: string | null;     // null when resolved
  clockMinutes: number;
  serviceStatus: Record<string, ServiceStatus>;
  path: string[];                   // choice ids in order
  trapsHit: string[];               // choice ids of traps chosen
  consultedBeforeTrapOrFix: boolean;
  log: { choiceId: string; label: string; outcomeType: ChoiceType; message: string; clockAfter: number }[];
  resolved: boolean;
}

export type Band = 'ready' | 'practice' | 'gap';

export interface DrillAttempt {
  attemptId: string;
  drillId: string;
  accountId: string;
  path: string[];
  simulatedMttrMinutes: number;
  score: number;                    // 0-100
  band: Band;
  mistakesMade: string[];           // trap labels
  completedAt: string;
}

export interface Debrief {
  attempt: DrillAttempt;
  deductions: { points: number; reason: string }[];   // e.g. { points: -25, reason: 'Trap: Restart the primary database' }
  skippedKnowledge: string | null;  // e.g. 'Runbook RB-checkout step 2: check retry pattern before restarting anything'
  whoToAsk: string[];               // display names
  verifiedFixSummary: string;
}

// ===== Incident memory =====
export interface IncidentMemory {
  id: string;                       // 'INC-204'
  jiraIssueKey?: string;            // real Jira key if one exists
  service: string;
  title: string;
  symptoms: string;                 // free text used by the matcher
  trap: string;                     // what made it worse
  verifiedFix: string;
  postmortem?: string;              // free text (demo or Confluence/Jira)
  runbookRef?: string;
  drillId?: string;
  resolvedBy: { accountId: string; displayName: string }[];
  occurredAt: string;               // ISO
  isDemo: boolean;
}

export interface MatchResult {
  incidentId: string;
  title: string;
  score: number;                    // 0-100
  matchedTerms: string[];
  service: string;
  trap: string;
  verifiedFix: string;
  runbookRef?: string;
  drillId?: string;
}

// ===== Readiness =====
export interface Responder { accountId: string; displayName: string; drilled: boolean; isDemo: boolean; }

export interface ServiceReadiness {
  service: string;
  responders: Responder[];
  drilledCount: number;
  responderCount: number;
  lastDrillAt: string | null;
  publishedDrillIds: string[];
}

// ===== Validation =====
export interface ValidationResult { ok: boolean; errors: string[]; }
```

---

## 7. Drill engine spec

File `src/shared/engine.ts` (P2).

```ts
export function startState(s: DrillScenario): PlayState
export function applyChoice(s: DrillScenario, state: PlayState, choiceId: string): PlayState
export function servicesAfter(s: DrillScenario, state: PlayState): Record<string, ServiceStatus>
```

**startState:** clock 0; every service `healthy` except `initialDegraded` → `degraded`; `currentNodeId = startNodeId`; empty path/log; `consultedBeforeTrapOrFix = false`; `resolved = false`.

**applyChoice(choiceId):**
1. Throw `Error('drill already resolved')` if resolved; throw if `choiceId` isn't in the current node.
2. `clock += timeCostMinutes`; push to `path` and `log`.
3. If `consultsKnowledge` and no trap or fix chosen yet → `consultedBeforeTrapOrFix = true`.
4. `cascade_trap` → add to `trapsHit`; every service in `affectedServices` → `down`.
5. `root_fix` → `resolved = true`, `currentNodeId = null`, **all services → `healthy`**.
6. Otherwise `currentNodeId = nextNodeId` (may stay on the same node: loops allowed).
7. Return a **new** state object (never mutate the input).

The UI animates the difference between the old and new `serviceStatus` (degraded = amber, down = red, healthy = green).

---

## 8. Scoring spec

File `src/shared/score.ts` (P2).

```ts
export function scoreAttempt(s: DrillScenario, state: PlayState): { score: number; band: Band; deductions: {points:number;reason:string}[] }
export function band(score: number): Band
```

```
over        = max(0, clockMinutes - targetMttrMinutes)
overPenalty = floor(over / 5) * 10
trapPenalty = 25 * trapsHit.length
bonus       = consultedBeforeTrapOrFix ? 5 : 0
score       = clamp(100 - trapPenalty - overPenalty + bonus, 0, 100)
band        = score >= 85 ? 'ready' : score >= 60 ? 'practice' : 'gap'
```

Labels: `ready` = "On-call ready", `practice` = "Needs practice", `gap` = "Runbook gap flagged". Only resolved states are scored.

**Must-pass tests (DRILL-101):**
- Path `c1b, c2a, c3a` → clock 20, 1 trap → **55, gap**. Deductions: −25 trap, −20 time.
- Path `c1a, c2c, c3a` → clock 7, consulted → 100 + 5 capped → **100, ready**.
- Path `c1a, c2a, c3c, c3a` → clock 9 → **100, ready** (no bonus needed).
- Path `c1b, c2b, c3b, c3a` → clock 48, 3 traps → 100 − 75 − 70 → clamped **0, gap**.

---

## 9. Validator spec

File `src/shared/validate.ts` (P2). `validateScenario(input: unknown): ValidationResult`. Must accept **unknown JSON** (it validates Rovo's output). Each error is one short, specific English sentence that Rovo can act on, e.g. `"Node n2 choice c2b: nextNodeId 'n9' does not exist."`

Rules (each one = one unit test pass + one fail):
1. Shape: all required fields of `DrillScenario` present with correct types (status/createdBy may be missing; the action sets them).
2. `drillId` matches `/^DRILL-\d{3,4}$/`.
3. 2–6 nodes; `startNodeId` exists.
4. Every node has 2–4 choices; choice `id`s unique across the drill.
5. Every `nextNodeId` is either an existing node id or `null`; `null` only on `root_fix`; `root_fix` must have `null`.
6. At least one `root_fix`, reachable from the start.
7. Every node reachable from the start.
8. Every node can eventually reach a `root_fix` (no traps without escape).
9. Time costs: diagnostic 1–5, cascade_trap 10–20, root_fix 1–5.
10. Every `cascade_trap` has ≥1 `affectedServices`, and each is in `services`.
11. Every `diagnostic` has a non-empty `clueOrBlastMessage` (≥ 15 characters).
12. Every name in `initialDegraded` and every `dependsOn` entry is in `services`.
13. `targetMttrMinutes` between 5 and 30.
14. Labels ≤ 90 characters; prompts ≤ 240; messages ≤ 280.

---

## 10. Incident matcher spec

File `src/shared/matcher.ts` (P3).

```ts
export function normalise(text: string): string[]
export function matchIncidents(symptom: string, memory: IncidentMemory[], opts?: { service?: string; limit?: number }): MatchResult[]
```

**normalise:**
1. Split camelCase and PascalCase (`RedisTimeoutError` → `redis timeout error`), snake_case and kebab-case (keep the joined service name too: `checkout-api` → `checkout-api`, `checkout`, `api`).
2. Lower-case.
3. Drop tokens that are pure numbers, hex ≥ 6 chars, UUIDs, timestamps, or contain 3+ digits.
4. Drop stop words (`the a an and or of to in on at for is are was were be it this that with from by as`).
5. Drop tokens shorter than 2 characters.

**matchIncidents:**
- Corpus = for each incident: `title + ' ' + symptoms + ' ' + service`.
- TF-IDF weights over the corpus (smooth idf: `ln((N+1)/(df+1)) + 1`), cosine similarity between query and each incident → `text` in 0..1.
- `svc` = 1 if `opts.service` equals the incident service, or the incident service name appears in the symptom text; else 0.
- `err` = 1 if any `\w+(Error|Exception)` token in the raw symptom appears in the incident's raw symptoms (case-insensitive); else 0.
- `score = round(100 * (0.6 * text + 0.3 * svc + 0.1 * err))`.
- `matchedTerms` = query tokens present in the incident's tokens, highest weight first, max 6.
- Return sorted by score desc, top `limit` (default 3), omit score 0.

**Must-pass tests (demo incidents):**
- `"RedisTimeoutError checkout-api"` → INC-204 first, score ≥ 60.
- `"401 unauthorized after key rotation"` → INC-188 first.
- `"webhook queue backlog workers 100%"` → INC-231 first.
- `"the printer is out of paper"` → every score < 30.
- Live-mode threshold: comment only if top score ≥ 60.

---

## 11. Readiness spec

File `src/shared/readiness.ts` (P3).

```ts
export function readiness(service: string, responders: {accountId:string;displayName:string;isDemo:boolean}[], attempts: DrillAttempt[], drills: DrillScenario[], now: Date): ServiceReadiness
```

- `publishedDrillIds` = published drills whose `serviceName` equals `service`, ignoring letter case (Rovo and MCP callers type the name). The Readiness tab lists such spellings as one service.
- A responder is `drilled` if they have an attempt on one of those drills with `band === 'ready'` in the last 90 days.
- `lastDrillAt` = latest `completedAt` of any attempt on those drills, or `null`.
- Responders come from: demo mode → `responders.json`; real mode → Teamwork Graph (people assigned to resolved incidents of that service), falling back to Jira REST (assignees of resolved Incident issues with that component, or with no component when a published drill made from the issue names the service).
- **Never sort or present responders by score.** Sort by display name.

---

## 12. Data layer: Forge SQL

Owner P2 (`src/services/db.ts`). ⚠ Confirm the `@forge/sql` import, query and migration API with the Forge MCP; adapt the DDL to its dialect (MySQL-compatible).

```sql
CREATE TABLE IF NOT EXISTS drills (
  drill_id      VARCHAR(16)  PRIMARY KEY,
  title         VARCHAR(200) NOT NULL,
  service       VARCHAR(100) NOT NULL,
  source_id     VARCHAR(32)  NOT NULL,
  status        VARCHAR(16)  NOT NULL,          -- draft | published
  created_by    VARCHAR(16)  NOT NULL,          -- demo | rovo | human
  json          LONGTEXT     NOT NULL,          -- full DrillScenario
  updated_at    VARCHAR(32)  NOT NULL
);

CREATE TABLE IF NOT EXISTS attempts (
  attempt_id    VARCHAR(40)  PRIMARY KEY,
  drill_id      VARCHAR(16)  NOT NULL,
  account_id    VARCHAR(128) NOT NULL,
  path          TEXT         NOT NULL,          -- JSON array
  mttr          INT          NOT NULL,
  score         INT          NOT NULL,
  band          VARCHAR(16)  NOT NULL,
  mistakes      TEXT         NOT NULL,          -- JSON array
  completed_at  VARCHAR(32)  NOT NULL
);

CREATE TABLE IF NOT EXISTS incidents (
  id            VARCHAR(32)  PRIMARY KEY,       -- INC-204
  jira_key      VARCHAR(32),
  service       VARCHAR(100) NOT NULL,
  title         VARCHAR(300) NOT NULL,
  symptoms      TEXT         NOT NULL,
  trap          TEXT         NOT NULL,
  fix           TEXT         NOT NULL,
  postmortem    LONGTEXT,
  runbook_ref   VARCHAR(200),
  drill_id      VARCHAR(16),
  resolved_by   TEXT         NOT NULL,          -- JSON array of {accountId, displayName}
  occurred_at   VARCHAR(32)  NOT NULL,
  is_demo       BOOLEAN      NOT NULL
);

CREATE TABLE IF NOT EXISTS live_comments (
  issue_key     VARCHAR(32)  PRIMARY KEY,
  incident_id   VARCHAR(32)  NOT NULL,
  posted_at     VARCHAR(32)  NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  k             VARCHAR(64)  PRIMARY KEY,
  v             TEXT         NOT NULL
);
```

Helpers (all async, all return shared types): `getDrill(id)`, `listDrills({status?, service?})`, `upsertDrill(s)`, `insertDrill(s)` (false if the ID is taken), `publishDrill(id)`, `nextDrillId()` (DRILL-104, 105, …), `insertAttempt(a)`, `listAttempts({drillIds})`, `listIncidents()`, `upsertIncident(i)`, `hasLiveComment(key)`, `claimLiveComment(key, incidentId)` (false if already claimed), `releaseLiveComment(key)`, `getSetting(k)`, `setSetting(k, v)`, `runMigrations()`.

Settings keys: `demoMode` (`"true"`/`"false"`), `matchThreshold` (`"60"`), `incidentIssueType` (`"Incident"`), `incidentLabel` (`"incident"`), `onboarded` (`"true"` after first run).

**What counts as an incident (important for judges):** a judge's fresh Jira Software site usually has **no "Incident" issue type** (that type comes with Jira Service Management). So an issue is an incident if its type is `incidentIssueType` **or** it has the label `incidentLabel`. Build JQL dynamically: include `issuetype = "<type>"` **only if that type exists** on the site (check `GET /rest/api/3/issuetype` and cache it per installation: Forge can reuse one running instance for several sites), because JQL with an unknown issue type returns an error. Always include `labels = "<label>"`. Shared helper: `isIncident(issue, settings)` in `src/services/jira.ts`.

**Real-mode incident memory.** `listMergedIncidents()` starts with the caller's current Jira search
(`(<type clause if the type exists> OR labels = "incident") AND statusCategory = Done ORDER BY resolved DESC`, max 100).
Use the Jira key as `id`, the summary and description as `symptoms`, and the current `Trap:` and `Fix:` lines
for guidance. The first component is the service. Without a component it is `general` until a drill for that
issue is published, then the drill's `serviceName`. An empty or failed search excludes all cached real incidents. Demo mode can still add
the seeded incidents. A visible Jira issue takes precedence if its key matches a demo ID.

**Draft review.** A Rovo save stores a draft. For a new Jira source, cache only the issue snapshot
visible to the user. Leave existing incident records intact. For matches, details, runbooks and
Live Mode, resolve drill links and missing guidance from published scenarios for that source.
Ignore cached links and proposed fixes from older draft saves. If several drills qualify, link the
highest numbered published drill. IDs increase on creation and the schema has no publication
timestamp. Preserve the source's own guidance and suppress lines removed from Jira. A pending
replacement leaves the earlier published drill in place. Runbooks can also include other published
drills for the service.

---

## 13. Actions (MCP)

> FD-059: the last two rows (`get-incident-details`, `save-drill-scenario`) and the agent are removed. Their logic lives on as
> `loadIncidentDetails` and `saveDraftScenario` in `src/services/drafting.ts`, called by the `draftDrillFromIncident` resolver.

Owner P4 (`src/actions/*`). Each handler:
- reads its inputs from the payload (⚠ confirm the payload shape with the Forge MCP: inputs are expected as top-level properties of the first argument);
- returns **plain text first, then a fenced JSON block** with the structured result;
- never throws to the user: on error return `"FireDrill couldn't … because …. Try …."`;
- never invents IDs, people or fixes.

| Key | Verb | Inputs | Does | Returns (JSON part) | Exposed via |
|---|---|---|---|---|---|
| `match-past-incident` | GET | `symptom` | `listIncidents()` → `matchIncidents(symptom)` | `MatchResult[]` (top 3) | agent, **MCP** |
| `get-verified-runbook` | GET | `serviceName` | Incidents + published drills for the service; Confluence runbook excerpt in judge edition | `{ service, verifiedSteps[], knownTraps[], runbookRef }` | agent, **MCP** |
| `find-service-responders` | GET | `serviceName` | Graph (as user) or demo responders → `readiness()` | `ServiceReadiness` | agent, **MCP** |
| `get-service-readiness` | GET | `serviceName` | same data, summary-first wording | `ServiceReadiness` | agent, **MCP** |
| `get-incident-details` | GET | `issueKey` (Jira key or incident ID) | Incident memory + Jira issue + postmortem (Jira text, plus the Confluence page in judge edition) + known services | `{ incident, postmortem, services[], schemaReminder }` | agent, skill |
| `save-drill-scenario` | CREATE | `issueKey`, `scenarioJson` | Parse JSON → refuse a source the user cannot open (enabled demo incidents are allowed) → set `drillId = nextDrillId()`, `status='draft'`, `createdBy='rovo'`, `sourceIncidentId=issueKey`, `createdAt` → `validateScenario` → if valid, insert the draft (with the next free ID if that one was just taken) and cache a new Jira source as described in section 12 | `{ ok:true, drillId }` or `{ ok:false, errors[] }` | agent, skill |

**Text templates** (in `src/shared/format.ts`):

`match-past-incident`, top result ≥ 60 (example output: every value comes from the match, never hardcoded):
```
Best match: INC-204 (91%) — "Checkout latency +400%: Redis retry storm" on checkout-api.
DO NOT: restart the primary DB or Redis; last time it caused a cascade to orders-api and billing-worker.
VERIFIED FIX: set RETRY_JITTER=true in checkout-api config (runbook RB-checkout, step 4).
Practise it: DRILL-101. People who fixed it before: Priya Nair (demo).
```
No match ≥ 30: `No past incident matches "<symptom>". FireDrill has <N> incidents in memory.`

`save-drill-scenario` fail:
```
The drill was NOT saved. Fix these and call save-drill-scenario again:
1. Node n2 choice c2b: nextNodeId 'n9' does not exist.
2. ...
```

---

## 14. Resolvers (screens → backend)

> FD-059 adds one resolver, `draftDrillFromIncident({ issueKey })` → `{ ok: true, drillId, title, serviceName }` or
> `{ ok: false, errors[] }`. It is the only way to create a draft now.

All in `src/resolvers/index.ts` with `@forge/resolver`. UI calls them through typed wrappers in `static/main-ui/src/lib/api.ts`.

| Resolver | Payload | Returns | Owner |
|---|---|---|---|
| `getContextInfo` | – | `{ moduleKey, issueKey?, projectKey?, isJudgeEdition, demoMode }` | P6 |
| `listDrills` | `{ status? }` | `DrillScenario[]` (summary fields ok) | P6 |
| `getDrill` | `{ drillId }` | `DrillScenario` | P5 |
| `startAttempt` | `{ drillId }` | `PlayState` | P5 |
| `choose` | `{ drillId, state, choiceId }` | `PlayState` (server runs `applyChoice`) | P5 |
| `finishAttempt` | `{ drillId, state }` | `Debrief` (saves the attempt) | P5 |
| `publishDrill` | `{ drillId }` | `{ ok }` | P6 |
| `getReadiness` | `{ service? }` | `ServiceReadiness[]` (all services if none given) | P6 |
| `getIssueMatch` | `{ issueKey }` | `{ matches: MatchResult[], isIncident }` | P6 |
| `loadDemoDrills` | – | `{ drills, incidents }` counts | P6 (calls P2's seeder) |
| `clearDemo` | – | `{ ok }` | P6 |
| `getSettings` | – | `{ demoMode, matchThreshold, incidentIssueType, incidentLabel, onboarded, issueTypeExists }` | P6 |
| `saveSettings` | partial settings | `{ ok }` | P6 |
| `listIncidentIssues` | – | recent incident issues `{ key, summary, resolved }[]` for the "New drill from incident" picker | P6 |

The client may run `applyChoice` locally for instant animation, but the **server result is the truth** and `finishAttempt` re-scores from the path.

---

## 15. Live mode (Jira trigger)

Owner P4 (`src/triggers/liveMode.ts`). Runs **as the app** (no Teamwork Graph).

1. Event `avi:jira:created:issue` → get the issue key from the event.
2. GET the issue (asApp): `issuetype`, `summary`, `description`, `components`.
3. Stop unless `isIncident(issue, settings)`: type is `incidentIssueType` **or** label `incidentLabel` (section 12). Note: if the judge adds the label after creating the issue, `created` won't fire again; the judge steps say to add the label while creating.
4. Stop if `hasLiveComment(issueKey)`.
5. `matchIncidents(summary + description text, listIncidents(), { service: first component name })`, using only demo incidents and incidents from the new issue's own project. The app can read projects that the issue's readers cannot.
6. Stop unless top score ≥ `matchThreshold` (60).
7. Stop if `claimLiveComment(issueKey, incidentId)` returns false: another delivery of this event is posting. Otherwise POST one comment (ADF) with the template from section 13, ending with: *"— FireDrill (automatic, posted once). Practise it: <the matched incident's drillId>."* If the match has no drill, end with *"No drill yet: open the FireDrill panel → Turn into drill."* **Never hardcode a drill ID.**
8. If Jira refuses the comment, `releaseLiveComment(issueKey)` so a later delivery can try again.

Never comment twice. Never comment on non-incidents. Log errors, never throw.

**Weekly personal data report** (`src/triggers/privacyReport.ts`, P1). A daily scheduled trigger does nothing until 7 days have passed since the last successful report (`settings.privacyReportedAt`), so a failed run is retried the next day and a redeploy never reports early. It then:

1. Erases assignees that versions before 13 Dec saved in `incidents.resolved_by` (demo rows stay).
2. Sends each real player's account ID with the date of their oldest attempt to [`privacy.reportPersonalData`](https://developer.atlassian.com/platform/forge/runtime-reference/privacy-api/). Demo players and `unknown` are left out.
3. Deletes the attempts of accounts returned as `closed`. `updated` needs nothing, because no profile data is stored.

---

## 16. Teamwork Graph, Jira and Confluence access

Owner P3 (`src/services/graph.ts`, `jira.ts`, `confluence.ts`).

| Need | First choice (user flows) | Fallback / trigger |
|---|---|---|
| People who resolved a service's incidents | Teamwork Graph as user: users assigned to resolved incident work items of that service/project | Jira REST: assignees of resolved Incident issues with that component |
| Pages linked to an incident (postmortem) | Jira remote links: Confluence pages linked to the work item (judge edition), added to the Jira description | Confluence page with the exact incident key in its title (judge edition); Jira description alone (marketplace) |
| Incident list | Jira REST JQL (section 12) | – |
| Runbook text | Confluence page by `runbookRef` (judge edition) | Demo text / incident `verifiedFix` |

**Edition flags** (`src/services/editionFlags.ts`): `isJudgeEdition()` is set at build time (section 19) via an env-style constant; all Confluence calls are skipped in the Marketplace edition.

**Day-1 proof (P3 + P1):** one working Teamwork Graph query from a resolver as the user, returning at least one user for an issue. Record the exact working code in `docs/GRAPH_NOTES.md` for everyone.

---

## 17. UI spec

`static/main-ui`: React 18 + Vite + TypeScript + Atlaskit (`@atlaskit/*` components, `@atlaskit/tokens`). One bundle; `App.tsx` picks the view from `getContextInfo().moduleKey`.

### First run (P6): onboarding
Shown once (until `onboarded = true`) over the project page: three short cards, then two buttons.
1. "Practise real outages before 2 AM": War Room picture.
2. "Your incidents become drills": FireDrill drafts (no AI), you publish.
3. "The fix finds you next time": matcher in your coding agent + live mode.
Buttons: **Try the demo drills** (calls `loadDemoDrills`, opens DRILL-101) and **Use my own incidents** (opens Settings). A "Skip" link. Must not slow the 30-second path: the first button goes straight into a drill.

### Project page (`firedrill-war-room`): four tabs
**War Room · Drill Library · Readiness · Settings**

**War Room (P5): dark ops look, the wow moment**
- Header: drill title, simulated clock (`MM:00`, monospace, orange), "N traps hit" pill.
- Left: red alert box (severity, time, text) → step label "Step 2 of 3 · <prompt>" → choice buttons (every choice shows `?` until chosen, then its cost, so the label never gives a trap away) → clue log (monospace, newest last; trap lines red).
- Right: **blast map**: services as rounded boxes laid out in layers from `dependsOn` (top = primary service); edges as lines; colours: healthy green, degraded amber, down red; status changes animate within 1 s (CSS transition + short pulse). Legend below.
- After `root_fix`: everything turns green, clock stops, then the **Debrief** panel: score badge with band label, deductions list, "You skipped: …", "Ask next time: …", verified fix, buttons Replay / Open runbook.
- Drill picker when no drill is selected: cards for published drills.

**Drill Library (P6)**
- List: ID, title, service, status pill (Draft / Published), times played.
- Drafts show validation ticks (re-run `validateScenario` client-side): "✓ 3 steps · ✓ exactly 1 root fix · ✓ every choice leads somewhere · ✓ 2 traps with blast effects · ✓ clues on every diagnostic". Buttons Preview (plays it in War Room) / Publish.
- Empty state: "No drills yet" + big **Load Demo Drills** button. Also a small "Clear demo data" link.
- **+ New drill from an incident** button: picker of recent incident issues (`listIncidentIssues`) → **Turn into drill** calls `draftDrillFromIncident` and the draft appears in the list (FD-059; it used to open Rovo chat). This makes the bring-your-own path one click.

**Readiness (P6)**
- Table per service: service, "2 of 5" pill (green all, amber some, red none), last drill date, published drills. Expand row → responder names with drilled ✓/–. Note under table: "Responders = people who resolved this service's incidents (Teamwork Graph)." No ranking.

**Settings (P6)**
- How FireDrill recognises incidents: issue type (dropdown of the site's types; shows "not on this site" if `Incident` is missing) and label (default `incident`).
- Live-mode match threshold (slider 40–90, default 60).
- Demo data: status + Load / Clear buttons.
- MCP: the server URL `https://mcp.atlassian.com/forge/<appId>` with a Copy button and the three admin steps to enable external MCP.
- Short "Privacy" text: data stays in Forge SQL; no external servers; drafts need a human to publish; no people rankings.

### Issue panel (`firedrill-issue-panel`, P6)
- If the issue is an incident (`isIncident`: type or label): best match card (incident, %, trap, fix, drill link) + "Turn into drill" button (calls `draftDrillFromIncident`; FD-059) + responders for its component.
- Otherwise: one line "FireDrill shows matches on incidents. Add the label `incident` to use it here."

### Rules
- Atlaskit everywhere except the War Room interior.
- Light + dark mode via tokens.
- Loading = skeletons; errors = section message with a retry.
- 1280 px wide must look right; no horizontal scroll.
- A judge must be able to go install → demo button → playing DRILL-101 in under 30 seconds.

---

## 18. Manifest template

`manifest.template.yml` (P1) is the source of truth; this copy is a guide and may lag it, so never paste it over the real file. Lines ending in `# judge-only` are removed for the Marketplace edition by the build script. ⚠ Run `forge lint` on the generated file on Day 1 and fix syntax only, never meaning.

```yaml
app:
  id: "{{APP_ID}}"
  runtime:
    name: nodejs22.x
  compatibility:                          # judge-only
    jira:                                 # judge-only
      required: true                      # judge-only
    confluence:                           # judge-only
      required: false                     # judge-only
  rovo:
    tag: fdrill
    description: "{{ROVO_DESCRIPTION}}"
    keywords:
      - incident
      - gameday
      - runbook
      - oncall

modules:
  jira:projectPage:
    - key: firedrill-war-room
      resource: main-ui
      resolver:
        function: main-resolver
      title: FireDrill War Room
  jira:issuePanel:
    - key: firedrill-issue-panel
      resource: main-ui
      resolver:
        function: main-resolver
      title: FireDrill
      icon: resource:icons;firedrill.svg
  trigger:
    - key: firedrill-live-mode
      function: live-mode-fn
      events:
        - avi:jira:created:issue
  scheduledTrigger:
    - key: firedrill-privacy-report
      function: privacy-report-fn
      interval: day
  sql:
    - key: firedrill-db
      engine: mysql                       # V2: required by forge lint
  rovo:agent:
    - key: firedrill-coach-agent
      name: FireDrill Incident Coach
      description: Builds outage drills from past incidents, matches live symptoms to verified fixes, and finds responders.
      prompt: |
        You are FireDrill, an incident readiness coach for Jira.
        Always call your actions before answering. Never invent incident IDs, drill IDs, fixes or people.
        If someone describes a live error, call match-past-incident first and state the trap to avoid before anything else.
        To build a drill, follow the incident-to-drill skill: call get-incident-details, write a DrillScenario JSON,
        call save-drill-scenario, and if it returns errors fix exactly those and call it once more.
        Saved drills are drafts. Tell the user to review and publish them in the Drill Library.
        Never rank or compare individual people. Talk about readiness per service.
      conversationStarters:
        - Turn the last resolved incident into a drill
        - What happened last time checkout-api was slow?
        - Who is ready to respond for auth-service?
      skills:
        - incident-to-drill
      actions:
        - match-past-incident
        - get-verified-runbook
        - find-service-responders
        - get-incident-details
        - save-drill-scenario
        - get-service-readiness
  rovo:skill:
    - key: incident-to-drill
      source:
        dir: skills/incident-to-drill
      dependencies:
        tools:
          - get-incident-details
          - save-drill-scenario
          - match-past-incident
          - find-service-responders
  rovo:mcp:
    - key: firedrill-mcp
      name: FireDrill MCP
      tools:
        - match-past-incident
        - get-verified-runbook
        - find-service-responders
        - get-service-readiness
  action:
    - key: match-past-incident
      name: Match Past Incident
      function: match-past-incident-fn
      actionVerb: GET
      description: Matches an error message, stack trace keyword or service name against past incidents. Returns the trap to avoid and the verified fix. Call this before changing code or restarting anything during an outage.
      inputs:
        symptom:
          title: Error or symptom
          type: string
          required: true
          description: Error text, metric spike or service name, e.g. RedisTimeoutError checkout-api
    - key: get-verified-runbook
      name: Get Verified Runbook
      function: get-verified-runbook-fn
      actionVerb: GET
      description: Returns verified mitigation steps and known traps for a service.
      inputs:
        serviceName:
          title: Service name
          type: string
          required: true
          description: Service or component name, e.g. checkout-api
    - key: find-service-responders
      name: Find Service Responders
      function: find-responders-fn
      actionVerb: GET
      description: Returns people who resolved this service's past incidents and whether they have passed its drill.
      inputs:
        serviceName:
          title: Service name
          type: string
          required: true
          description: Service or component name, e.g. checkout-api
    - key: get-service-readiness
      name: Get Service Readiness
      function: service-readiness-fn
      actionVerb: GET
      description: Returns how many responders for a service have passed its drill, and when it was last drilled.
      inputs:
        serviceName:
          title: Service name
          type: string
          required: true
          description: Service or component name, e.g. auth-service
    - key: get-incident-details
      name: Get Incident Details
      function: get-incident-details-fn
      actionVerb: GET
      description: Returns a resolved incident with its postmortem, runbook text and affected services, for building a drill.
      inputs:
        issueKey:
          title: Incident key
          type: string
          required: true
          description: Jira issue key or incident ID, e.g. INC-251
    - key: save-drill-scenario
      name: Save Drill Scenario
      function: save-drill-scenario-fn
      actionVerb: CREATE
      description: Validates a DrillScenario JSON and saves it as a draft drill. Returns the new drill ID, or a numbered list of validation errors to fix.
      inputs:
        issueKey:
          title: Source incident key
          type: string
          required: true
          description: The incident the drill is based on, e.g. INC-251
        scenarioJson:
          title: Scenario JSON
          type: string
          required: true
          description: A DrillScenario object as JSON text, following the incident-to-drill skill schema
  function:
    - key: main-resolver
      handler: resolvers/index.handler
    - key: live-mode-fn
      handler: triggers/liveMode.handler
    - key: privacy-report-fn
      handler: triggers/privacyReport.handler
    - key: match-past-incident-fn
      handler: actions/matchPastIncident.handler
    - key: get-verified-runbook-fn
      handler: actions/getVerifiedRunbook.handler
    - key: find-responders-fn
      handler: actions/findServiceResponders.handler
    - key: service-readiness-fn
      handler: actions/getServiceReadiness.handler
    - key: get-incident-details-fn
      handler: actions/getIncidentDetails.handler
    - key: save-drill-scenario-fn
      handler: actions/saveDrillScenario.handler

resources:
  - key: main-ui
    path: static/main-ui/dist
  - key: icons
    path: static/icons

permissions:
  scopes:
    - read:jira-work
    - write:jira-work                     # one live-mode comment
    - read:jira-user
    - storage:app
    - report:personal-data                # account IDs of players, see privacyReport.ts
    - read:graph:issue:jira
    - read:graph:user:atlassian
    - read:confluence-content.summary     # judge-only
    - read:confluence-content.all         # judge-only
    - search:confluence                   # judge-only
```

---

## 19. Editions and the build script

Two app IDs from one codebase (reason: section 3, Marketplace).

`editions.json` (P1 fills the IDs after `forge register` twice):

```json
{
  "judge": {
    "appId": "ari:cloud:ecosystem::app/REPLACE-JUDGE-ID",
    "rovoDescription": "Incident drills from Jira incidents and Confluence postmortems, plus MCP outage matching.",
    "isJudgeEdition": true
  },
  "marketplace": {
    "appId": "ari:cloud:ecosystem::app/REPLACE-MARKETPLACE-ID",
    "rovoDescription": "Incident drills from Jira incidents, plus MCP outage matching and responder readiness.",
    "isJudgeEdition": false
  }
}
```

Both descriptions are under 100 characters. Keep them that way.

`scripts/build-manifest.mjs`:

```js
#!/usr/bin/env node
// Usage: node scripts/build-manifest.mjs --edition=judge|marketplace
import { readFileSync, writeFileSync } from 'node:fs';

const arg = process.argv.find(a => a.startsWith('--edition='));
const edition = arg ? arg.split('=')[1] : '';
const editions = JSON.parse(readFileSync('editions.json', 'utf8'));
const cfg = editions[edition];
if (!cfg) { console.error('Use --edition=judge or --edition=marketplace'); process.exit(1); }
if (cfg.rovoDescription.length > 100) { console.error('rovoDescription > 100 chars'); process.exit(1); }

let lines = readFileSync('manifest.template.yml', 'utf8').split('\n');
lines = edition === 'judge'
  ? lines.map(l => l.replace(/\s+# judge-only\s*$/, ''))
  : lines.filter(l => !/#\s*judge-only\s*$/.test(l));

const out = lines.join('\n')
  .replace('{{APP_ID}}', cfg.appId)
  .replace('{{ROVO_DESCRIPTION}}', cfg.rovoDescription.replace(/"/g, '\\"'));

writeFileSync('manifest.yml', '# GENERATED by scripts/build-manifest.mjs — do not edit\n' + out);
writeFileSync('src/services/edition.generated.ts',
  `// GENERATED — do not edit\nexport const IS_JUDGE_EDITION = ${cfg.isJudgeEdition};\n`);
console.log(`manifest.yml built for ${edition}`);
```

`package.json` scripts (P1):

```json
{
  "scripts": {
    "test": "node scripts/ensure-edition.mjs && vitest run",
    "typecheck": "node scripts/ensure-edition.mjs && tsc --noEmit",
    "ui:build": "npm --prefix static/main-ui run build",
    "build:judge": "node scripts/build-manifest.mjs --edition=judge",
    "build:marketplace": "node scripts/build-manifest.mjs --edition=marketplace",
    "deploy:judge": "npm run build:judge && npm test && npm run typecheck && npm run ui:build && forge lint && forge deploy",
    "deploy:marketplace": "npm run build:marketplace && npm test && npm run typecheck && npm run ui:build && forge lint && forge deploy -e production"
  }
}
```

`forge deploy` uses the app ID in the generated manifest. Both deployment scripts generate
the target manifest and runtime flag before tests, typechecking and the UI build. Each step
must succeed before the next one runs. Judge uses the configured default Forge environment.
Check it with `forge settings list` before deploying. Marketplace targets production.
For an offline check, run `npm test -- test/tooling/deploy-editions.test.mjs`.

---

## 20. Rovo skill: SKILL.md

> **Removed 14 Dec (FD-059).** `skills/incident-to-drill/` is deleted; kept here only as history.

`skills/incident-to-drill/SKILL.md` (P4). The folder name must equal `name`.

````markdown
---
name: incident-to-drill
description: Turn a resolved Jira incident into a playable FireDrill scenario, and warn about known outage traps during live errors.
allowed-tools: get-incident-details save-drill-scenario match-past-incident find-service-responders
---

# Incident to drill

## When to use
- The user asks to turn an incident into a drill, practise an incident, or create a GameDay.
- The user describes a live error (then do step 6 first).

## Procedure
1. Call get-incident-details with the issueKey.
2. Read what happened, the wrong move people made (the trap), and the verified fix. The postmortem field can hold both the Jira text and a Confluence page: use both, and prefer the page for the cause and the timeline.
3. Write ONE DrillScenario as JSON (schema below):
   - 3 nodes (n1, n2, n3); 3-4 choices each; choice ids c1a, c1b, ... unique.
   - The real trap people fell into is a cascade_trap with the services it broke in affectedServices.
   - Add one more plausible trap in a later step.
   - The verified fix is the only root_fix, in the last step, nextNodeId null.
   - Every diagnostic has a realistic clue: a log line with numbers, or a metric with normal vs current values.
   - At least one choice has consultsKnowledge true (read the runbook / ask who knows this service).
   - Time costs: diagnostic 2, trap 15, fix 3. targetMttrMinutes 10.
   - services lists every service mentioned, with dependsOn edges; initialDegraded = the primary service and its broken dependency.
   - drillId "DRILL-000" (the app replaces it). Leave status and createdBy out.
4. Call save-drill-scenario with the issueKey and the JSON as text.
5. If it returns errors, fix exactly those errors and call save-drill-scenario once more. If it fails again, show the errors and stop.
6. Live error: call match-past-incident with the error text first. Say the trap to avoid before anything else, then the verified fix.
7. Finish by telling the user the draft drill ID and that a person must review and publish it in the Drill Library.

## Rules
- Never invent incident IDs, people, or fixes that are not in the incident details.
- Never rank or compare people.

## DrillScenario schema
<paste the DrillChoice, DrillNode, DrillService and DrillScenario interfaces from src/shared/types.ts>

## Example
<paste src/demo/drills/DRILL-101.json>
````

---

## 21. Demo data (full)

Owner P2. Files under `src/demo/`. Loaded by `loadDemoDrills` (sets `demoMode = true`). Demo responders are fictional and always shown with "(demo)".

### `src/demo/responders.json`

```json
[
  { "accountId": "demo-priya",  "displayName": "Priya Nair (demo)",   "services": ["checkout-api", "redis-cache"] },
  { "accountId": "demo-arjun",  "displayName": "Arjun Mehta (demo)",  "services": ["auth-service", "api-gateway", "checkout-api"] },
  { "accountId": "demo-sara",   "displayName": "Sara Thomas (demo)",  "services": ["webhook-worker", "message-queue"] },
  { "accountId": "demo-kabir",  "displayName": "Kabir Rao (demo)",    "services": ["checkout-api", "orders-api"] },
  { "accountId": "demo-meera",  "displayName": "Meera Iyer (demo)",   "services": ["checkout-api", "billing-worker", "auth-service"] },
  { "accountId": "demo-dev",    "displayName": "Dev Kapoor (demo)",   "services": ["auth-service", "checkout-api", "webhook-worker"] }
]
```

Demo attempts seeded so readiness looks real: Priya and Kabir passed DRILL-101 (`ready`); Sara and Dev passed DRILL-103; nobody passed DRILL-102. Result: checkout-api **2 of 5**, auth-service **0 of 3**, webhook-worker **2 of 2**. Seed attempt dates relative to today (e.g. 8 and 3 days ago) so they stay inside the 90-day window.

### `src/demo/incidents.json`

```json
[
  {
    "id": "INC-204", "service": "checkout-api",
    "title": "Checkout latency +400%: Redis retry storm",
    "symptoms": "checkout-api p95 latency 2.1s, RedisTimeoutError 1240/min, redis-cache clients 812 (normal 120), error rate 3%",
    "trap": "Restarting the primary DB dropped in-flight orders and took down orders-api and billing-worker.",
    "verifiedFix": "Set RETRY_JITTER=true in checkout-api config so Redis retries are spread out.",
    "postmortem": "On 14 Oct a config change set every checkout client to retry Redis at exactly 100 ms. Retries synchronised into a storm, Redis connections rose from 120 to 812 and latency rose 400%. On-call restarted the primary database, which dropped 400 in-flight orders and broke orders-api and billing-worker for 40 minutes. Priya Nair found the synchronised retries in the connection pool and enabled retry jitter; latency recovered in 2 minutes. Total outage: 2h03m.",
    "runbookRef": "RB-checkout step 4", "drillId": "DRILL-101",
    "resolvedBy": [{ "accountId": "demo-priya", "displayName": "Priya Nair (demo)" }],
    "occurredAt": "2026-10-14T02:07:00Z", "isDemo": true
  },
  {
    "id": "INC-188", "service": "auth-service",
    "title": "401 Unauthorized spike after signing-key rotation",
    "symptoms": "401 unauthorized rose from 0.1% to 38% after key rotation, tokens signed with old key kid=2026-11 rejected, api-gateway auth failures",
    "trap": "Flushing all user sessions logged out every user, including those who were fine.",
    "verifiedFix": "Roll back to the previous key version, then re-rotate with a 24-hour dual-key grace window.",
    "postmortem": "A scheduled rotation replaced the signing key without a grace window, so the verifier rejected every token signed with the old key. On-call flushed all sessions, logging out 100% of users and flooding support. Arjun Mehta rolled back the key version and re-rotated with a 24-hour dual-key window. Outage: 1h10m.",
    "runbookRef": "RB-auth step 3", "drillId": "DRILL-102",
    "resolvedBy": [{ "accountId": "demo-arjun", "displayName": "Arjun Mehta (demo)" }],
    "occurredAt": "2026-09-02T09:12:00Z", "isDemo": true
  },
  {
    "id": "INC-231", "service": "webhook-worker",
    "title": "Webhook queue backlog exhausting workers",
    "symptoms": "webhook queue depth 48000 (normal under 500), workers 100% busy, partner-api timeouts 28s, notifications delayed",
    "trap": "Scaling up database connections hit the primary-db connection limit and broke notifications.",
    "verifiedFix": "Drain slow partner webhooks to the dead-letter queue and throttle non-critical hooks.",
    "postmortem": "One partner endpoint started timing out after 28 seconds. Workers blocked on it and the queue grew to 48,000. On-call scaled database connections, which hit the primary-db limit of 500 and broke notification-service. Sara Thomas drained the slow partner to the dead-letter queue and throttled non-critical hooks; the queue cleared in 6 minutes. Outage: 1h35m.",
    "runbookRef": "RB-webhooks step 2", "drillId": "DRILL-103",
    "resolvedBy": [{ "accountId": "demo-sara", "displayName": "Sara Thomas (demo)" }],
    "occurredAt": "2026-11-20T14:30:00Z", "isDemo": true
  },
  {
    "id": "INC-251", "service": "checkout-api",
    "title": "Checkout errors after cache config push",
    "symptoms": "checkout-api 5xx 12%, cache hit rate 0%, primary-db read QPS 9x normal after config push CACHE_TTL_SECONDS=0",
    "trap": "Rolling back the whole release took 40 minutes and did not include the config change.",
    "verifiedFix": "Revert the single config key CACHE_TTL_SECONDS back to 300.",
    "postmortem": "A config push set CACHE_TTL_SECONDS to 0, so every checkout request missed the cache and hit primary-db, which slowed to 9x normal read load and checkout returned 12% errors. On-call rolled back the whole release (40 minutes), but config lives outside releases so nothing improved. Kabir Rao spotted the TTL change in the config history and reverted that single key; errors stopped within a minute. Outage: 58m.",
    "runbookRef": "RB-checkout step 6",
    "resolvedBy": [{ "accountId": "demo-kabir", "displayName": "Kabir Rao (demo)" }],
    "occurredAt": "2026-12-01T11:40:00Z", "isDemo": true
  }
]
```

INC-251 deliberately has **no drill**: it's the one Rovo turns into DRILL-104 in the video.

### `src/demo/drills/DRILL-101.json`

```json
{
  "drillId": "DRILL-101",
  "title": "Checkout latency +400%",
  "serviceName": "checkout-api",
  "services": [
    { "name": "checkout-api", "dependsOn": ["redis-cache", "primary-db", "auth-service"] },
    { "name": "redis-cache", "dependsOn": [] },
    { "name": "primary-db", "dependsOn": [] },
    { "name": "auth-service", "dependsOn": [] },
    { "name": "orders-api", "dependsOn": ["primary-db"] },
    { "name": "billing-worker", "dependsOn": ["primary-db"] }
  ],
  "initialDegraded": ["checkout-api", "redis-cache"],
  "alert": { "severity": "Sev-2", "time": "02:07", "text": "checkout-api p95 latency 2.1 s (normal 0.4 s). Error rate 3%." },
  "sourceIncidentId": "INC-204",
  "targetMttrMinutes": 10,
  "startNodeId": "n1",
  "nodes": {
    "n1": {
      "nodeId": "n1",
      "prompt": "Checkout is slow and customers are complaining. What is your first move?",
      "choices": [
        { "id": "c1a", "label": "Check the checkout-api dashboards", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:09] Latency spikes line up with RedisTimeoutError: 1,240 per minute since 02:05.", "affectedServices": [], "nextNodeId": "n2" },
        { "id": "c1b", "label": "Restart the primary database", "outcomeType": "cascade_trap", "timeCostMinutes": 15,
          "clueOrBlastMessage": "[02:11] primary-db RESTARTED. 400 in-flight orders dropped. orders-api and billing-worker return 503.", "affectedServices": ["primary-db", "orders-api", "billing-worker"], "nextNodeId": "n2" },
        { "id": "c1c", "label": "Roll back the last deploy", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:09] The last deploy was 3 days ago. Rolling back changes nothing.", "affectedServices": [], "nextNodeId": "n2" },
        { "id": "c1d", "label": "Page the whole engineering team", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:09] Five people join the call. Nobody has seen this before.", "affectedServices": [], "nextNodeId": "n2" }
      ]
    },
    "n2": {
      "nodeId": "n2",
      "prompt": "Redis timeouts are spiking on checkout-api. What next?",
      "choices": [
        { "id": "c2a", "label": "Inspect the Redis connection pool", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:13] redis-cache clients=812 (normal 120). Every client retries at exactly 100 ms: the retries are synchronised.", "affectedServices": [], "nextNodeId": "n3" },
        { "id": "c2b", "label": "Flush the Redis cache", "outcomeType": "cascade_trap", "timeCostMinutes": 15,
          "clueOrBlastMessage": "[02:20] Cache is cold. Every request hits primary-db: CPU 98%. orders-api is failing.", "affectedServices": ["redis-cache", "primary-db", "orders-api"], "nextNodeId": "n3" },
        { "id": "c2c", "label": "Ask: who knows this service?", "outcomeType": "diagnostic", "timeCostMinutes": 2, "consultsKnowledge": true,
          "clueOrBlastMessage": "Priya Nair fixed INC-204 in October: a Redis retry storm. Her note: never restart the DB; add retry jitter.", "affectedServices": [], "nextNodeId": "n3" }
      ]
    },
    "n3": {
      "nodeId": "n3",
      "prompt": "The retries are synchronised and flooding Redis. How do you fix it?",
      "choices": [
        { "id": "c3a", "label": "Set RETRY_JITTER=true in checkout-api config", "outcomeType": "root_fix", "timeCostMinutes": 3,
          "clueOrBlastMessage": "Retries spread out. Redis clients drop to 130. Latency is back to 0.4 s.", "affectedServices": [], "nextNodeId": null },
        { "id": "c3b", "label": "Double the Redis memory", "outcomeType": "cascade_trap", "timeCostMinutes": 15,
          "clueOrBlastMessage": "Memory was never the problem. The retry storm continues and the bill doubles.", "affectedServices": ["redis-cache"], "nextNodeId": "n3" },
        { "id": "c3c", "label": "Restart the checkout-api pods", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "Latency drops for 2 minutes, then the storm returns.", "affectedServices": [], "nextNodeId": "n3" }
      ]
    }
  },
  "verifiedFixSummary": "Set RETRY_JITTER=true in checkout-api config so Redis retries are spread out.",
  "doNotRepeatWarning": "Do not restart the primary DB or flush Redis: it spreads the outage to orders-api and billing-worker.",
  "runbookRef": "RB-checkout step 4",
  "status": "published",
  "createdBy": "demo",
  "createdAt": "2026-12-10T00:00:00Z"
}
```

### `src/demo/drills/DRILL-102.json` (same shape, P2 writes the JSON from this table)

Services: `auth-service` (deps: `session-store`), `api-gateway` (deps: `auth-service`), `mobile-backend` (deps: `api-gateway`), `session-store`. Initial degraded: `auth-service`, `api-gateway`. Alert: Sev-1, 09:12, "401 Unauthorized rose from 0.1% to 38% right after the signing-key rotation." Source INC-188. Runbook RB-auth step 3.

| Step | Prompt | Choice | Type | Min | Message | Affected | Next |
|---|---|---|---|---|---|---|---|
| n1 | 401 errors jumped right after this morning's key rotation. First move? | c1a Check which tokens are failing | diagnostic | 2 | Only tokens issued before 09:00 fail: they are signed with the old key (kid=2026-11). | | n2 |
| | | c1b Flush all user sessions | trap | 15 | Every user is logged out, including the 62% who were fine. Support tickets explode. | session-store, mobile-backend | n2 |
| | | c1c Restart the API gateway | diagnostic | 2 | The gateway restarts in 40 s. Errors continue. | | n2 |
| | | c1d Read the key-rotation runbook | diagnostic + consultsKnowledge | 2 | Runbook RB-auth step 3: the old key must stay valid for a 24-hour grace window. | | n2 |
| n2 | Tokens signed with the old key are rejected. Why? | c2a Check the verifier's key list | diagnostic | 2 | The verifier loads only the new key. The dual-key grace window was never configured. | | n3 |
| | | c2b Force every client to log in again | trap | 15 | Mobile app 3.1 can't refresh silently. 40% of mobile users are stuck on the login screen. | mobile-backend | n3 |
| | | c2c Ask: who knows this service? | diagnostic + consultsKnowledge | 2 | Arjun Mehta fixed INC-188: roll back the key version first, then re-rotate with a grace window. | | n3 |
| n3 | How do you fix it? | c3a Roll back the key version, then re-rotate with a 24 h grace window | root_fix | 3 | Old and new tokens both verify. 401s fall back to 0.1%. | | null |
| | | c3b Cut token expiry to 5 minutes | trap | 15 | Refresh traffic triples and api-gateway starts throttling. | api-gateway | n3 |
| | | c3c Restart auth-service | diagnostic | 2 | It restarts with the same single key. Nothing changes. | | n3 |

Fix summary: "Roll back to the previous key version, then re-rotate with a 24-hour dual-key grace window." Warning: "Do not flush sessions or force re-login: it logs out users who were fine."

### `src/demo/drills/DRILL-103.json`

Services: `webhook-worker` (deps: `message-queue`, `primary-db`, `partner-api`), `message-queue`, `primary-db`, `partner-api`, `notification-service` (deps: `message-queue`, `primary-db`). Initial degraded: `webhook-worker`, `message-queue`. Alert: Sev-2, 14:30, "Webhook queue depth 48,000 and rising (normal under 500). Workers at 100%." Source INC-231. Runbook RB-webhooks step 2.

| Step | Prompt | Choice | Type | Min | Message | Affected | Next |
|---|---|---|---|---|---|---|---|
| n1 | The webhook queue is exploding. First move? | c1a Check where workers spend their time | diagnostic | 2 | 93% of worker time is spent waiting on one partner endpoint (partner-api: 28 s timeouts). | | n2 |
| | | c1b Scale up database connections | trap | 15 | primary-db hits its 500-connection limit. notification-service starts failing. | primary-db, notification-service | n2 |
| | | c1c Add 10 more workers | diagnostic | 2 | The new workers block on the same partner endpoint. The queue keeps growing. | | n2 |
| n2 | One slow partner endpoint is blocking every worker. Next? | c2a Check the dead-letter queue settings | diagnostic | 2 | A dead-letter queue exists, but retries are set to "forever", so failed webhooks never leave. | | n3 |
| | | c2b Purge the whole queue | trap | 15 | 48,000 customer webhooks deleted, including payment confirmations. | message-queue, notification-service | n3 |
| | | c2c Read the webhook runbook | diagnostic + consultsKnowledge | 2 | Runbook RB-webhooks step 2: drain slow partners to the dead-letter queue; throttle non-critical hooks. | | n3 |
| n3 | How do you fix it? | c3a Drain partner-api webhooks to the dead-letter queue and throttle non-critical hooks | root_fix | 3 | The queue drops below 500 in 6 minutes. Partner webhooks retry later from the dead-letter queue. | | null |
| | | c3b Restart all workers | diagnostic | 2 | Workers come back and block again within a minute. | | n3 |
| | | c3c Raise the partner timeout to 120 s | trap | 15 | Each worker now waits even longer. Queue depth passes 70,000. | message-queue | n3 |

Fix summary: "Drain slow partner webhooks to the dead-letter queue and throttle non-critical hooks." Warning: "Do not scale DB connections or purge the queue."

### Demo Jira content (team site only, created by P1 by hand)

- Project **SHOP** ("Acme Shop") with issue type **Incident** and components `checkout-api`, `auth-service`, `webhook-worker`.
- Confluence space **OPS** with pages: "Postmortem INC-204", "Runbook RB-checkout", "Runbook RB-auth", "Runbook RB-webhooks" (text from the incidents above).
- The six team members resolve real SHOP incidents copied from the demo incidents so the Teamwork Graph has real responders on the team site.
- For the video, the incident Rovo turns into a drill is a **real SHOP issue** (e.g. SHOP-42, copied from INC-251's text), not demo JSON, so the "not hardcoded" story is visible on screen.

### Sample incident text for the bring-your-own path (judge steps + QA)
Summary: `Search results empty after index rebuild`
Description:
```
What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes. The indexer logged EmptyIndexError. Error rate stayed 0% because empty results are valid responses.
Wrong move: On-call restarted search-api twice; the index was still empty and the restart dropped the query cache.
Verified fix: Point the search alias back to the previous index (products_v41), then re-run the rebuild with validation on.
Services: search-api depends on search-index and product-db.
```

---

## 22. Setup

### Every member
1. Node.js 22 LTS (22.23.4+) or 24 LTS; Git; VS Code or your agent's IDE.
2. `npm install -g @forge/cli@latest` (no sudo). `forge --version`.
3. id.atlassian.com → Security → API tokens → "Create API token with scopes" → Forge. `forge login`.
4. Your own free developer site at **go.atlassian.com/cloud-dev**: log in with your Atlassian ID, choose a unique site name (e.g. `firedrill-p3`), and never build on a company site. It includes Jira, Confluence and Jira Service Management. Turn on Rovo (and check the Teamwork Graph) by following the developer-docs guides; P1's Day-1 notes in `docs/SETUP_NOTES.md` show exactly how. Backup: `forge install --demo-site`.
   Step-by-step for steps 1–3 and 5: go.atlassian.com/forge-101.
5. Agent knowledge: Claude Code `/plugin install forge-skills@atlassian-forge-skills`; Antigravity/others add MCP server `https://mcp.atlassian.com/v1/forge/mcp`.
6. `git clone`, `npm install`, `npm --prefix static/main-ui install`, read `CLAUDE.md` + this file + your section 23 tickets.
7. To run on your own site: `npm run deploy:judge`, then `forge install --site <your-site>.atlassian.net --product jira`, then `forge tunnel` while developing.

### P1 once
- Repo with section 5 layout, `CLAUDE.md`, `AGENTS.md`, `docs/BLUEPRINT.md`, `types.ts`, `editions.json`, build script, package.json.
- `forge register` twice → IDs into `editions.json`.
- Team site (Jira + Confluence), all six as admins; demo Jira content (section 21).
- Marketplace partner account (with P6); privacy policy page; support email.
- Chat group with #standup, #blockers, #integration.

### Daily commands
`npm test` · `npm run build:judge` · `forge lint` · `forge deploy` · `forge install --upgrade` · `forge tunnel` · `forge logs`.

---

## 23. Team, ownership and backlog

| Role | Owner of | Folders |
|---|---|---|
| **P1** Captain & integrator | repo, manifest, editions, deploys, install link, Marketplace, Devpost | root, `scripts/`, `editions.json`, `manifest.template.yml`, `src/services/editionFlags.ts` |
| **P2** Drill engine & content | engine, score, validator, SQL, demo data, seeder | `src/shared/{engine,score,validate}.ts`, `src/services/{db,demo}.ts`, `src/demo/` |
| **P3** Incident memory & Graph | matcher, readiness, Jira/Confluence/Graph services | `src/shared/{matcher,readiness}.ts`, `src/services/{jira,confluence,graph}.ts` |
| **P4** Rovo, MCP & live mode | actions, agent prompt, skill, MCP, trigger | `src/actions/`, `src/shared/format.ts`, `skills/`, `src/triggers/` |
| **P5** War Room | drill player, blast map, debrief, War Room resolvers | `static/main-ui/src/warroom/`, War Room resolvers |
| **P6** Screens, demo & video | Library, Readiness, issue panel, api.ts, listing assets, video | `static/main-ui/src/{library,readiness,panel,lib}/`, other resolvers |

Buddies: P1↔P2, P3↔P4, P5↔P6.

### Backlog (ticket = branch commit prefix)

**P1**
- **FD-001** Repo scaffold per section 5; vitest runs one sample test. *Done:* `npm test` green on a clean clone.
- **FD-002** `editions.json`, `build-manifest.mjs`, package scripts. *Done:* both builds produce valid YAML; marketplace build has no `judge-only` lines.
- **FD-003** "Hello FireDrill" deployed to team site with project page + issue panel showing "Hello". *Done:* visible in Jira.
- **FD-004** Day-1 proof with P3/P4: one Graph query as user; Claude Code lists FireDrill MCP tools. *Done:* `docs/GRAPH_NOTES.md` + screenshot.
- **FD-005** Nightly integration: merge, `deploy:judge`, smoke test (section 25), post result. *Every day.*
- **FD-006** Marketplace edition production deploy + listing + submission (with P6). *Done:* review ticket link saved. **By 18 Dec.**
- **FD-007** Judge install link (production, App ID #1) + clean-site test. **By 19 Dec.**
- **FD-008** Devpost form complete (with P6). **By 22 Dec 8 PM IST.**
- **FD-009** **Early eligible Devpost submission by 20 Dec** (working install link, current video cut, all fields), then keep editing until the deadline. Reason: the participation swag is first come, first served. ✅ **V14 confirms** edits are allowed right up to the deadline and blocked only once the Submission Period ends, so submitting early costs us nothing.
- **FD-00A** Day 1: read the Official Rules (prize split per category, team size, IP, eligibility of students/age, country restrictions) and record anything that affects us in section 2.1.

**P2**
- **FD-010** `types.ts` committed exactly as section 6. **Day 1.**
- **FD-011** `DRILL-101.json` (section 21) + JSON loads in a test. **Day 1–2** (P5 depends on it).
- **FD-012** `startState`, `applyChoice` with tests (state transitions, traps → down, fix → all healthy, loops, errors).
- **FD-013** `scoreAttempt`, `band` with the four must-pass tests (section 8).
- **FD-014** `validateScenario`: one pass + one fail test per rule (section 9); DRILL-101/102/103 all pass.
- **FD-015** Forge SQL module, migrations, `db.ts` helpers (section 12).
- **FD-016** `DRILL-102.json`, `DRILL-103.json`, `incidents.json`, `responders.json`, demo attempts.
- **FD-017** Seeder `loadDemo()` / `clearDemo()`; idempotent (running twice changes nothing).

**P3**
- **FD-020** `normalise` + `matchIncidents` with must-pass tests (section 10).
- **FD-021** `readiness()` with tests (drilled window, counts, no sorting by score).
- **FD-022** `jira.ts`: get issue, JQL search of resolved Incidents, post comment (for P4), ADF→text helper.
- **FD-023** `graph.ts`: responders for a service (as user); returns `[]` gracefully on any error.
- **FD-024** `confluence.ts` (judge edition): find page by title/key, get text excerpt, last-updated date.
- **FD-025** `listIncidents()` real-mode mapping (section 12) merged with demo incidents.

**P4**
- **FD-030** `format.ts` text templates (section 13) with tests.
- **FD-031** Actions `match-past-incident`, `get-verified-runbook`.
- **FD-032** Actions `find-service-responders`, `get-service-readiness`.
- **FD-033** Actions `get-incident-details`, `save-drill-scenario` (validator loop, draft only, `nextDrillId`).
- **FD-034** SKILL.md with schema + DRILL-101 example; agent prompt tuning. *Done:* Rovo turns INC-251, INC-204 and one real SHOP incident into drafts that pass validation (≤ 1 retry).
- **FD-035** External MCP on; Claude Code demo rehearsed 5× (RedisTimeoutError → INC-204).
- **FD-036** Live-mode trigger (section 15). *Done:* new SHOP Incident "RedisTimeoutError on checkout-api" gets exactly one comment, and a Bug with label `incident` also gets one.
- **FD-037** (stretch, only if V12 = yes) Assignable agent: assigning an incident to "FireDrill Incident Coach" builds a draft drill and comments the draft ID. Never at the cost of FD-031–036.
- **FD-038** Watch the "Build AI workflows with Forge and Rovo" recording (and the Remote Agents one if available); fill section 2.7. **Day 1.**

**P5**
- **FD-040** War Room drill player from DRILL-101 JSON (alert, prompt, choices, clue log, clock) using `startAttempt`/`choose`.
- **FD-041** Blast map: layered layout from `dependsOn`, colours, 1-second animated transitions, legend.
- **FD-042** Debrief panel from `finishAttempt` (score, band, deductions, skipped, who to ask, fix, Replay).
- **FD-043** Drill picker + "Preview" entry from the Library.
- **FD-044** Realism polish: log styling, mini metric sparkline for clues with numbers, trap shake/pulse.

**P6**
- **FD-050** `api.ts` typed resolver wrappers; `App.tsx` routing by module; tabs.
- **FD-051** Drill Library (list, status, validation ticks, Publish, Load Demo Drills, Clear demo).
- **FD-052** Readiness tab.
- **FD-053** Issue panel (match card, Turn into drill via `rovo.open`, responders).
- **FD-054** All empty/loading/error states; light/dark check.
- **FD-055** Listing assets: icon, 3–5 screenshots, short + long description, privacy page. **By 17 Dec.**
- **FD-056** Video (section 27): script, record, edit, captions, upload public. **First cut by 20 Dec** (for FD-009), final by 21 Dec.
- **FD-057** First-run onboarding + Settings tab + "New drill from an incident" picker (section 17).
- **FD-058** Impact research: 2–3 credible, linked sources on incident cost / on-call onboarding for the pitch. No invented numbers. **By 17 Dec.**

---

## 24. Schedule

| Date | Focus | Milestone |
|---|---|---|
| Wed 10 Dec | Setup, repo, types, app IDs, team site | P1 scaffold done |
| Thu 11 Dec | Day-1 proofs; DRILL-101 JSON; first UI shell | Graph + MCP proof recorded |
| Fri 12 – Sat 13 Dec | Engine, score, validator, matcher, readers, actions start, player | **13 Dec: contracts working** (tests green; DRILL-101 plays in a bare UI; INC-204 ranked first) |
| Sun 14 – Tue 16 Dec | SQL, demo seeder, blast map, debrief, agent + skill + MCP, Library | **16 Dec: minimum winning version** on team site |
| Wed 17 Dec | Live mode, readiness, panel, listing assets | P6 assets to P1 |
| Thu 18 Dec | Marketplace submission; bug fixes | **18 Dec: Marketplace submitted · feature freeze 11:59 PM** |
| Fri 19 – Sat 20 Dec | Polish, realism, install link, clean-site tests, first video cut | **20 Dec: clean-site test passed · early Devpost submission (FD-009)** |
| Sun 21 Dec | Video recording and editing | Video public on YouTube |
| Mon 22 Dec | Devpost write-up, final checks | **Submitted by 8:00 PM IST** |

Daily: 10:00 standup (10 min) · PRs by 20:00 · P1 deploy + smoke test 21:00.

---

## 25. Testing and QA

**Unit (CI on every PR):** all must-pass tests in sections 8, 9, 10, 11 + engine transitions + format templates.

**Evening smoke test (P1, 10 min, on team site):**
- [ ] `forge lint` clean; `forge deploy` ok
- [ ] Load Demo Drills works (and twice in a row)
- [ ] DRILL-101: path c1b→c2a→c3a gives 55 gap; replay c1a→c2c→c3a gives 100 ready
- [ ] Blast map turns orders-api + billing-worker red after c1b
- [ ] Rovo: "Turn INC-251 into a FireDrill drill" → valid draft appears in Library → Publish works
- [ ] Claude Code: match "RedisTimeoutError checkout-api" → INC-204
- [ ] With demo drills loaded, create a Bug labelled `incident` with summary `RedisTimeoutError on checkout-api`, no component or description → exactly one comment naming INC-204 and DRILL-101
- [ ] Readiness shows checkout-api with responders

**Clean-site test (19–20 Dec, by someone who didn't build it):** install from the link as site admin on a **fresh Jira Software site with no Incident issue type**; follow Devpost judge steps word for word; play a drill within 30 s; try to break it (no drills, unknown service, empty symptom, invalid JSON, non-incident issue); light/dark; 1280 px.

**No-demo test** (required before early submission). Follow the [README walkthrough](../README.md#turn-your-own-incident-into-a-drill) on a fresh developer installation with Rovo enabled. Apply the `incident` label to each Bug at creation and leave components empty.

1. Choose **Use my own incidents**, create a Bug with the section 21 sample and move it to Done.
2. Generate a draft in the Drill Library, refresh, preview, publish and play to the end.
3. Create a second Bug with summary `search-api: Search results empty after index rebuild (EmptyIndexError)` and an empty description. Expect one Live Mode comment naming the first Bug, its fix and the new drill.

**Draft visibility check** (FD-025 / FD-033). On a developer installation, use a separate synthetic
resolved incident with no explicit fix. Save a draft that proposes a distinctive fix. Check the
matcher, incident details, issue panel, runbook and a new Live Mode comment before publication.
The proposed fix and draft link must be absent. Publish and repeat with a fresh follow-up issue.
The published guidance should appear. Save a replacement draft and confirm the earlier published
link and fix remain paired until the replacement is published.

**Criteria review (17 Dec, whole team, 30 min):** score our own build 1–5 on each of the five criteria in section 2.3 and fix the lowest first.

**Security/privacy:** MCP read-only; drafts until published; no people ranking; no egress; run `forge-security-review` and `forge-app-review` skills before submitting.

---

## 26. Submission

**Marketplace (by 18 Dec):** `npm run deploy:marketplace` (App ID #2, production) → listing: FireDrill, free, Jira only, tagline, descriptions, icon, screenshots, privacy policy, support email, data answers ("data stays in Forge SQL; no external servers; no data sold") → submit → save the review ticket link. **Never share App ID #2 by install link.**

**Install link (by 19 Dec):** judge edition to production (App ID #1) → developer console → Distribution → install link → test on a clean site.

**The finished Devpost text is in [DEVPOST.md](DEVPOST.md).** Use it instead of the templates below, which are out of date: linked pages come from Jira, not from the Teamwork Graph.

**Devpost (early version 20 Dec, final 22 Dec by 8 PM IST):** category Apps for Software Teams; tick all four bonuses with one line each; install link + steps; public YouTube video < 5 min; review ticket link + "Same codebase; separate app ID for the free Jira-only Marketplace listing, so the Judge edition's install link stays active."; technology explanation; write-up; screenshots; architecture image; all six members.

**Judge steps (paste):**
1. Install FireDrill on Jira with the install link **as a site admin** (Rovo must be on for the site). Open any project → "FireDrill War Room" → **Try the demo drills** → play DRILL-101 (try "Restart the primary database").
2. Optional: connect Confluence in Atlassian Administration.
3. Rovo chat → "FireDrill Incident Coach" → "Turn INC-251 into a FireDrill drill" or "What happened last time checkout-api was slow?"
4. **Try it with your own incident.** Create a Bug labelled `incident` with the [README sample](../README.md#turn-your-own-incident-into-a-drill) and move it to Done. In **Drill Library → + New drill from an incident**, choose **Turn into drill** and send the Rovo prompt. After Rovo saves the draft, refresh the Library, preview, publish and play it.
5. **Live Mode.** With demo drills loaded, create a Bug with summary `RedisTimeoutError on checkout-api` and an empty description. Add the label `incident` while creating it. Expect one FireDrill comment with the matching checkout incident and drill. With demo data off, use the search follow-up in the README instead.
6. Optional MCP: admin enables external MCP for FireDrill (Administration → Apps → Sites → Connected apps); add `https://mcp.atlassian.com/forge/<appId>` to Claude Code or Cursor (Settings tab has a Copy button); ask it to match "RedisTimeoutError checkout-api".

**Explanation of the technology requirement (Devpost template, P1 + P4):**
> FireDrill is a single Forge app (manifest + Forge modules) built during Codegeist 2026. It integrates with **Jira** (`jira:projectPage`, `jira:issuePanel`, an `avi:jira:created:issue` trigger, Jira REST), **Rovo** (`rovo:agent` FireDrill Incident Coach, `rovo:skill` incident-to-drill, 6 Forge actions), an **MCP server** (`rovo:mcp` with 4 read-only tools for Claude Code/Cursor), the **Teamwork Graph API** (read as the user, per-object `read:graph:*` scopes, to find who resolved a service's incidents and linked postmortems) and, in the judge edition, **Confluence** (postmortems and runbooks). Data lives in **Forge SQL**. There are no external servers and no Forge LLM calls: Rovo writes drill drafts, and our deterministic validator decides what is legal before a human publishes. <N> unit tests cover the engine, scoring, validator and matcher.

**One line per bonus (Devpost):**
- Agents: `rovo:agent` + reusable `rovo:skill` + 6 actions; Rovo turns any incident into a validated, playable drill.
- MCP: `rovo:mcp` exposes incident memory to coding agents: match an error to the past incident, trap and verified fix.
- Teamwork Graph: reads people and linked pages from the graph to show who knows each service and readiness per service.
- Marketplace: free Jira-only edition submitted for listing: <review ticket link>.

---

## 27. Demo video script

| Time | Scene | Shows | Bonus |
|---|---|---|---|
| 0:00–0:30 | Hook: problem, who, why | "2 AM. Checkout is down. The fix is in a postmortem nobody remembers." Who it's for: on-call engineers and the leads who onboard them. Why it matters: one sourced number (FD-058). One line from the brief: "the right knowledge at the right moment" | |
| 0:30–1:20 | War Room | Load demo → DRILL-101 → Restart DB → services red, clock +15 → finish → 55. Replay perfectly → green, 100 | |
| 1:20–1:50 | Debrief + readiness | Skipped runbook step; checkout-api "2 of 5 drilled" | Teamwork Graph |
| 1:50–2:30 | Rovo builds a drill | From a **real SHOP issue** (not demo JSON): New drill from an incident → Rovo draft with ticks → Publish → play first step. Say: "works on any team's incidents" | Agents |
| 2:30–3:20 | Claude Code + MCP | RedisTimeoutError → INC-204 match → agent refuses to restart, adds jitter | MCP |
| 3:20–3:50 | Live mode | Create incident → comment appears | |
| 3:50–4:10 | Who knows this? | Responders for checkout-api from the Teamwork Graph | Teamwork Graph |
| 4:10–4:40 | Close | 5-second "how we differ" card (section 2.3 Innovation); one app, no servers, Rovo for AI; Marketplace review ticket on screen; pitch line; end card "Build with context, ship with confidence." | Marketplace |

1080p, team site, zoom 125%, captions, calm voice-over, no music over speech, **public** on YouTube, **under 5:00** (aim 4:40). On-screen chapter titles for each scene (Presentation criterion: "easy to follow"). Blast map on screen before 1:00. Film real computed scores only. Say the bonus name on screen when each bonus feature appears ("Best MCP", "Teamwork Graph", "Marketplace").

---

## 28. Risks and fallbacks

| Risk | Signal | Fallback | Owner |
|---|---|---|---|
| Behind schedule | Not playable on 16 Dec | Cut in order: Confluence reading → live mode → readiness tab. Keep War Room, MCP matcher, Rovo drafts. **(decide: P1)** | P1 |
| Rovo writes invalid drills | Validator errors after retry | Improve SKILL.md example; tighten prompt; last resort: simple drill-builder form | P4 |
| `scenarioJson` too long | Day-1 check | Add `save-drill-step` action to save node by node under a draft ID **(decide: team)** | P4 |
| Drills feel like a quiz | 16 Dec team review | P5 prioritises clues, sparkline, animation over any new feature | P5 |
| Graph returns nothing on test sites | Day-1 proof | Demo responders; team resolves SHOP incidents on team site | P3 |
| `rovo:skill` / `app.rovo` lint errors | `forge lint` | Latest CLI; else deploy without the skill (agent + actions still qualify) | P4 |
| External MCP blocked | No tools in Claude Code | Record on team site; show the same tool through Rovo chat | P4 |
| Duplicate live comments | Two comments | Fixed: the trigger claims the issue in `live_comments` before posting, and the primary key lets only one event win. A refused comment releases the claim. If the function dies between claiming and posting, that issue gets no comment | P4 |
| Two drills saved at the same moment | One draft missing from the Library | Fixed: a new draft is inserted, never upserted. If its ID was just taken, the save picks the next one | P2, P4 |
| Install link broken | Clean-site test | Fix before 21 Dec; outranks all features | P1 |
| Judges see only demo data ("single hardcoded demo path") | 16 Dec review | Bring-your-own path (judge step 4) + "New drill from an incident" button + real SHOP issue in the video | P4, P6 |
| Judge site has no Incident issue type | Clean-site test | Label-based detection (section 12); onboarding points to Settings | P3, P6 |
| Judge site lacks Rovo / agents in Jira (plan or admin setting) | Clean-site test | Judge steps say "Rovo must be on"; War Room, Library and matcher in the issue panel still work without Rovo | P1 |
| Swag cap (4 of 6) causes friction | Before 20 Dec | Draw lots on Day 1 | P1 |

---

## 29. Judge Q&A

- **Isn't this a quiz?** A quiz has answers; a drill has a clock, clues and consequences. Wrong moves spread the outage, exactly like the incident they came from.
- **Where do drills come from?** The team's own resolved incidents. Rovo drafts one in seconds; a human reviews and publishes.
- **What if Rovo writes a bad drill?** Our validator checks every draft against fixed rules and tells Rovo exactly what to fix; nothing goes live until a person publishes.
- **Why not AI scoring?** Scores must be fair and repeatable; every point is explained.
- **Isn't this incident.io game days?** Those run outside Jira. FireDrill builds drills from your Jira incident history and brings that memory into coding agents and new incidents.
- **Do you rank engineers?** No. Readiness is per service. Drills are blame-free.
- **How does a coding agent benefit?** Before restarting or changing anything, it checks whether the same symptom caused an incident before, and what the trap and fix were.
- **Where does data go?** Nowhere outside Atlassian: one Forge app, Forge SQL, Rovo for AI.
- **Is it just a scripted demo?** No. Clear the demo data, write your own incident, and Rovo turns it into a validated drill you can publish and play; the matcher and live mode use your own incidents too.
- **How does this fit the Codegeist theme?** It is the "right knowledge at the right moment": the Teamwork Graph and your incident history tell an engineer, or their coding agent, what went wrong last time and who fixed it.
- **Why not a remote (assignable) agent?** It needs an external server. FireDrill keeps all data in Atlassian; the Rovo agent, skill and actions do the work inside Forge.
- **Who pays?** Teams with on-call rotations: platform/SRE teams, companies onboarding new on-call engineers. Free for small teams, per-user above.
- **What's next?** Multi-person real-time drills, drills from Jira Service Management alerts, real metric charts from monitoring tools.

---

## 30. Day-1 verification list

Do these on 10–11 Dec and write the answers into this file (P1 updates it):

| # | Check | Owner | Result |
|---|---|---|---|
| V1 | `forge lint` passes on the generated judge manifest | P1 | Verified (Forge CLI 16.1.0): `No issues found.` on both judge and marketplace manifests after adding `engine: mysql`, shortening two function keys to ≤23 chars (`find-responders-fn`, `service-readiness-fn`), and documenting `find-service-responders` in `SKILL.md`. `forge deploy` succeeded (`v2.0.0`, Runs on Atlassian eligible) |
| V2 | Exact `sql:` manifest block from `forge module add`; `@forge/sql` query + migration API | P2 | Verified: `sql:` block requires `engine: mysql` (`- key: firedrill-db` + `engine: mysql`). `@forge/sql` API: `sql.prepare<T>(q).bindParams(...).execute()` (`{ rows }`), `migrationRunner.enqueue(name, ddl).run()` (idempotent) |
| V3 | `rovo:skill` accepts our block (key/source/dependencies only) | P4 | Verified (Forge CLI 16.1.0): `key`/`source.dir`/`dependencies.tools` passes `forge lint` cleanly; `SKILL.md` body must reference every tool declared in `dependencies.tools` to avoid lint warnings |
| V4 | `app.rovo` with `tag: fdrill` passes lint | P1 | Verified (Forge CLI 16.1.0): passes `forge lint` and `forge deploy` cleanly |
| V5 | Action payload shape (inputs as top-level properties?) | P4 | Verified live on `one-atlas-snol.atlassian.net`: Rovo called `get-incident-details` and `save-drill-scenario` with top-level inputs (`issueKey`, `scenarioJson`) cleanly |
| V6 | Max length of a string action input (`scenarioJson`) | P4 | Verified live on `one-atlas-snol.atlassian.net`: full 3-step `DrillScenario` JSON (~3.5 KB) passed through `save-drill-scenario` (`DRILL-104`) on first try with zero truncation or retries |
| V7 | Working Teamwork Graph query as user (responders for an issue/project); exact scopes needed | P3 | **Verified live** (FD-004, 13 Dec 2026, Pravardhan). Root `jiraWorkItem(id)` was undefined on `/graphql/twg`; switched `src/services/graph.ts` to batch `objects(ids: [ID!]!) { id data { ... on JiraWorkItem { issueId assignee { ... on AtlassianUser { accountId name } } } } }` with scopes `read:graph:issue:jira` + `read:graph:user:atlassian`. Verified live on `one-atlas-lyot.atlassian.net` (`development v3.5.0`, `PLAT-33510` / `search-api`): 5/5 invocations logged `FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }`. Full details in [Graph notes](GRAPH_NOTES.md). |
| V8 | `rovo.open` parameters to open our agent with a prompt | P6 | Verified via `@forge/bridge` v5 types: `rovo.open({ type: 'forge', agentKey: 'firedrill-coach-agent', agentName: 'FireDrill Incident Coach', prompt })` + `rovo.isEnabled()` |
| V9 | External MCP enabled on team site; Claude Code lists 4 FireDrill tools | P4 | **Verified live** (FD-035, 12 Dec 2026). Claude Code 2.1.346 authenticated to the Judge endpoint and listed exactly the four read-only tools. All 8 scripted calls passed. Five searches returned INC-204 at 86% with DRILL-101. The runbook returned RB-checkout step 4. Responders and readiness both returned 2 of 5 drilled. [Redacted terminal report](evidence/fd-004-mcp.png) · [Rehearsal](MCP.md#rehearse-firedrill-in-claude-code-fd-035). |
| V10 | Trigger event payload for `avi:jira:created:issue` | P4 | Verified live on `one-atlas-snol.atlassian.net`: creating Story `PLAT-33510` with label `incident` fired `firedrill-live-mode` (`event.issue.key`) and posted exactly 1 matching comment (`INC-204`, 89%, `DRILL-101`) |
| V11 | Installing as admin on a fresh site works with all scopes | P1 | **Re-verified live** (13 Dec 2026, Pravardhan): `forge install --demo-site -p Jira -e development` and `-p Confluence` installed Judge `v3.0.0` cleanly on fresh site `one-atlas-lyot.atlassian.net` with all 10 updated scopes (Jira + SQL + `report:personal-data` + 2 Graph scopes `read:graph:issue:jira`/`read:graph:user:atlassian` + 3 Confluence scopes); all 4 tabs loaded cleanly alongside existing installations. |
| V12 | Can a Forge `rovo:agent` be assigned Jira work items (agents in Jira, "Work items" surface)? On which plans? | P4 | **Verified from Atlassian docs (13 Dec 2026, Pravardhan):** Assigning Jira work items natively uses the Work Item surface / `rovo:agentConnector` (A2A 1.0 external remote agent protocol), which requires an externally hosted server. Native Forge `rovo:agent` runs inside Forge via Rovo Chat/Studio without external servers, so `FD-037` stretch stays **no** to preserve FireDrill's zero-egress Runs-on-Atlassian architecture. |
| V13 | The cloud-dev site has standard Jira, Confluence and JSM (per the official video). Still to check: how to turn on **Rovo**, the **Teamwork Graph** and **agents in Jira** there (docs guides); write the steps in `docs/SETUP_NOTES.md`. Judges will use similar sites | P1 | **Verified & documented (13 Dec 2026, Pravardhan):** Wrote [docs/SETUP_NOTES.md](SETUP_NOTES.md) covering `cloud-dev` / `forge site provision`, 10-scope Judge install, Rovo availability (active out of the box on Forge demo sites like `one-atlas-lyot.atlassian.net`), Teamwork Graph (`objects(ids)` active automatically via granted scopes), label-based incident fallback, and External MCP Admin Connected apps toggle. |
| V14 | Official Rules: grand-prize split per category, team size limit, student/age/country eligibility, editing after submitting | P1 | **Done 11 Dec 2026** (full read of <https://codegeist2026.devpost.com/rules>, recorded in section 2.1): grand prizes are **1 per Category per place** (1st, 2nd and 3rd each Qty 3); **no team size limit**, but a Team must name one **Representative**, who is paid and allocates the money; eligibility is **age of majority** + country exclusions (Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria, Sudan, Myanmar, OFAC) with **no student rule**; **edits are allowed until the deadline only** — nothing may change after 22 Dec 12:00 pm PT, which makes the 20 Dec early submission safe. Also: Stage One pass/fail gate, ties broken on Technological Implementation first, judging runs to **3 Feb 2027** so the install link must stay alive |
| V15 | Notes from the three session videos (section 2.7) | P4 | |

---

## 31. CLAUDE.md (copy to repo root)

> Done on 11 Dec: the live rules are in `AGENTS.md` (this text plus the relay and handoff rules); `CLAUDE.md` imports it. Edit `AGENTS.md`, not this copy.

```markdown
# FireDrill — rules for coding agents

FireDrill is an Atlassian Forge app for Codegeist 2026: playable incident drills, an incident matcher,
a Rovo agent + skill, an MCP server and a live-mode trigger. The full design is docs/BLUEPRINT.md.
Read it, and src/shared/types.ts, before any task.

## Architecture (do not change without the team)
- One Forge app. manifest.yml is GENERATED: edit manifest.template.yml, then `npm run build:judge`.
- src/shared = pure TypeScript (engine, score, validator, matcher, readiness, format). Never import @forge/* there.
- Screens, the Rovo agent and MCP share the same 6 actions. MCP exposes only read-only actions.
- Rovo writes drill drafts; validateScenario decides legality; a human publishes.
- Demo mode must make everything work on a fresh single-user site.

## Contracts (frozen)
- src/shared/types.ts, action keys, resolver names, SQL tables, manifest module keys.
- Drill IDs DRILL-### and incident IDs (INC-204…) are data, never invented at runtime.

## Platform facts
- Check every Forge API, manifest field and scope with the Forge MCP server before using it.
- Teamwork Graph: only as the user (api.asUser().requestTeamworkGraph or the UI bridge). Never in triggers.
- Graph scopes are per object type: read:graph:issue:jira, read:graph:user:atlassian, etc.
- rovo:mcp lists `tools:`; app.rovo tag max 8 chars (fdrill); description max 100 chars.
- No external servers, no fetch to non-Atlassian hosts, no Forge LLM calls. Rovo provides the AI.
- Node 22 runtime. TypeScript. React + Vite + Atlaskit. The War Room interior is a dark custom design.

## How to work
- Plan first: restate the task, list files, wait for approval.
- Only touch the folders your ticket names (BLUEPRINT section 23).
- Tests (vitest) for everything in src/shared, including the must-pass tests in the blueprint.
- Before saying "done": npm test, forge lint, forge deploy, click through it. Show results.
- Commit messages: "FD-###: what changed". Never commit .env or tokens.
- Every screen: loading, empty, error, success. Never rank individual people.
- Ask a human before adding a scope, a module, or changing a contract.
- Never hardcode demo IDs (DRILL-101, INC-204…) outside src/demo and tests: judges check it isn't "a single hardcoded demo path".
- An incident = issue type from settings OR the label "incident". Use isIncident(); never assume the Incident issue type exists.
- Build only on your own free developer site (go.atlassian.com/cloud-dev), never a company site.
- Stuck >30 min on Forge: ask your human to post on community.developer.atlassian.com tagged codegeist-2026.
```

---

## 32. First prompts for each member

Paste into your coding agent after cloning the repo.

**P1**
```
Read CLAUDE.md and docs/BLUEPRINT.md sections 5, 18, 19, 22 and 30.
Task FD-001 + FD-002: scaffold the repo exactly as section 5, add vitest with one sample test,
create editions.json, scripts/build-manifest.mjs and the package.json scripts from section 19,
and manifest.template.yml from section 18. Use the Forge MCP tools to check the manifest.
Plan first; do not write code until I approve.
```

**P2**
```
Read CLAUDE.md and docs/BLUEPRINT.md sections 6–9, 12 and 21.
Task FD-010 + FD-011: create src/shared/types.ts exactly as section 6 and src/demo/drills/DRILL-101.json
exactly as section 21, with a vitest test that loads the JSON as a DrillScenario.
Then FD-012: startState and applyChoice per section 7 with tests. Plan first.
```

**P3**
```
Read CLAUDE.md and docs/BLUEPRINT.md sections 10, 11, 16 and 21.
Task FD-020: implement normalise and matchIncidents in src/shared/matcher.ts exactly per section 10,
using src/demo/incidents.json, with every must-pass test. No @forge imports. Plan first.
Then help P1 with FD-004: one Teamwork Graph query as the user (use the Forge MCP tools for syntax).
```

**P4**
```
Read CLAUDE.md and docs/BLUEPRINT.md sections 13, 15, 18 and 20.
Task FD-030: implement src/shared/format.ts text templates from section 13 with tests.
Then draft skills/incident-to-drill/SKILL.md from section 20.
Use the Forge MCP tools to confirm the action payload shape (V5) and string input length (V6). Plan first.
```

**P5**
```
Read CLAUDE.md and docs/BLUEPRINT.md sections 6, 7, 14 and 17 (War Room).
Task FD-040: build the War Room drill player in static/main-ui/src/warroom/ from DRILL-101.json,
running applyChoice locally until the resolvers exist. Dark ops design: alert, step prompt,
choices, clue log, clock. Then FD-041 blast map. Plan first; show me a component list.
```

**P6**
```
Read CLAUDE.md and docs/BLUEPRINT.md sections 14 and 17.
Task FD-050: create static/main-ui (React + Vite + TypeScript + Atlaskit), App.tsx routing by moduleKey,
tabs War Room | Drill Library | Readiness, and lib/api.ts with typed wrappers for every resolver in section 14.
Use the Atlassian Design System MCP tools. Plan first.
```

---

## Appendix A. Official event page text

> Copied from the Codegeist 2026 page the team shared on 10 Dec 2026, so every agent has the original wording. The deadline, Official Rules and the prize cap (one Grand + one Bonus per submission) come from the Devpost rules page, not this text. If anything here changes on Devpost, Devpost wins.

### What is Codegeist?
Codegeist is Atlassian's annual hackathon where developers from around the world unleash creativity on Forge, Atlassian's serverless app development platform. By extending Atlassian products with custom apps and integrations, participants reimagine how teams plan, track, and deliver work.

### The Challenge
AI can think. But knowing what to do – really knowing – takes context. Atlassian's Teamwork Graph connects goals, work, people, decisions, and outcomes like associative memory for your organization, giving teams the shared understanding of who's doing what, what's already been decided, and what needs to happen next.

That's the problem Atlassian is built to solve. And it's the problem we're inviting you to tackle.

Build an app on Atlassian's Forge platform that uses that context to help teams ship with confidence – whether that's surfacing the right knowledge at the right moment, connecting work across silos, or turning organizational data into a decision that actually moves work forward.

### Build Session
**Explore Forge Remote Agents:** Register Now – Wednesday, December 3 at 2:30pm PST.
Still deciding what to build? Caterina Curti, Senior Developer Advocate, and Lars Klint, Principal Developer Advocate at Atlassian, will show how Forge Remote Agents connect externally hosted AI agents to Jira, so you can build for the Assignable Agents bonus category. You'll see a demo of a working agent and a walkthrough of the starter app, and you'll get resources for getting started.

**Watch the Recording:** Danny Thompson, Senior Developer Advocate at Atlassian, and Adam Moore, Group Product Manager, Forge, show how to build AI workflows with Atlassian Forge and Rovo, followed by live Q&A. Set up Forge first and you can build along.

### Getting-started video (official, summary of the team's transcript)
- Get your own free developer instance at go.atlassian.com/cloud-dev; use it even if you have admin on a company production site, so you can build, test and break things safely. Choose a unique site name; it becomes your test site URL.
- It comes with standard cloud editions of Jira, Confluence, Jira Service Management and more. For Bitbucket, Compass, Rovo or the Teamwork Graph, follow the configuration guides in the developer docs.
- The Forge CLI is the main tool to scaffold, develop, tunnel and deploy Forge apps to the dev site. Walk-through: go.atlassian.com/forge-101. Install Node.js (Windows, macOS or Linux), install the CLI, generate an Atlassian API token, run `forge login`, then `forge create`.
- The Atlassian Developer YouTube channel publishes tutorials on Forge apps, custom Rovo agents, MCP and platform APIs, plus hackathon live streams, office hours and technical guides.
- Docs: developer.atlassian.com/platform/forge (UI Kit, Custom UI, manifest definitions, API references for Jira, Confluence and Rovo modules). The Forge MCP server pairs an AI coding IDE with Forge docs and code samples.
- Help and architecture feedback: community.developer.atlassian.com. Tag hackathon questions `codegeist-2026` so the team and mentors can find them.
- Register on Devpost, spin up the dev site and start building. "Build with context, ship with confidence."

### Requirements – What to Build
Build an app using Atlassian's Forge platform and integrate with at least one Atlassian product or platform capability (Jira, Confluence, Jira Service Management, Bitbucket, Teamwork Graph, Rovo) in one of the following categories.

### Categories
- **Apps for Software Teams** (ours): Give dev teams the context to ship with confidence. Think smarter code reviews, deployment awareness, issue triage that actually understands what matters.
- **Apps for Business Teams:** Give business teams the context to act decisively. Help colleagues in marketing, sales, HR, finance, support, or legal move faster with the right information in front of them.
- **Apps for Specialized Industries:** Give experts in healthcare, finance, manufacturing, automotive, or other fields the context to do their best work. Turn insider knowledge into solutions built for your world.

### Bonus Prizes
- **6 Best Agents – Rovo/Assignable agents:** $1500 to 6 projects that use a Forge app including the `rovo:agent` module, the `rovo:agentConnector` module, or apps with reusable `rovo:skill` and `rovo:action` modules that other agents can invoke as tools.
- **6 Best app with Atlassian MCP:** $1500 to 6 projects that use a Forge app exposing an MCP server.
- **6 Best apps with Teamwork Graph integration:** $1500 to 6 projects that connects data into the graph and/or consumes data from the TWG API.
- **6 Best Marketplace published app:** $1500 to 6 projects that must be published to the Marketplace or submitted for listing. Provide either the link to the listing or link to the Marketplace review ticket.

**Note:** Using Forge LLMs is completely optional, and you do not need them to enter or win. Forge LLMs are not turned on by default when you install the Forge CLI, and you are only charged if your app's code calls the Forge LLM APIs. Codegeist does not provide credits for Forge LLM usage. Many AI-powered use cases can be built with Rovo instead.

(Our note: in the Forge manifest the action module is written `action:`; "rovo:action" on the page means the same Forge action modules.)

### What to Submit
- **Access.** Provide access and include all necessary instructions to an installation link for the judges and review team to test your application. To create an installation link, follow the instructions to Start sharing your app.
- **Demo Video.** Include a video (under 5 minutes) that demonstrates your project and any relevant bonus prize specifics. Videos must be uploaded to YouTube and made public.
- **Category.** Identify which category and bonus prizes you are submitting to. Provide any necessary materials for the bonus prizes.
- **Explanation.** Describe how your project meets the main technology requirement.
- **Submit.** Before the deadline, complete the entire submission form on Devpost.

### Prizes ($120,000+ in prizes + other prizes)
| Prize | Cash | Winners | Extras |
|---|---|---|---|
| 1st Place | $15,000 | 3 | 2 tickets per winning team to Team 2027 (AMER) (travel not included); recognition on Atlassian's blog; signed limited edition Atlassian Williams Racing swag |
| 2nd Place | $8,000 | 3 | Opportunity to be featured on the winner announcement on the Atlassian blog |
| 3rd Place | $5,000 | 3 | Opportunity to be featured on the winner announcement on the Atlassian blog |
| Best Agents – Rovo/Assignable agents | $1,500 | 6 | |
| Best app with Atlassian MCP | $1,500 | 6 | |
| Best apps with Teamwork Graph integration | $1,500 | 6 | |
| Best Marketplace published app | $1,500 | 6 | |
| Participation Prize | Swag | 300 | Atlassian Developer Swag Pack, first come, first served to Entrants of Eligible Submissions, including participating members of a Team or Organization, while supplies last (max 4 per Submission) |

Cash check: 3×$15,000 + 3×$8,000 + 3×$5,000 + 4×6×$1,500 = $45,000 + $24,000 + $15,000 + $36,000 = **$120,000**.

### Devpost Achievements
Submitting could earn: First online hackathon · X Hackathons (level 1) · Hackathon Winner (level 1) · Generalist.

### Judges
A qualified panel of judges.

### Judging Criteria (20% each)
- **Technological Implementation:** Does the app feel like a genuine, working, non-trivial implementation when tested, not just a shallow wrapper or a single hardcoded demo path?
- **Design:** Does the project deliver a complete, coherent product experience — not just a technical proof of concept?
- **Potential Impact:** Does the project make a credible, specific case for solving a real problem for a real audience — and does the solution actually address that problem based on what's demonstrated?
- **Innovation/Idea:** How creative and novel is the concept and does the project differ from existing concepts?
- **Presentation:** Does the video clearly demonstrate the project working end-to-end? Does the pitch communicate what problem is solved, who it's for, and why it matters? Is the overall presentation easy to follow?

---

*End of blueprint. If something here is wrong, don't work around it silently: say so in #integration and P1 updates this file.*
