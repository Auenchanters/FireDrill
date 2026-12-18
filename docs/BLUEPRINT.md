# FireDrill — Master Blueprint

> Read section 0, [AGENTS.md](../AGENTS.md), [the shared contracts](../src/shared/types.ts), [HANDOFF.md](../HANDOFF.md) and [STATUS.md](STATUS.md) before starting work.
>
> Codegeist 2026 · Apps for Software Teams · Team of 6 · Updated 14 Dec 2026 for FD-059. Event details are in section 2 and Appendix A.
>
> Use this design for what to build and AGENTS.md for how the team works. Check platform facts with Forge MCP and report discrepancies to the captain.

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
13. [Actions (MCP)](#13-actions-mcp)
14. [Resolvers (screens → backend)](#14-resolvers-for-jira-screens)
15. [Live mode (Jira trigger)](#15-live-mode-jira-trigger)
16. [Teamwork Graph, Jira and Confluence access](#16-teamwork-graph-jira-and-confluence-access)
17. [UI spec](#17-ui-spec)
18. [Manifest template](#18-manifest-template)
19. [Editions and the build script](#19-editions-and-the-build-script)
20. [Drafts from incidents](#20-drafts-from-incidents)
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
31. [Agent instructions](#31-agent-instructions)
32. [Picking up the relay](#32-picking-up-the-relay)

Appendix A. [Official event page text](#appendix-a-official-event-page-text)

---

## 0. Rules for agents (read first)

> **FD-062 lifecycle and navigation.** See the [product review](qa/FD_062.md) for the current behavior. `retireDrill` and the retired filter on `listDrills` require administrator access. Source history uses the existing drill records. The newest publication replaces older versions of the same source and a retired publication stays withdrawn. Scenarios can carry `sourcePageId`, `superseded` and `retiredAt`. `resolveSource` verifies visibility and returns a target identifier. A debrief can flag `contactsUnavailable` while retaining the saved score. No new scopes or modules.
>
> **FD-061 enterprise update.** The [enterprise review](qa/ENTERPRISE_REVIEW.md) supersedes earlier display names and demo instructions. FireDrill opens Simulation, Drill library, Readiness and Settings. Jira matches exclude samples. The approved `automaticComments` setting defaults to off for new installations and preserves previous installations with a v005 checkpoint. The existing module keys, RPC names, storage tables and score rules stay unchanged.
>
> **FD-060 release update.** Jira administrators manage settings, demos, drafting and publication.
> `getSettings` returns a read-only `canManage` flag. Every mutation checks the administrator permission
> independently. Drafting and publishing require a Done incident. The issue panel uses `isResolved` to show when drafting is available. Real drafts, publications and plays require source access. Check the [release review](qa/RELEASE_REVIEW.md)
> before using any historical walkthrough below.

> **FD-059 · 14 Dec 2026.** The paid Rovo agent, skill and two agent-only actions have been removed from source.
> **Turn into drill** uses fixed rules, validation and human publication ([section 20](#20-drafts-from-incidents)).
> Older `createdBy: 'rovo'` drills remain playable. Both editions keep `rovo:mcp` and `app.rovo` for four read-only
> MCP tools. External access without a Rovo entitlement still needs a live check. Best Agents is out of scope.
> See [HANDOFF.md](../HANDOFF.md) for the installed versions. Older deployments can still show the agent.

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
| 5 | **Live mode** | A real repeat prompts one comment directing readers to the permission-checked issue panel. | Jira trigger |

### The knowledge loop

Past incidents → FireDrill drafts drills from them → team plays drills → readiness per service → next live outage gets matcher + live-mode warning → new postmortem → back to the start.

### Minimum winning version (must work on the team site by 16 Dec)

- "Load Demo Drills" seeds everything.
- DRILL-101 plays end to end with blast map, clock, score and debrief.
- `match-past-incident` works from Claude Code over MCP.
- **Turn into drill** builds a valid draft from a real Jira issue with synthetic incident text, without AI.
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
| Core requirement | Build on Forge **and integrate with at least one** of: Jira, Confluence, Jira Service Management, Bitbucket, Teamwork Graph, Rovo. FireDrill uses Jira, Teamwork Graph and, in Judge, Confluence |
| Eligibility (Official Rules) | Forge manifest with at least one Forge module; new, or rebuilt on Forge during the submission period |
| Official deadline | 22 Dec 2026, 12:00 PM PT = **23 Dec, 1:30 AM IST** |
| Our deadline | **22 Dec, 8:00 PM IST** (5.5 h buffer). Early eligible submission **20 Dec** (see participation prize) |
| Forge LLMs | Optional. Not turned on by default in the Forge CLI; you're charged only if your code calls the Forge LLM APIs; Codegeist gives no Forge LLM credits. **We don't use them: FireDrill uses no AI. Drafts come from fixed rules in `src/shared/draft.ts`** |
| Total prize pool | $120,000+ plus other prizes |
| 1st place | **$15,000**, 3 winners. Also: 2 tickets per winning team to **Team 2027 (AMER)** (travel not included), recognition on Atlassian's blog, signed limited-edition **Atlassian Williams Racing** swag |
| 2nd place | **$8,000**, 3 winners. Opportunity to be featured in the winner announcement on the Atlassian blog |
| 3rd place | **$5,000**, 3 winners. Same blog opportunity |
| Grand prize split | **Confirmed (V14):** the prize table gives Qty "3 (1 per Category)" for First, Second **and** Third Place. So we compete against the other *Apps for Software Teams* entries for one 1st, one 2nd and one 3rd |
| Bonus prizes | 4 bonuses × **$1,500**, **6 winners each** (section 2.4) |
| **Prize cap** | **One submission can win at most one Grand Prize and one Bonus Prize** (Official Rules). Pursue MCP, Teamwork Graph and Marketplace with the evidence in section 2.4. |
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
| "Connecting work across silos" | One drill joins Jira incidents, Confluence postmortems/runbooks and people from the Teamwork Graph | Turn into drill and the debrief’s “Ask next time” |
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
| Best Agents (dropped on 14 Dec) | An eligible agent, connector or reusable skill and actions | FD-059 removed the agent and skill | Omit this category from the entry |
| **Best app with Atlassian MCP** | A Forge app exposing an MCP server | `rovo:mcp` with 4 read-only tools | [MCP rehearsal](MCP.md) and video at 2:30 |
| **Best apps with Teamwork Graph integration** | Connects data into the graph **and/or** consumes data from the Teamwork Graph API | We **consume** (responders). An app can read the graph or provide a connector, not both, so we only read | Video 1:20, 3:50; Readiness note |
| **Best Marketplace published app** | Published to the Marketplace or submitted for listing; give the listing link or the Marketplace review-ticket link | Free, Jira-only Marketplace edition (App ID #2) | Review-ticket link in Devpost; on screen at 4:10 |

### 2.5 What to submit (official list) → owner

| Item | Official wording (short) | Owner | Where |
|---|---|---|---|
| Access | Installation link for judges and the review team, plus **all necessary instructions**; create the link by following Atlassian's "Start sharing your app" guide | P1 | Section 26 |
| Demo video | **Under 5 minutes**, shows the project and any relevant bonus-prize specifics, uploaded to **YouTube** and **public** | P6 | Section 27 |
| Category | Name the category and the bonus prizes; provide the materials each bonus needs (review-ticket link) | P1 | Section 26 |
| Explanation | Describe how the project meets the main technology requirement | P1 + P4 | [Devpost draft](DEVPOST.md) |
| Submit | Complete the **entire** Devpost form before the deadline | P1 | Section 26 |

### 2.6 Official build sessions

The [Codegeist event page](https://codegeist2026.devpost.com/) links to the getting-started video and the
Devpost webinar. The [Atlassian event page](https://ace.atlassian.com/events/details/atlassian-atlassian-developers-presents-codegeist-2026-explore-forge-remote-agents/)
hosts the Remote Agents replay. Use the [competition rules](https://codegeist2026.devpost.com/rules) for entry requirements.

### 2.7 Notes from the session videos

FD-038 · 14 Dec 2026 · Satwik / Codex reviewed timed frames across the recordings, the publisher's chapters
and written Q&A, and the team's earlier getting-started transcript notes. The public caption feeds returned
no text. The spoken Q&A was not independently transcribed.

| Session | Evidence | FireDrill decision |
|---|---|---|
| [Getting started](https://www.youtube.com/watch?v=uac46B7aXmA&t=59s) | The developer site at 00:59 precedes CLI installation at 02:01. The community segment starts at 03:49. | Build only on a [developer site](https://go.atlassian.com/cloud-dev). Use [Forge 101](https://go.atlassian.com/forge-101) for setup and tag questions `codegeist-2026`. |
| [Build AI workflows](https://www.youtube.com/watch?v=6h-utBbScWE&t=1650s) | Devpost's written Q&A covers judging at 27:30, [how judges test](https://www.youtube.com/watch?v=6h-utBbScWE&t=2415s) and [Forge eligibility](https://www.youtube.com/watch?v=6h-utBbScWE&t=2670s). A Forge integration can enter without AI or a Rovo agent. Judges follow the demonstrated workflow and can enable MCP themselves. | Keep FD-059. Show a labelled Jira Bug becoming a reviewed drill. Give judges the same steps and an explicit [admin setup step for MCP](MCP.md). This does not establish MCP availability on a site without a Rovo entitlement. |
| [Explore Forge Remote Agents](https://www.youtube.com/watch?v=lPe437Q5uGc&t=1360s) | The architecture diagram near 22:40 separates Forge and a remote service. The [sequence diagram near 60:00](https://www.youtube.com/watch?v=lPe437Q5uGc&t=3600s) shows a request for missing input. [Atlassian's connector reference](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent-connector/) specifies an externally hosted A2A server. | Keep FD-037 out of scope. FireDrill has no remote agent host. The four read-only MCP tools remain a separate entry under the MCP bonus. |

---

## 3. Platform facts (verified)

These were checked against Atlassian docs and developer-community posts in Dec 2026. Re-check anything marked ⚠ on Day 1 (section 30).

**Forge basics**
- Runtime: `nodejs22.x`. Node.js 22 LTS (22.23.4+) or 24 LTS on laptops.
- CLI: `npm install -g @forge/cli@latest`; login with an API token created as "API token with scopes" → Forge.
- Use a free [developer site](https://go.atlassian.com/cloud-dev) with synthetic data. See [setup and site permissions](SETUP_NOTES.md).
- Getting started: go.atlassian.com/forge-101. Docs hub: developer.atlassian.com/platform/forge. Help: community.developer.atlassian.com with the tag `codegeist-2026`.
- Coding agents get current Forge knowledge from the Forge MCP server `https://mcp.atlassian.com/v1/forge/mcp`, or in Claude Code: `/plugin install forge-skills@atlassian-forge-skills` (adds Forge skills, Forge MCP and the Atlassian Design System MCP).

**MCP for coding agents**
- Forge’s [MCP module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) names its action keys under `rovo:mcp.tools`. Both editions expose only the four GET actions in section 13.
- Keep `app.rovo` with tag `fdrill` (up to 8 characters), a description of up to 100 characters and keywords. Atlassian requires this metadata for MCP deployment from 5 Jan 2027. It does not create an agent.
- A site admin enables the tools on the installed app. The client connects to `https://mcp.atlassian.com/forge/<appId>` using the user’s Atlassian account. The [MCP guide](MCP.md) separates the prior test from the pending FD-059 check.

**Teamwork Graph**
- Read API is in Preview. Calls run **only as the user**: `api.asUser().requestTeamworkGraph(...)` in the backend or `requestTeamworkGraph()` from `@forge/bridge` in the UI. **Never from triggers** (no user there).
- Scopes are **per object type**: `read:graph:<object>:<product>`, e.g. `read:graph:issue:jira`, `read:graph:project:jira`, `read:graph:user:atlassian`, `read:graph:team:atlassian`, `read:graph:page:confluence`. The old `read:graph:jira`/`read:graph:confluence` are being retired. You need a scope for every object type a query starts from or returns.
- Apps with these scopes may need an **org admin** to install: tell judges to install as admins.
- Use `objects(ids:)` with Jira issue IDs. [Graph notes](GRAPH_NOTES.md) record the proven query and per-issue REST fallback.
- An app can read the graph **or** provide a graph connector, not both. We only read.

**Marketplace and editions**
- Apps compatible with Jira + Confluence (`app.compatibility`) can be listed **only as paid**. Our Marketplace edition is Jira-only and free.
- Once an app is submitted for listing it can't be shared by install link. Judges need an install link. So: **two app IDs** from one codebase (section 19).

**Assignable agents**
- FD-037 is closed to new work. See V12 and [the session notes](#27-notes-from-the-session-videos). A remote connector would require outside hosting.

**Other**
- The `sql` module uses the MySQL engine. [Database helpers and migrations](../src/services/db.ts) define the stored data.
- Jira event trigger for new issues: `avi:jira:created:issue` (runs as the app).
- Forge Realtime is GA but **not needed**; don't use it.

---

## 4. Architecture

The two editions use one codebase and separate app IDs. The [architecture diagram](img/architecture.svg) shows the data paths.

| Entry point | Processing | Result |
|---|---|---|
| Jira project page and issue panel | Resolvers call the engine, matcher, validator and data services | Play, debrief, readiness and issue guidance |
| Turn into drill | `draftDrillFromIncident` reads the issue as the user, builds the scenario and validates it | Shared draft in Forge SQL, pending human publication |
| Coding agent | Four read-only MCP actions call the same matching and readiness logic | Text and structured results |
| Jira issue created | Live Mode runs as the app, excluding samples and restricting the search to the same project without a security level | At most one comment for a qualifying match |
| Daily schedule | Privacy trigger checks when the next report is due | Weekly report and cleanup of closed accounts |

**Principles**
- `src/shared` contains pure TypeScript. Keep Forge calls in the resolvers, triggers, actions and services.
- Teamwork Graph runs as the user. Judge can read linked Confluence pages. Marketplace is Jira-only.
- The Library filters real drafts and publications by source access. Only published drills contribute drill guidance to matches and readiness.
- Demo mode makes everything work on a fresh, single-user site.

---

## 5. Repository layout

```
firedrill/
  CLAUDE.md                     # loads AGENTS.md and adds Claude Code instructions
  AGENTS.md
  README.md                     # setup + scripts
  docs/BLUEPRINT.md             # this file
  docs/qa/                      # local smoke test and live access checklist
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
    ui-smoke.mjs                # local browser walkthrough
    check-listing.mjs           # Marketplace field lengths
  src/
    shared/                     # pure logic, no @forge imports (P2, P3)
      types.ts                  # section 6 — FROZEN
      engine.ts                 # applyChoice, startState (P2)
      score.ts                  # scoreAttempt, band (P2)
      validate.ts               # validateScenario (P2)
      draft.ts                  # fixed-rule draft builder (FD-059)
      matcher.ts                # normalise, matchIncidents (P3)
      readiness.ts              # readiness (P3)
      format.ts                 # text formatting for actions (P4)
    services/                   # Forge-facing data access
      db.ts                     # Forge SQL helpers + migrations (P2)
      jira.ts                   # Jira REST (P3)
      confluence.ts             # Confluence REST, judge edition only (P3)
      graph.ts                  # Teamwork Graph, asUser only (P3)
      demo.ts                   # demo seeder (P2)
      incidents.ts              # permission-filtered memory and responders
      drafting.ts               # source checks, validation and draft saves
      editionFlags.ts           # isJudgeEdition() etc. (P1)
    actions/                    # one file per action (P4)
      matchPastIncident.ts
      getVerifiedRunbook.ts
      findServiceResponders.ts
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

The [TypeScript definitions](../src/shared/types.ts) are frozen. Use them directly. Existing drafts may retain their earlier authorship.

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
  createdBy: 'demo' | 'template' | 'human' | 'rovo'; // 'rovo' is retained for older records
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
3. If the choice is a `diagnostic` with `consultsKnowledge` and no trap or fix was chosen before it → `consultedBeforeTrapOrFix = true`.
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

File `src/shared/validate.ts` (P2). `validateScenario(input: unknown): ValidationResult`. Must accept **unknown JSON** from saved and newly built scenarios. Each error is one short, specific sentence that tells a reviewer what to fix, e.g. `"Node n2 choice c2b: nextNodeId 'n9' does not exist."`

Rules (each one = one unit test pass + one fail):
1. Shape: all required fields of `DrillScenario` have the correct types. The draft service sets the source, status, authorship and allocated ID before validation.
2. `drillId` matches `/^DRILL-\d{3,10}$/` (up to 10 digits fits the `VARCHAR(16)` column; audit 15 Dec).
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
3. Preserve HTTP error codes, common operational identifiers and four- or five-digit codes. Filter timestamps, UUIDs, long hexadecimal IDs and other numeric noise.
4. Drop stop words (`the a an and or of to in on at for is are was were be it this that with from by as`).
5. Drop tokens shorter than 2 characters.

**matchIncidents:**
- Corpus = for each incident: `title + ' ' + symptoms + ' ' + service`.
- TF-IDF weights over the corpus (smooth idf: `ln((N+1)/(df+1)) + 1`), cosine similarity between query and each incident → `text` in 0..1.
- `svc` requires a nonempty whole service name in the query or component. Treat hyphens and underscores alike.
- `err` checks the title and symptoms for a shared error identifier.
- Independent symptom terms contribute up to 0.36 to cosine similarity (0.14 per additional clue, total capped at 1).
  Weight that evidence at 60 points, the service at 30 and an error identifier at 10. Cap weak evidence
  at 29 without an error identifier. See [the current regression set](qa/MATCHER_BENCHMARK.md).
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

- `publishedDrillIds` = published drills whose `serviceName` equals `service`, ignoring letter case. The Readiness tab lists such spellings as one service.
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
  created_by    VARCHAR(16)  NOT NULL,          -- demo | template | human | rovo (legacy)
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

**Draft review.** `draftDrillFromIncident` saves a validated draft. For a new Jira source, cache only the issue snapshot
visible to the user. Leave existing incident records intact. For matches, details, runbooks and
Live Mode, resolve drill links and missing guidance from published scenarios for that source.
Ignore cached links and proposed fixes from older draft saves. If several drills qualify, link the
highest numbered published drill. IDs increase on creation and the schema has no publication
timestamp. Preserve the source's own guidance and suppress lines removed from Jira. A pending
replacement leaves the earlier published drill in place. Runbooks can also include other published
drills for the service.

---

## 13. Actions (MCP)

Drafting runs through the UI resolver in section 14. No MCP tool creates, edits or publishes a drill.

Owner P4 (`src/actions/*`). Each handler:
- reads the named input on the payload or under `payload.inputs`,
- returns **plain text followed by fenced JSON** on success,
- gives a short explanation and recovery step on failure, and
- never invents IDs, people or fixes.

| Key | Verb | Inputs | Does | Returns (JSON part) | Exposed via |
|---|---|---|---|---|---|
| `match-past-incident` | GET | `symptom` | Match current Jira-visible incidents and enabled demo data | Up to three usable matches | MCP |
| `get-verified-runbook` | GET | `serviceName` | Combine visible incident guidance, publications and optional Judge runbook text | Verified steps, traps and runbook reference | MCP |
| `find-service-responders` | GET | `serviceName` | Use Graph as the user, per-issue Jira fallback and enabled demo responders | `ServiceReadiness` | MCP |
| `get-service-readiness` | GET | `serviceName` | Summarise the same readiness data | `ServiceReadiness` | MCP |

**Text templates** (in `src/shared/format.ts`):

`match-past-incident`, top result ≥ 60 (example output: every value comes from the match, never hardcoded):
```
Best match: INC-204 (91%) — "Checkout latency +400%: Redis retry storm" on checkout-api.
DO NOT: restart the primary DB or Redis; last time it caused a cascade to orders-api and billing-worker.
VERIFIED FIX: set RETRY_JITTER=true in checkout-api config (runbook RB-checkout step 4)
Practise it: DRILL-101. People who fixed it before: Priya Nair (demo).
```
Live Mode sends readers to the issue panel. Its comments omit all source details (section 15).
No match ≥ 30: `No past incident matches "<symptom>". FireDrill has <N> incidents in memory.`

---

## 14. Resolvers for Jira screens

All in `src/resolvers/index.ts` with `@forge/resolver`. UI calls them through typed wrappers in `static/main-ui/src/lib/api.ts`.

| Resolver | Payload | Returns | Owner |
|---|---|---|---|
| `getContextInfo` | – | `{ moduleKey, issueKey?, projectKey?, isJudgeEdition, demoMode }` | P6 |
| `listDrills` | `{ status? }` | `DrillScenario[]` (summary fields ok) | P6 |
| `getDrill` | `{ drillId }` | `DrillScenario` | P5 |
| `startAttempt` | `{ drillId }` | `PlayState` | P5 |
| `choose` | `{ drillId, state, choiceId }` | `PlayState` (server runs `applyChoice`) | P5 |
| `finishAttempt` | `{ drillId, state }` | `Debrief` (saves the attempt only for a published drill; previews are not practice) | P5 |
| `draftDrillFromIncident` | `{ issueKey }` | `{ ok: true, drillId, title, serviceName }` or `{ ok: false, errors[] }` | FD-059 |
| `publishDrill` | `{ drillId }` | `{ ok, errors? }` (validates on the server first) | P6 |
| `getReadiness` | `{ service? }` | `ServiceReadiness[]` (all services if none given) | P6 |
| `getIssueMatch` | `{ issueKey }` | `{ matches: MatchResult[], isIncident, isResolved }` | P6 |
| `loadDemoDrills` | – | `{ drills, incidents }` counts | P6 (calls P2's seeder) |
| `clearDemo` | – | `{ ok }` | P6 |
| `getSettings` | – | `{ demoMode, matchThreshold, incidentIssueType, incidentLabel, onboarded, issueTypeExists, canManage }` | P6 |
| `saveSettings` | partial settings | `{ ok }` | P6 |
| `listIncidentIssues` | – | recent incident issues `{ key, summary, resolved }[]` for the "New drill from incident" picker | P6 |

The client may run `applyChoice` locally for instant animation, but the **server result is the truth** and `finishAttempt` re-scores from the path.

---

## 15. Live mode (Jira trigger)

Owner P4 (`src/triggers/liveMode.ts`). Runs **as the app** (no Teamwork Graph).

1. Event `avi:jira:created:issue` → get the issue key from the event.
2. Read the issue as the app, including its type, labels, summary, description and components.
3. Stop unless `isIncident(issue, settings)`: type is `incidentIssueType` **or** label `incidentLabel` (section 12). Note: if the judge adds the label after creating the issue, `created` won't fire again; the judge steps say to add the label while creating.
4. Stop if `hasLiveComment(issueKey)`.
5. Match summary and description with the first component as a service hint. Exclude the new issue itself. Exclude samples, other projects and security-level issues in the app search.
6. Stop unless top score ≥ `matchThreshold` (60).
7. Claim the event with `claimLiveComment(issueKey, incidentId)`. If already claimed, stop.
   Post a prompt to open the panel. Do not put keys, names or advice in the permanent Jira comment.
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

`static/main-ui`: React 18 + Vite + TypeScript, styled with Atlassian design tokens (`--ds-*` CSS variables from `view.theme.enable()`, with local fallbacks). No Atlaskit component packages, to keep the bundle small. One bundle; `App.tsx` picks the view from `getContextInfo().moduleKey`.

### First run (P6): onboarding
Administrators can configure Jira incidents, load site-wide sample training or skip setup. Loading samples starts the first sample drill. Other users see published drills or administrator guidance.

### Project page (`firedrill-war-room`): four tabs
**Simulation · Drill library · Readiness · Settings**

Simulation follows Jira's theme. Show the incident source, target time, simulated elapsed time, last result and actions. Keep the disruption count, service dependency map and action history visible without jolting the screen. Use a text equivalent for narrow frames. Report score and time separately. See the [current walkthrough](../README.md#try-the-demo-drills).

**Drill Library (P6)**
- List the drill ID, title, service, status, source key and target MTTR. The Library shares draft text and source keys across the installation.
- Drafts show validation ticks (re-run `validateScenario` client-side): "✓ 3 steps · ✓ exactly 1 root fix · ✓ every choice leads somewhere · ✓ 2 traps with blast effects · ✓ clues on every diagnostic". Buttons Preview in Simulation, then Review for publication and Publish drill.
- Empty state: "No drills yet" + big **Load Demo Drills** button. Also a small "Clear demo data" link.
- **+ New drill from an incident** opens `listIncidentIssues`. **Turn into drill** calls `draftDrillFromIncident`. Show missing or ambiguous guidance inline, then offer Preview and Publish on saved drafts. Publishing ends an active preview. Clearing demo data drops the old picker results and keeps user-created drills.

**Readiness (P6)**
- Table per service: service, "2 of 5" pill (green all, amber some, red none), last drill date, published drills. Expand row → responder names with drilled ✓/–. Note under table: "Responders = people who resolved this service's incidents (Teamwork Graph)." No ranking.

**Settings (P6)**
- How FireDrill recognises incidents: issue type (dropdown of the site's types; shows "not on this site" if `Incident` is missing) and label (default `incident`).
- Site-wide switch for automatic comments, then a minimum similarity score (40–90, default 60).
- Demo data: status + Load / Clear buttons.
- MCP: the server URL `https://mcp.atlassian.com/forge/<appId>` with a Copy button and the three admin steps to enable external MCP.
- Short "Privacy" text: data stays in Forge SQL; no external servers; drafts need a human to publish; no people rankings.

### Issue panel (`firedrill-issue-panel`, P6)
- If the issue is an incident (`isIncident`: type or label): best match card (incident, %, trap, fix, drill ID) + "Turn into drill" button (calls `draftDrillFromIncident`; FD-059) + responders for the matched incident's service.
- Otherwise: one line "FireDrill shows matches on incidents. Add the label `<incidentLabel>` [or use the <incidentIssueType> issue type] to use it here." (from Settings).

### Rules
- Jira's look (design tokens) everywhere except the War Room interior.
- Light + dark mode via tokens.
- Loading = skeletons; errors = section message with a retry.
- 1280 px wide must look right; no horizontal scroll.
- A judge must be able to go install → demo button → playing DRILL-101 in under 30 seconds.

---

## 18. Manifest template

[manifest.template.yml](../manifest.template.yml) defines the modules and scopes. Edit that file and regenerate
`manifest.yml`. Keep the generated file and `src/services/edition.generated.ts` out of git.

| Surface | Module keys or resources | Check |
|---|---|---|
| Custom UI | `firedrill-war-room`, `firedrill-issue-panel` | Both use `main-ui` and `main-resolver`. |
| Background work | `firedrill-live-mode`, `firedrill-privacy-report` | Issue creation and a daily scheduled check. See section 15. |
| Storage | `firedrill-db` | Forge SQL. See section 12. |
| Coding agents | `firedrill-mcp` | The four GET actions in section 13. Retain the `app.rovo` metadata from section 3. |

No agent, skill, incident-detail action or write action belongs in the generated manifest. Both editions
are checked by [the edition-switch tests](../test/tooling/deploy-editions.test.mjs). Authenticated Forge lint
and installation checks are separate release steps.

---

## 19. Editions and the build script

[editions.json](../editions.json) contains both registered app IDs, descriptions and flags.
[build-manifest.mjs](../scripts/build-manifest.mjs) applies the chosen values and handles lines marked `# judge-only`.
The [package scripts](../package.json) generate the intended edition **before** running tests and typechecking.

| Edition | Local build | Distribution |
|---|---|---|
| Judge | `npm run build:judge` | Jira and optional Confluence, 10 scopes. Use this app’s production install link. |
| Marketplace | `npm run build:marketplace` | Free Jira-only app, 7 scopes. The three Confluence scopes and calls are absent. Use the listing or review ticket. |

**Offline checks** require Node 22 and the root and UI packages. For each edition run its local build,
`npm test`, `npm run typecheck` and `npm run ui:build`. Run `node scripts/check-listing.mjs` and the
[Chromium walkthrough](qa/UI_SMOKE.md). Restore Judge with `npm run build:judge`.

**Release checks** require the app contributor and the agreed target. Run authenticated lint on the new
manifest after building the UI. The Judge script passes its environment to `forge deploy`. Select development
explicitly for the first run ([setup](SETUP_NOTES.md)). Confirm the installed version after upgrade.
The Marketplace script deploys to **production**. Promote only after testing and team approval.
A local build, a git push and a Forge deployment are separate steps.

---

## 20. Drafts from incidents

1. The issue panel and Library call `draftDrillFromIncident({ issueKey })`. The [draft service](../src/services/drafting.ts)
   reads Jira as the signed-in user. Only enabled synthetic incidents may be read directly when Jira has no visible source.
2. Use the current description and, on Judge, available linked postmortem text. Replacements use current source
   fields. A previous publication cannot supply a missing line to a new draft.
3. Include distinct `Wrong move:` and `Verified fix:` lines. `Fix:` and `Resolution:` also supply a fix.
   `Resolved by:` identifies a person. It ends a field and cannot supply the remedy.
   Begin each action with the distinguishing instruction so the two button labels remain different when shortened.
   A missing field or indistinguishable actions produce guidance and no save.
4. The [builder](../src/shared/draft.ts) creates three steps with a stable choice order per incident.
   It prefers a Jira component, the Services line, then a known service. Dependencies must refer to other services
   on the map. The starting alert omits labelled answers.
5. Recheck source access before saving. Allocate the next drill ID, set `createdBy: 'template'` and `status: 'draft'`,
   validate and insert. Retry a taken ID without replacing another draft. Return errors to the Library or issue panel.
6. Preview plays the draft with a full debrief but saves no attempt. A person checks the source, warnings and fix before publishing.
   Team members with access to the source can read the draft and source key in the Library. Only published drills appear in the
   War Room picker or contribute to readiness and incident guidance. Current Jira text remains available independently.
   Older drills retain their original authorship.

For a reproducible example, use [the Search incident](../README.md#turn-your-own-incident-into-a-drill).
Choose dashboards, ask who knows the service and apply the fix. Expect 100. Check the issue panel as well.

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

INC-251 has **no seeded drill**. It can be used to test creation in the Library. Use the ID returned by the resolver.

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
- Record the Search example below on a real Jira issue with synthetic data. Show its actual key and the newly allocated drill ID.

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

### Local development
1. Use Node.js 22 (22.23.4+), Git and an editor. Read the current relay files in section 0.
2. Install packages on a fresh clone with `npm ci` and `npm ci --prefix static/main-ui`.
3. Follow section 19 for both editions. The standalone preview and Vitest suite require no Forge account.

### Developer installation
- Use a free developer site with synthetic data. See [setup notes](SETUP_NOTES.md) for the app contributor,
  install, upgrade and site-admin steps. Use the registered app IDs. Avoid registering a replacement app.
- An external MCP client is optional for the Jira walkthrough. To test it, use the [MCP instructions](MCP.md).
  The separate Forge documentation MCP endpoint is `https://mcp.atlassian.com/v1/forge/mcp`.
- Keep the Marketplace partner listing, privacy policy, support contact and Judge distribution link with the
  release owners in [STATUS.md](STATUS.md).

---

## 23. Team, ownership and backlog

FD-062 covers the approved drill lifecycle and navigation changes in the shared model, storage, services, actions, resolvers and project and issue views, the site comment controls, first-launch media and motion, independent review, related tests and documentation.

FD-061 covers professional workflow repairs in the project UI, issue panel, manifest display title, sample copy, settings, trigger, incident guidance, scoring explanations, readiness, related browser and regression tests and current documentation.

| Role | Owner of | Folders |
|---|---|---|
| **P1** Captain & integrator | repo, manifest, editions, deploys, install link, Marketplace, Devpost | root, `scripts/`, `editions.json`, `manifest.template.yml`, `src/services/editionFlags.ts` |
| **P2** Drill engine & content | engine, score, validator, SQL, demo data, seeder | `src/shared/{engine,score,validate}.ts`, `src/services/{db,demo}.ts`, `src/demo/` |
| **P3** Incident memory & Graph | matcher, readiness, Jira/Confluence/Graph services | `src/shared/{matcher,readiness}.ts`, `src/services/{jira,confluence,graph}.ts` |
| **P4** MCP and Live Mode | read-only actions, MCP, trigger, fixed-rule drafting with P2 and P6 | `src/actions/`, `src/shared/format.ts`, `src/triggers/`, FD-059 files below |
| **P5** War Room | drill player, blast map, debrief, War Room resolvers | `static/main-ui/src/warroom/`, War Room resolvers |
| **P6** Screens, demo & video | Library, Readiness, issue panel, api.ts, listing assets, video | `static/main-ui/src/{library,readiness,panel,lib}/`, other resolvers |

Buddies: P1↔P2, P3↔P4, P5↔P6.

### Backlog (use ticket IDs as commit prefixes on main)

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
- **FD-033** Source access and simultaneous saves through `draftDrillFromIncident`. See the [live checks](qa/INCIDENT_ACCESS.md).
- **FD-034** Agent and skill superseded by FD-059. Preserve older stored drafts.
- **FD-035** External MCP on; Claude Code demo rehearsed 5× (RedisTimeoutError → INC-204).
- **FD-036** Live-mode trigger (section 15). *Done:* new SHOP Incident "RedisTimeoutError on checkout-api" gets exactly one comment, and a Bug with label `incident` also gets one.
- **FD-037** Assignable agent stretch goal dropped (V12 and FD-059).
- **FD-038** Review the public build sessions. See [section 2.7](#27-notes-from-the-session-videos) for the evidence and decisions (V15).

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
- **FD-053** Issue panel with a match card, responders and **Turn into drill** via `draftDrillFromIncident`.
- **FD-054** All empty/loading/error states; light/dark check.
- **FD-055** Listing assets: icon, 3–5 screenshots, short + long description, privacy page. **By 17 Dec.**
- **FD-056** Video (section 27): script, record, edit, captions, upload public. **First cut by 20 Dec** (for FD-009), final by 21 Dec.
- **FD-057** First-run onboarding + Settings tab + "New drill from an incident" picker (section 17).
- **FD-058** Impact research: 2–3 credible, linked sources on incident cost / on-call onboarding for the pitch. No invented numbers. **By 17 Dec.**
- **FD-059** Remove the paid agent and skill. Create validated drafts using `src/shared/draft.ts`, `src/services/drafting.ts`, the resolver and both UI entry points. Retain MCP and earlier drills. Verify after upgrade.

---

## 24. Schedule

| Date | Focus | Milestone |
|---|---|---|
| Thu 10 – Sun 13 Dec | Setup, contracts, core features, early Judge and Marketplace deployments | Previous-build evidence in section 30 |
| Mon 14 – Wed 16 Dec | FD-059 deployment and upgrade, no-demo walkthrough, external MCP and two-user checks | **16 Dec team review** |
| Thu 17 Dec | Criteria review and listing assets | Address the lowest scoring criterion |
| Fri 18 Dec | Marketplace submission and bug fixes | **Feature freeze 11:59 PM** |
| Sat 19 Dec | Clean-site install test from the Judge production link | Record build, scopes and result |
| Sun 20 Dec | First video cut and early Devpost submission | FD-009 |
| Mon 21 Dec | Video editing and captions | Public YouTube video under five minutes |
| Tue 22 Dec | Final Devpost checks | **Internal deadline 8:00 PM IST** |

Follow the relay on `main`. Daily smoke testing is tracked in FD-005.

---

## 25. Testing and QA

**Offline checks** are in section 19. CI runs the typecheck and tests on pushes to `main` and pull requests. Run the [local UI walkthrough](qa/UI_SMOKE.md) separately.

**Evening smoke test (P1, 10 min, on team site):**
- [ ] `forge lint` clean; `forge deploy` ok
- [ ] Load Demo Drills works (and twice in a row)
- [ ] DRILL-101: path c1b→c2a→c3a gives 55 gap; replay c1a→c2c→c3a gives 100 ready
- [ ] Blast map turns orders-api + billing-worker red after c1b
- [ ] Library → INC-251 → Turn into drill. Check validation, Preview, Publish, the picker and readiness. Use the returned ID.
- [ ] An admin enables the four external tools. Follow the [MCP rehearsal](MCP.md) with `RedisTimeoutError checkout-api`. Record the client, site entitlement and build.
- [ ] With demo drills loaded, create a Bug labelled `incident` with summary `RedisTimeoutError on checkout-api`, no component or description → panel shows INC-204 and DRILL-101. A demo match alone triggers no comment
- [ ] Readiness shows checkout-api with responders

**Clean-site test (19–20 Dec, by someone who didn't build it):** install from the link as site admin on a **fresh Jira Software site with no Incident issue type**; follow Devpost judge steps word for word; play a drill within 30 s; try to break it (no drills, unknown service, empty symptom, invalid JSON, non-incident issue); light/dark; 1280 px.

**No-demo test** (required before early submission). Follow the [README walkthrough](../README.md#turn-your-own-incident-into-a-drill) on a fresh developer installation. Apply the `incident` label to each Bug at creation and leave components empty.

1. Choose **Use my own incidents**, create a Bug with the section 21 sample and move it to Done.
2. Generate a draft in the Drill Library, refresh, preview, publish and play to the end.
3. Create a second Bug with summary `search-api: Search results empty after index rebuild (EmptyIndexError)` and an empty description. Expect one Live Mode prompt. Open the panel to see the first Bug, its fix and the new drill.

**Draft and access checks (FD-025 / FD-033 / FD-059).** Use the [two-user checklist](qa/INCIDENT_ACCESS.md)
and [replacement procedure](SETUP_NOTES.md#7-two-user-checks-on-a-developer-site-fd-025-and-fd-033).
For a new, unlinked source, try `Resolved by:` without a fix, then identical wrong and correct actions.
Each should request a correction and leave the Library unchanged. Supply distinct guidance and retry.
Jira’s own fix can already be visible before publication. Check that the draft link is absent and that
an older published link stays in place until the replacement is published.

**Criteria review (17 Dec, whole team, 30 min):** score our own build 1–5 on each of the five criteria in section 2.3 and fix the lowest first.

**Security/privacy:** MCP read-only; drafts until published; no people ranking; no egress; run `forge-security-review` and `forge-app-review` skills before submitting.

---

## 26. Submission

Use [DEVPOST.md](DEVPOST.md) for the form and [LISTING.md](LISTING.md) for Marketplace. Replace placeholders
with verified evidence. Keep the previous build’s results dated.

- **18 Dec** · Submit the free Jira-only Marketplace app once its production build and listing are ready.
  Keep the review-ticket URL for the Marketplace bonus.
- **19 Dec** · Check the Judge production install link on a fresh developer site. Confirm the build matches the video.
- **20–22 Dec** · Aayush submits under Apps for Software Teams. Include the verified MCP and Teamwork Graph
  evidence. Include Marketplace only with its listing or review ticket. Review the team details, public video,
  privacy report and live walkthrough before finalising the form.

**Judge steps** for the upgraded Judge edition
1. As site admin, install from the Judge link and open FireDrill War Room in a Jira project. Use synthetic issues.
2. Try the demo drills. Play the 55 and 100 routes in section 25.
3. Create a Bug labelled `incident` at creation with summary `RedisTimeoutError on checkout-api` and an empty description. Open the issue panel to see the demo match. Samples alone do not trigger comments.
4. Use the [Search sample](../README.md#turn-your-own-incident-into-a-drill), mark it Done, then use **Turn into drill**. Check the draft, preview it, publish it and play. Try the follow-up in the same project. Confirm the comment directs readers to the panel.
5. Open Readiness and inspect checkout-api. Check that responders are grouped by service.
6. Optional MCP test with an enabled installation and a connected client. See [the four calls](MCP.md#verify-the-calls).

---

## 27. Demo video script

Follow [VIDEO.md](VIDEO.md) for the shot list, narration and evidence checks. The planned cut runs 4:40.
Show the actual Jira issue and draft ID, validation ticks and human publication. Record the coding-agent
scene on a verified installation. Keep credentials, OAuth screens and personal information out of frame.
Publish on YouTube only after checking the release build, bonus claims and running time.

---

## 28. Risks and fallbacks

| Risk | Signal | Fallback | Owner |
|---|---|---|---|
| Behind schedule | Not playable on 16 Dec | Cut in order: Confluence reading → live mode → readiness tab. Keep War Room, MCP matcher, drafts from incidents. **(decide: P1)** | P1 |
| Draft creation fails | Missing or ambiguous advice | Add distinct wrong-move and verified-fix lines to the source, then retry. See section 20. | P4, P6 |
| Older site opens a chat | Turn into drill opens the retired workflow | Confirm the app ID, environment, deployment and upgrade before collecting proof. | P1 |
| Drills feel like a quiz | 16 Dec team review | P5 prioritises clues, sparkline, animation over any new feature | P5 |
| Graph returns nothing on test sites | Day-1 proof | Demo responders; team resolves SHOP incidents on team site | P3 |
| `app.rovo` lint errors | Installed CLI disagrees with Forge docs | Check the current CLI and MCP requirements before changing metadata. | P4 |
| External MCP blocked | No tools in the client | Confirm site, account and tool access. Record the entitlement and result. Demonstrate Jira separately and keep unverified MCP claims out of the submission. | P4 |
| Duplicate live comments | Two comments | Fixed: the trigger claims the issue in `live_comments` before posting, and the primary key lets only one event win. A refused comment releases the claim. If the function dies between claiming and posting, that issue gets no comment | P4 |
| Two drills saved at the same moment | One draft missing from the Library | Fixed: a new draft is inserted, never upserted. If its ID was just taken, the save picks the next one | P2, P4 |
| Install link broken | Clean-site test | Fix before 21 Dec; outranks all features | P1 |
| Judges see only demo data | Walkthrough omits a real issue | Create a synthetic Search Bug and show its generated draft and follow-up match. | P6 |
| Judge site has no Incident issue type | Clean-site test | Label-based detection (section 12); onboarding points to Settings | P3, P6 |
| Swag cap (4 of 6) | Names undecided before submission | Agree the four names and confirm the prize split in writing. | P1 |

---

## 29. Judge Q&A

- **Isn't this a quiz?** A quiz has answers; a drill has a clock, clues and consequences. Wrong moves spread the outage, exactly like the incident they came from.
- **Where do drills come from?** A resolved Jira issue and, on Judge, an optional Confluence postmortem. FireDrill uses the recorded wrong move and fix to build a draft. A person reviews and publishes it.
- **What if the incident is incomplete?** The builder asks for missing or conflicting instructions. The validator checks the scenario before a draft can be saved.
- **Why not AI scoring?** Scores must be fair and repeatable; every point is explained.
- **Isn't this incident.io game days?** Those run outside Jira. FireDrill builds drills from your Jira incident history and brings that memory into coding agents and new incidents.
- **Do you rank engineers?** No. Readiness is per service. Drills are blame-free.
- **How does a coding agent benefit?** Before restarting or changing anything, it checks whether the same symptom caused an incident before, and what the trap and fix were.
- **Where does data go?** FireDrill stores drills and attempts in Forge SQL. An authorised MCP client can receive the tool results it requests. The app runs without an outside server or LLM calls.
- **Can judges try their own incident?** Yes. Use the Search sample in section 21 or another synthetic issue with distinct guidance. Preview, publish, play and check a second issue in that project.
- **How does this fit the Codegeist theme?** It is the "right knowledge at the right moment": the Teamwork Graph and your incident history tell an engineer, or their coding agent, what went wrong last time and who fixed it.
- **Why skip a remote agent?** It would need an external host. The app builds and validates drills inside Forge.
- **Who is it for?** Teams with on-call rotations and engineers joining those rotations. The Marketplace edition is free and Jira-only.
- **What's next?** Multi-person real-time drills, drills from Jira Service Management alerts, real metric charts from monitoring tools.

---

## 30. Day-1 verification list

These are dated results from the builds tested. V3, V5, V6 and V8 describe the retired agent and skill.
A previously verified deployment does not establish that the latest commit is installed. Follow section 25
and [HANDOFF.md](../HANDOFF.md) for release checks.

| # | Check | Owner | Result |
|---|---|---|---|
| V1 | `forge lint` passes on the generated judge manifest | P1 | Verified (Forge CLI 16.1.0): `No issues found.` on both judge and marketplace manifests after adding `engine: mysql`, shortening two function keys to ≤23 chars (`find-responders-fn`, `service-readiness-fn`), and (before FD-059 removed the skill) documenting `find-service-responders` in `SKILL.md`. `forge deploy` succeeded (`v2.0.0`, Runs on Atlassian eligible) |
| V2 | Exact `sql:` manifest block from `forge module add`; `@forge/sql` query + migration API | P2 | Verified: `sql:` block requires `engine: mysql` (`- key: firedrill-db` + `engine: mysql`). `@forge/sql` API: `sql.prepare<T>(q).bindParams(...).execute()` (`{ rows }`), `migrationRunner.enqueue(name, ddl).run()` (idempotent) |
| V3 | `rovo:skill` accepts our block (key/source/dependencies only) | P4 | **Historical (removed 14 Dec, FD-059).** Verified (Forge CLI 16.1.0): `key`/`source.dir`/`dependencies.tools` passes `forge lint` cleanly; `SKILL.md` body must reference every tool declared in `dependencies.tools` to avoid lint warnings |
| V4 | `app.rovo` with `tag: fdrill` passes lint | P1 | Verified (Forge CLI 16.1.0): passes `forge lint` and `forge deploy` cleanly. [Forge MCP reference](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) checked 14 Dec. Keep `app.rovo` for deployments from 5 Jan 2027. |
| V5 | Action payload shape (inputs as top-level properties?) | P4 | **Historical (removed 14 Dec, FD-059).** Verified live on `one-atlas-snol.atlassian.net`: Rovo called `get-incident-details` and `save-drill-scenario` with top-level inputs (`issueKey`, `scenarioJson`) cleanly |
| V6 | Max length of a string action input (`scenarioJson`) | P4 | **Historical (removed 14 Dec, FD-059).** Verified live on `one-atlas-snol.atlassian.net`: full 3-step `DrillScenario` JSON (~3.5 KB) passed through `save-drill-scenario` (`DRILL-104`) on first try with zero truncation or retries |
| V7 | Working Teamwork Graph query as user (responders for an issue/project); exact scopes needed | P3 | **Verified live** (FD-004, 13 Dec 2026, Pravardhan). Root `jiraWorkItem(id)` was undefined on `/graphql/twg`; switched `src/services/graph.ts` to batch `objects(ids: [ID!]!) { id data { ... on JiraWorkItem { issueId assignee { ... on AtlassianUser { accountId name } } } } }` with scopes `read:graph:issue:jira` + `read:graph:user:atlassian`. Verified live on `one-atlas-lyot.atlassian.net` (`development v3.5.0`, `PLAT-33510` / `search-api`): 5/5 invocations logged `FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }`. Full details in [Graph notes](GRAPH_NOTES.md). |
| V8 | `rovo.open` parameters to open our agent with a prompt | P6 | **Historical (removed 14 Dec, FD-059).** Verified via `@forge/bridge` v5 types: `rovo.open({ type: 'forge', agentKey: 'firedrill-coach-agent', agentName: 'FireDrill Incident Coach', prompt })` + `rovo.isEnabled()` |
| V9 | External MCP enabled on team site; Claude Code lists 4 FireDrill tools | P4 | **Verified live** (FD-035, 12 Dec 2026; **FD-059 Rovo-free re-verified 15 Dec 2026, Pravardhan**). On 12 Dec, Claude Code 2.1.346 authenticated to Judge and passed 8/8 calls ([redacted report](evidence/fd-004-mcp.png) · [Rehearsal](MCP.md#rehearse-firedrill-in-claude-code-fd-035)). On 15 Dec on Rovo-free `pravardhan26.atlassian.net` (`development` `v3.8.0`, no Rovo/Rovo Dev in `Atlassian apps`, `Active Rovo users: 0`), Atlassian Admin enabled external MCP with no Rovo gate; OAuth 2.1 Streamable HTTP (`2025-03-26`) listed only the 4 read-only tools (`*_development`) and passed 8/8 live calls (`5/5` `match-past-incident` → `INC-204` at 86% with `DRILL-101` & `(runbook RB-checkout step 4)`, `get-verified-runbook` → `RB-checkout step 4`, responders & readiness → `2 of 5 drilled`). External MCP requires no Rovo entitlement. |
| V10 | Trigger event payload for `avi:jira:created:issue` | P4 | Verified live on `one-atlas-snol.atlassian.net`: creating Story `PLAT-33510` with label `incident` fired `firedrill-live-mode` (`event.issue.key`) and posted exactly 1 matching comment (`INC-204`, 89%, `DRILL-101`) |
| V11 | Installing as admin on a fresh site works with all scopes | P1 | **Re-verified live** (13 Dec 2026, Pravardhan): `forge install --demo-site -p Jira -e development` and `-p Confluence` installed Judge `v3.0.0` cleanly on fresh site `one-atlas-lyot.atlassian.net` with all 10 updated scopes (Jira + SQL + `report:personal-data` + 2 Graph scopes `read:graph:issue:jira`/`read:graph:user:atlassian` + 3 Confluence scopes); all 4 tabs loaded cleanly alongside existing installations. |
| V12 | Can a Forge `rovo:agent` be assigned Jira work items (agents in Jira, "Work items" surface)? On which plans? | P4 | **Verified from Atlassian docs (13 Dec 2026, Pravardhan):** Assigning Jira work items natively uses the Work Item surface / `rovo:agentConnector` (A2A 1.0 external remote agent protocol), which requires an externally hosted server. Native Forge `rovo:agent` runs inside Forge via Rovo Chat/Studio without external servers, so `FD-037` stretch stays **no** to preserve FireDrill's zero-egress Runs-on-Atlassian architecture. |
| V13 | Developer site and access setup | P1 | [Setup notes](SETUP_NOTES.md) verified on Judge installations by Pravardhan (13 Dec with Rovo on `one-atlas-lyot`, and 15 Dec without Rovo on `pravardhan26` `v3.8.0`). Includes provisioning, the ten scopes, Graph, incident labels and admin controls for external MCP (confirmed working without a Rovo entitlement). |
| V14 | Official Rules: grand-prize split per category, team size limit, student/age/country eligibility, editing after submitting | P1 | **Done 11 Dec 2026** (full read of <https://codegeist2026.devpost.com/rules>, recorded in section 2.1): grand prizes are **1 per Category per place** (1st, 2nd and 3rd each Qty 3); **no team size limit**, but a Team must name one **Representative**, who is paid and allocates the money; eligibility is **age of majority** + country exclusions (Brazil, Quebec, Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria, Sudan, Myanmar, OFAC) with **no student rule**; **edits are allowed until the deadline only** — nothing may change after 22 Dec 12:00 pm PT, which makes the 20 Dec early submission safe. Also: Stage One pass/fail gate, ties broken on Technological Implementation first, judging runs to **3 Feb 2027** so the install link must stay alive |
| V15 | Notes from the three session videos (section 2.7) | P4 | 14 Dec · [FD-038 session notes](#27-notes-from-the-session-videos) cover all three recordings using sampled frames, the published Q&A and the prior transcript notes. AI is optional. Keep the MCP setup step and omit the remote agent. |

---

## 31. Agent instructions

The repository’s [AGENTS.md](../AGENTS.md) defines approvals, ownership, the git relay and the handoff template.
[CLAUDE.md](../CLAUDE.md) loads it for Claude Code. Maintain those files directly to avoid outdated copies here.

---

## 32. Picking up the relay

Follow Pickup in [AGENTS.md](../AGENTS.md). Use the latest [handoff](../HANDOFF.md) and
[ticket board](STATUS.md) for the owner, installed versions and next task. Check the approved scope before editing.
For live work, distinguish a local test, an authenticated Forge check and evidence from an upgraded installation.
Record the target, app version, result and any missing evidence, excluding secrets and personal data.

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
