# Devpost submission (FD-008)

Copy each section into the matching field on the Devpost form. Early submission by 20 Dec, final by **22 Dec, 8:00 PM IST**.
Outage figures come from [IMPACT.md](IMPACT.md), everything else from the code or a recorded live check. Don't add a number
that isn't in one of those.

## Before submitting

Anything still unchecked means deleting or changing the text it names.

- [ ] **Install link** works on a clean site, with the build the video shows.
- [x] **Your own incident → drill, no AI (FD-059)**, verified live 14 Dec on `firedrill-au.atlassian.net` (Judge `development` `v3.6.0`, demo data cleared): Bug `KAN-3` (`Done`) → **Turn into drill** (no AI) → `DRILL-104` (green validator ticks, Preview, Publish) → Play clean path (score `100`) → same-project follow-up `KAN-4` received 1 automatic Live Mode comment (`KAN-3` 93%, `DRILL-104`) + FireDrill issue panel match; **Turn into drill** from `KAN-3`'s issue panel also verified. (Prior Rovo proof on 13 Dec: `PLAT-33510` → `DRILL-104` → `100` → `PLAT-33511`.)
- [x] **Teamwork Graph (V7)** returned a real person (13 Dec, `one-atlas-lyot.atlassian.net`, `v3.5.0`: `FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }` × 5).
- [x] **Confluence (FD-024)** returned a real runbook page (`Runbook payments-ledger`, `ENGS` page `3375391`) and linked postmortem body (`Postmortem PLAT-33512`, `ENGS` page `3506187`). Re-verified live 14 Dec on `one-atlas-lyot.atlassian.net` (Judge `development` `v3.7.0`, no AI): **Turn into drill** on `PLAT-33512` created draft `DRILL-110` for `promo-service` (5/5 green validator ticks; Blast Map `promo-service`, `promo-redis`, `promo-db`, `checkout-api`; zero `forge logs` errors) picking up Confluence-only symptoms (`HTTP 500 on POST /promo/validate`, `promo-redis eviction rate 98%`), trap (`Flushing promo-redis`), and verified fix (`Set PROMO_CACHE_STALE_WHILE_REVALIDATE=true and raise promo-redis maxmemory-policy to volatile-lru.`).
- [x] **Privacy report** verified live 14 Dec via `forge logs`: `production` logged `2026-12-14T09:02:43.455Z` (`044b83d3-65dd-4407-9f1b-55d542e3e522`) and `development` logged `2026-12-13T19:43:11.626Z` (`99fd6e2d-a671-4bda-b72a-61e5dadc855d`), both reporting `firedrill-privacy-report: 1 reported, 0 closed` with zero errors.
- [ ] **Marketplace** review-ticket link is in. If not, don't enter that bonus.
- [ ] Confirm the test count against CI on the submitted revision (284 locally on 15 Dec, with Admins only).
- [ ] The team has read "Inspiration", "Challenges" and "What we learned" and changed anything that isn't how it happened.
- [ ] Fill every remaining `TODO`.

## Form fields

| Field | Value |
|---|---|
| Project name | FireDrill |
| Elevator pitch | Practise real outages inside Jira before 2 AM, and get the verified fix the moment one happens again. |
| Category | Apps for Software Teams |
| Bonus prizes | Best app with Atlassian MCP · Best Teamwork Graph integration · Best Marketplace published app |
| Built with | atlassian-forge, jira, mcp, teamwork-graph, confluence, forge-sql, typescript, react, vite, vitest |
| Install link | TODO: paste live Judge `v3.0.0` link from Developer Console → Distribution (`f3be7939-4a5e-4b32-a692-a221f60ea409`, verified active 13 Dec) |
| Video | TODO (P6), public on YouTube, under 5 minutes |
| Code | https://github.com/Auenchanters/FireDrill |
| Marketplace review ticket | TODO (Pravardhan, FD-006) |
| Privacy policy | https://auenchanters.github.io/FireDrill/privacy.html |
| Images | `docs/listing/highlight-1-war-room.png` first, then `extra-1-debrief.png`, `highlight-3-readiness.png`, `extra-2-library.png`, and `docs/img/architecture.png` (exported from `docs/img/architecture.svg`) |
| Representative | Aayush Singh (team lead). Enters the submission for the team |
| Team | Aayush Singh, Apoorv, Pratun, Pravardhan, Satwik Kumar, Utkarsh Singh Yadav. TODO: full names and Devpost accounts |

---

## Inspiration

It's 2 AM and checkout is down. The fix is in a postmortem nobody remembers, so the on-call engineer restarts the database
and makes it worse.

In Uptime Institute's [Annual outage analysis 2026](https://intelligence.uptimeinstitute.com/resource/annual-outage-analysis-2026),
57% of operators said their most recent major outage cost more than $100,000, and failing to follow established procedures
was the leading driver of human-error outages. Google's SRE teams prepare for this with a role-playing exercise called
["Wheel of Misfortune"](https://sre.google/sre-book/accelerating-sre-on-call/). We wanted that kind of practice inside Jira,
built from a team's own incidents.

## What it does

FireDrill is a flight simulator for on-call engineers, and for the leads who get them ready.

- **Play an outage.** An alert fires and the clock runs. Checks reveal clues. Wrong moves spread the outage to other services
  on a live Blast Map. The root fix ends the drill, and a debrief explains every point lost.
- **Build drills from your own incidents.** Pick a resolved Jira incident and choose **Turn into drill**. FireDrill reads
  what went wrong and what fixed it, from the incident and its linked Confluence postmortem, and builds a three-step drill
  with fixed rules. No AI service is involved. Our validator checks the draft, and a person reviews and publishes it.
- **Get the fix back when it matters.** When a similar incident is filed, FireDrill posts one comment with the past incident,
  the move to avoid and the fix that worked. Coding agents can ask the same question over MCP before they restart anything.
- **See which services are ready.** Readiness shows how many of a service's responders have passed its drill. It never ranks
  individual people.

It surfaces the right knowledge at the right moment, so engineers and their coding agents can ship with confidence.

## How we built it

FireDrill is a single Forge app, built during Codegeist 2026. This is how it meets the technology requirement:

- **Jira:** a project page, an issue panel, an issue-created trigger and the Jira REST API
- **MCP:** a `rovo:mcp` server that exposes four read-only tools to coding agents such as Claude Code
- **Teamwork Graph:** read as the signed-in user (`objects(ids)`), to find who resolved a service's past incidents
- **Confluence:** runbook pages, and the postmortem linked to an incident, in the edition judges install
- **Forge SQL:** drills, attempts and incident records

There are no external servers, no Forge LLM calls and no paid AI. Fixed rules write drafts, and the validator decides whether a
draft can be played. The drill engine, draft builder, scoring, validator and matcher are plain TypeScript. The suite has 284 automated tests,
including one that plays the whole judge walkthrough against a simulated Jira and an in-memory SQL database.

## Challenges we ran into

- **Drafts can be unplayable.** A drill with a trap you can't escape, or no reachable fix, is broken. Our validator applies
  14 rules to every draft, and a fuzz test feeds the draft builder thousands of random incidents to prove it never produces
  one the validator rejects. When an incident doesn't say what went wrong or what fixed it, FireDrill says which line to add
  instead of guessing.
- **Not every Jira site has an Incident issue type.** FireDrill also accepts any issue labelled `incident`, so it works on a
  new site without setup.
- **Permissions.** Interactive incident searches use the current user's Jira access. Everyone with FireDrill access
  on the site can see drafts and published drills. Live Mode runs as the app and can mention a restricted issue
  from the same project in a comment.
- **Things happening at the same moment.** In our tests, three drafts saved at once left only one, and three copies of one
  Jira event posted three comments. Now the database's primary keys decide: every draft is kept and only one comment is posted.

## Accomplishments that we're proud of

- The same drill scores 55 if you restart the database first and 100 if you investigate first, and the debrief explains why.
- In a recorded live check with our demo incidents, Claude Code asked FireDrill about a Redis timeout five times. It got the
  right incident, the trap and the fix all five times.
- Every demo incident, and the sample incident in our testing instructions, becomes a drill that scores 100 played well and
  under 70 if you repeat the wrong move, with no AI involved.
- FireDrill tells Atlassian which account IDs it stores and deletes the attempts of closed accounts.
- We cleared the demo data on a fresh site, wrote a new incident in Jira, played the drill built from it (score `100`), and saw Live Mode automatically warn on the follow-up incident.

## What we learned

- **You don't need an AI to make a good drill.** Our first version asked an AI agent to write drills. The incident already
  says what went wrong and what fixed it, so fixed rules build the same drill for free, every time, and a person still
  publishes it.
- **Wrong moves teach the most.** A checklist says what to do. Watching two healthy services fail because you restarted the
  database shows you why.
- **One running copy of a Forge app can serve several sites.** Anything kept in memory has to be separated by installation.
  We found and fixed two places where ours wasn't.

## What's next for FireDrill

- Drills that several people play together in real time
- Drills built from Jira Service Management alerts
- Admin-only controls for publishing and settings

## How it's different

Incident tools help you manage an outage while it happens. FireDrill helps you practise one before it happens, using your own
Jira history, and brings the lesson back into the new incident and the coding agent about to touch the service.

## Bonus prizes

- **Best app with Atlassian MCP:** four read-only tools let a coding agent match an error to a past incident, its trap and its
  fix, read the runbook, find responders and check readiness.
- **Best Teamwork Graph integration:** FireDrill reads the graph as the signed-in user to find who resolved each service's
  incidents. That answers "who knows this service?" and feeds Readiness.
- **Best Marketplace published app:** a free, Jira-only edition, submitted for listing: TODO review-ticket link. It's the same
  codebase with a separate app ID, so the judges' install link stays active.

---

## Testing instructions

Paste this into the form. It needs no other page.

**You need:** a Jira Cloud site where you are a site admin. Use a test site, because
FireDrill adds a comment to new incidents.

**1. Install and play (about 2 minutes).** Open the install link and add FireDrill to Jira. Open any project, then
**FireDrill War Room**, and choose **Try the demo drills**. Play *Checkout latency +400%*:
- Choose **Restart the primary database** and watch the outage spread on the Blast Map. Then inspect the Redis connection
  pool and set `RETRY_JITTER=true`. You should score **55**.
- Choose **Replay drill**. Check the checkout-api dashboards, ask who knows this service, then set the same flag. You
  should score **100**.

**2. Get a warning on a new incident.** Create a Bug with the summary `RedisTimeoutError on checkout-api`. Add the label
`incident` **before** you click Create. After a moment, one FireDrill comment names the matching past incident, what not to
do, the fix and the drill to practise.

**3. Use your own incident.** Create another Bug with the label `incident`. You can write your own outage, or use this one:
- Summary: `Search results empty after index rebuild`
- Description:

```text
What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes. The indexer logged EmptyIndexError. Error rate stayed 0% because empty results are valid responses.
Wrong move: On-call restarted search-api twice; the index was still empty and the restart dropped the query cache.
Verified fix: Point the search alias back to the previous index (products_v41), then re-run the rebuild with validation on.
Services: search-api depends on search-index and product-db.
```

Move the Bug to **Done**. In **Drill Library**, choose **New drill from an incident**, then **Turn into drill**. FireDrill
builds the draft from the *Wrong move* and *Verified fix* lines at once. Choose **Preview** (it opens the War Room). Go back to the **Drill Library** tab, **Publish** the draft, then **Play** it.

To see FireDrill remember it, create one more Bug in the **same project**, labelled `incident`, with the summary
`search-api: Search results empty after index rebuild (EmptyIndexError)`. The comment should name your first Bug and your
new drill.

**4. Optional: connect a coding agent.** Turn on external MCP access for FireDrill in Atlassian Administration, copy the
address from FireDrill's **Settings** tab and add it to Claude Code. Step-by-step guide:
https://github.com/Auenchanters/FireDrill/blob/main/docs/MCP.md
