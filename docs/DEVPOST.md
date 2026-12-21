# Devpost submission (FD-008)

Copy each section into the matching field on the Devpost form. Early submission by 20 Dec, final by **22 Dec, 8:00 PM IST**.
Outage figures come from [IMPACT.md](IMPACT.md), everything else from the code or a recorded live check. Don't add a number
that isn't in one of those.

**Build alignment.** `main` includes the ElevenLabs × Blender UI redesign, `FD-062`, `FX-001`–`FX-024`, Round 1–8 adversarial pentest hardening (`90` attack tests, `0` open CodeQL alerts), and the full-stack performance overhaul (`arm64` / `1024 MB`, single-hop bootstrap, `5.2×` faster matcher, `−52%` gzipped UI bundle). Currently live on Atlassian Forge (20 Dec IST): Judge `production` `v3.6.0` and Marketplace `production` `v2.7.0` (`ECOHELP-200503` submitted on `v2.4.0` build `2004000`, `Runs on Atlassian` eligible). Re-deploy Judge & Marketplace from `main` before final submission lock and update the version numbers above.

## Before submitting

Anything still unchecked means deleting or changing the text it names.

- [x] **Install link** verified 18 Dec IST on `firedrill-au.atlassian.net` (Jira + Confluence, Distribution link installation `5157055e-a885-4ba5-aa2b-dfc41c84e23d`, auto-upgraded to Judge `production` `v3.6.0` on 20 Dec IST with `FX-001`–`FX-024`, ElevenLabs × Blender UI redesign, and `61fec51` security hardening): first-run SQL migrations (`v007a`–`v009b`), `fireflies.webm` intro (`HTTP 206`), **FireDrill** navigation title, Settings + Matcher Lab + Diagnostics (`v006` upgrade retention), Readiness + Risk Heatmaps (`85+ / 90 days`), real incident draft & publish (`KAN-3` → `DRILL-104`), and real-match Issue Panel (`KAN-4` → `KAN-3` `100/100` + `Start related drill` `DRILL-104`) verified live with 0 `forge logs -e production` errors; clean-site first-run Onboarding → `DRILL-101` walkthrough also passed via this exact signed link, and 20 Dec full judge walkthrough on `chowdharyapoorv26txg` (`KAN-15` → `DRILL-104` → `KAN-16`) passed with 0 console errors.
- [x] **Your own incident → drill, no AI (FD-059)**, verified live 14 Dec on `firedrill-au.atlassian.net` (Judge `development` `v3.6.0`, demo data cleared): Bug `KAN-3` (`Done`) → **Create draft** (no AI) → `DRILL-104` (green validator ticks, Preview, Publish) → Play clean path (score `100`) → same-project follow-up `KAN-4` received 1 automatic Live Mode comment (`KAN-3` 93%, `DRILL-104`) + FireDrill issue panel match; **Create draft** from `KAN-3`'s issue panel also verified. Re-verified on FD-062 `v3.11.0` dev (`PLAT-33512` → `DRILL-105` inline preview, `Open in Jira`, Publish, Retire) and `v3.2.0` prod (`KAN-3` → `DRILL-104` → `KAN-4`, 18 Dec IST). (Prior Rovo proof on 13 Dec: `PLAT-33510` → `DRILL-104` → `100` → `PLAT-33511`.)
- [x] **Teamwork Graph (V7)** returned a real person (13 Dec, `one-atlas-lyot.atlassian.net`, `v3.5.0`: `FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }` × 5; re-verified 18 Dec on `v3.11.0` `one-atlas-snol`: `{ issues: 1, responders: 1, errors: 0 }`).
- [x] **Confluence (FD-024)** returned a real runbook page (`Runbook payments-ledger`, `ENGS` page `3375391`) and linked postmortem body (`Postmortem PLAT-33512`, `ENGS` page `3506187`). Re-verified live 14 Dec on `one-atlas-lyot.atlassian.net` (Judge `development` `v3.7.0`, no AI): **Turn into drill** on `PLAT-33512` created draft `DRILL-110` for `promo-service` (5/5 green validator ticks; Blast Map `promo-service`, `promo-redis`, `promo-db`, `checkout-api`; zero `forge logs` errors) picking up Confluence-only symptoms (`HTTP 500 on POST /promo/validate`, `promo-redis eviction rate 98%`), trap (`Flushing promo-redis`), and verified fix (`Set PROMO_CACHE_STALE_WHILE_REVALIDATE=true and raise promo-redis maxmemory-policy to volatile-lru.`).
- [x] **Privacy report** verified live 14 Dec via `forge logs`: `production` logged `2026-12-14T09:02:43.455Z` (`044b83d3-65dd-4407-9f1b-55d542e3e522`) and `development` logged `2026-12-13T19:43:11.626Z` (`99fd6e2d-a671-4bda-b72a-61e5dadc855d`), both reporting `firedrill-privacy-report: 1 reported, 0 closed` with zero errors.
- [x] **Marketplace** review-ticket link is in ([`ECOHELP-200503`](https://ecosystem.atlassian.net/browse/ECOHELP-200503) · listing `https://marketplace.atlassian.com/apps/3864066550`, submitted 20 Dec IST for free Jira-only `v2.4.0` build `2004000`, `pending approval`, install links disabled).
- [x] Confirm the test count against CI on the submitted revision (512 core tests across 41 files + 90 adversarial pentest tests across 14 files = 602 Vitest tests on both editions, plus 104 Playwright smoke checks, 24 axe-core WCAG 2.1 AA scans, 16 Forge AST linters, and 0 open CodeQL alerts).
- [ ] Re-deploy `main` (`npm run deploy:judge` to production + `npm run deploy:marketplace`) so the live install link runs the Round 1–8 security hardening and `arm64`/`1024 MB` performance build.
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
| Install link | https://developer.atlassian.com/console/install/f3be7939-4a5e-4b32-a692-a221f60ea409?signature=AYABeOcO71L8XyoCwbvVZVSDEvwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnc6y96KCh%2FpKOiffbwBpPwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNzh%2Fo%2Foc4%2FFRm39OwIBEIA7a59f4n1UZfE9c5fzBGLp2B1V8YQkjXJxzx2Ix9BG%2BhJ4EA4LJUgMTDTC96iIin4hOqt3jqmxnZvahYYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTiqsO%2FtN83Fwlbm69DC3mAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDn635yXv4iDW8dWrAgEQgDuTkWhYH3n8BRa5UdnMS5nz7xfTo6ycVeFGM7qVdcr4yiA32vTtPOh2hOBrXMSKuarHrj2VEhVt7s0mGQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV7XuOBYDBxrP%2FgP4AmIIeAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy7A0Nt8US5vQ5%2FYGMCARCAO5iVApCR6WBCY3aZeietZ6Sb1nenOxJVHZD4FMMCv7K9iVx7ShhiafYGmnuRp%2FKz8YjiMFOUeBPsDIkHAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFHddfJQt0unrpGNmU3cGuz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJcYzU1asqU9qeGNs%2FpDWDSb9o1fBuZ5WbypasBtRx%2BxBn3BTju%2Bo2zqo5v5sDMXrRSiJyY2DNlgan2iZvUxY6zk%2Bs%3D&product=jira&product=confluence |
| Video | https://www.youtube.com/watch?v=T8srFiB_VK0 (public on YouTube, 3:24 — under 5 minutes) |
| Code | https://github.com/Auenchanters/FireDrill |
| Marketplace review ticket | https://ecosystem.atlassian.net/browse/ECOHELP-200503 (listing: https://marketplace.atlassian.com/apps/3864066550 · status: pending approval, submitted 20 Dec 2026) |
| Privacy policy | https://auenchanters.github.io/FireDrill/privacy.html |
| Images | `docs/listing/highlight-1-war-room.png` first, then `extra-1-debrief.png`, `highlight-3-readiness.png`, `extra-2-library.png`, and `docs/img/architecture.png` (exported from `docs/img/architecture.svg`) |
| Representative | Aayush Singh (team lead). Enters the submission for the team |
| Team | Aayush Singh, Apoorv, Prateek N (@N_Prateek), Pravardhan N (@pravardhan26), Satwik Kumar, Utkarsh Singh Yadav. TODO: remaining full names and Devpost accounts |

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
  on the interactive `@xyflow/react` service dependency map. The debrief shows your exact **Visual Path-Diff** against the
  fastest clean path, optional **Hard Mode** replay, Markdown export, and realistic/outdated feedback voting.
- **Build drills from your own incidents—or from scratch.** Pick a resolved Jira incident and choose **Create draft**
  (fixed deterministic rules read the issue and linked Confluence postmortem with zero AI), or open **Custom Scenario Studio**
  to paste outage notes, edit decisions with live topology validation, and import/export **Drills-as-Code** JSON.
- **Recall the fix & check pre-flight change risk (deployment awareness & issue triage that actually understands what matters).**
  When enabled, a matching real incident prompts a single comment (scoped by threshold and optional project-key allowlist)
  directing readers to the issue panel. Coding agents connect over OAuth 2.1 to **five read-only MCP tools** (including
  `check-change-risk`), all framed against prompt injection.
- **See which services are ready (connecting work across silos & turning organizational data into a decision).** FireDrill joins
  Jira incident history, Confluence postmortems/runbooks, and Teamwork Graph responders like **associative memory for your
  organization**—counting listed responders who scored 85+ in the last 90 days alongside **three blame-free Risk Heatmaps**
  (Coverage Decay, Incident Risk Quadrant, Dependency Fragility & Runbook Footguns), an in-app **Matcher Lab** (Score X-Ray +
  threshold sweep), and **Diagnostics & Agent Radar**. It never ranks individuals.

It is about **surfacing the right knowledge at the right moment**, so engineers and their coding agents can **ship with confidence**.

## How we built it

FireDrill is a single Forge app, built during Codegeist 2026. This is how it meets the technology requirement:

- **Jira:** a project page, an issue panel, an issue-created trigger and the Jira REST API
- **MCP:** a `rovo:mcp` server that exposes five read-only tools (including `check-change-risk`) to coding agents such as Claude Code
- **Teamwork Graph:** read as the signed-in user (`objects(ids)`), to find who resolved a service's past incidents
- **Confluence:** runbook pages, and the postmortem linked to an incident, in the edition judges install
- **Forge SQL:** drills, attempts and incident records

There are no external servers, no Forge LLM calls and no paid AI. Fixed rules write drafts, and the validator decides whether a
draft can be played. The drill engine, draft builder, scoring, validator, integer-indexed linear O(n) matcher (`1.4 ms` / 1,004 incidents), change-risk evaluator, analytics
heatmaps, shared shell deobfuscator (`detect.ts`), and secret sanitizer are pure TypeScript running on Forge `nodejs22.x` (`arm64`, `1024 MB`) with single-hop bootstrap resolvers and batched Forge SQL writes. The suite has **602 automated Vitest tests** (**512 core** across 41 files + **90 adversarial pentest** across 14 files), **104 Playwright smoke checks**,
and **24 axe-core WCAG 2.1 AA scans**, including end-to-end multi-user walkthroughs against a simulated Jira and SQLite database.

## Challenges we ran into

- **Drafts can be unplayable.** A drill with a trap you can't escape, or no reachable fix, is broken. Our validator checks
  reachability and each choice's target. We tested 1,500 generated inputs for valid results or an explicit refusal.
  When an incident omits the mistake or fix, FireDrill says which line to add
  instead of guessing.
- **Not every Jira site has an Incident issue type.** FireDrill also accepts any issue labelled `incident`, so it works on a
  new site without setup.
- **Permissions.** Drills can include sensitive incident text. We now check source access on reads and
  require Jira administrators for site changes, drafting and publication. Permanent comments omit source details.
- **Things happening at the same moment.** In our tests, three drafts saved at once left only one, and three copies of one
  Jira event posted three comments. Now the database's primary keys decide: every draft is kept and only one comment is posted.
- **Adversarial security & prompt injection.** Because traps and fixes originate from user-authored Jira/Confluence text, a
  malicious ticket could try to poison a coding agent over MCP or trigger ReDoS on a huge log. We ran **8 rounds of adversarial
  red-teaming** (90 automated attack tests), built a shared shell deobfuscator (`src/shared/detect.ts`) with linear ReDoS-free
  patterns, wrapped every MCP response in `<untrusted_firedrill_data>` boundaries, enforced fail-closed auth on all 25 UI
  resolvers, added per-account attempt rate limiting (`30/10 min`) and retention, and brought GitHub CodeQL down to **0 open alerts**.
- **Serverless cold starts and UI waterfalls.** Early profiling showed cold-start TiDB DDL stalls, sequential Forge FaaS
  bootstrap hops, discarded Confluence HTML bodies on ACL checks, and a heavy UI animation chunk. Upgrading to `arm64` / `1024 MB`,
  adding a single-read `__migrations` fast path, collapsing UI load into `view.getContext()` + single-hop bootstrap resolvers,
  dropping Confluence body expansion on ACL checks, optimizing the matcher to integer term IDs, and cutting the UI gzip payload
  by **52%** made every screen noticeably snappier without leaving Forge.

## Accomplishments that we're proud of

- The same drill scores 55 if you restart the database first and 100 if you investigate first, and the debrief explains why with a Visual Path-Diff.
- In a recorded live check with our demo incidents, Claude Code asked FireDrill about a Redis timeout five times. It got the
  right incident, the trap and the fix all five times.
- Every demo incident, and the sample incident in our testing instructions, becomes a drill that scores 100 played well and
  under 70 if you repeat the wrong move, with no AI involved.
- **Hardened & fast end-to-end:** **602 Vitest tests** (`512` core + `90` adversarial pentest on both editions), **104 Playwright smoke checks**,
  **24 WCAG 2.1 AA axe-core scans (0 violations)**, **0 open CodeQL alerts**, `1.4 ms` matching across 1,004 incidents (**5.2× faster**,
  `100%` top-1, `0/16` false matches), **6.2× faster** demo seeding, and a **52% lighter** gzipped UI bundle (`0 KB` motion JS).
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

## How it's different

Incident tools help you manage an outage while it happens. FireDrill helps you practise one before it happens, using your own
Jira history, and brings the lesson back into the new incident and the coding agent about to touch the service.

## Bonus prizes

- **Best app with Atlassian MCP:** five read-only tools let a coding agent match an error to a past incident, its trap and its
  fix, check pre-flight change risk, read the runbook, find responders and check readiness.
- **Best Teamwork Graph integration:** FireDrill reads the graph as the signed-in user to find who resolved each service's
  incidents. That answers "who knows this service?" and feeds Readiness.
- **Best Marketplace published app:** Submitted the free Jira-only Marketplace edition (`com.auenchanters.firedrill`, Forge production `v2.4.0` build `2004000`, Runs on Atlassian eligible) for Atlassian Marketplace approval on 20 Dec 2026 — review ticket [ECOHELP-200503](https://ecosystem.atlassian.net/browse/ECOHELP-200503), listing `https://marketplace.atlassian.com/apps/3864066550`. It is the same codebase with a separate app ID, so the judges' install link stays active.

---

## Testing instructions

Paste this into the form. It needs no other page.

**You need:** a Jira Cloud site where you have the Administer Jira permission. Use a test site, because
you can enable automatic comments on new incidents.

**1. Install and play (about 2 minutes).** Open the install link and add FireDrill to Jira. Open any project, then
**FireDrill**, and choose **Load samples and start**. Play *Checkout latency +400%*:
- Choose **Restart the primary database** and watch the outage spread under **Service dependencies**. Then inspect the Redis connection
  pool and set `RETRY_JITTER=true`. You should score **55**.
- Choose **Repeat drill**. Check the checkout-api dashboards, consult previous responders, then set the same flag. You
  should score **100**.

**2. Check sample isolation.** Create a Bug (or a Task, if the project has no Bug type) with the summary `RedisTimeoutError on checkout-api` and label
`incident`. Open its FireDrill panel. On a site with only samples there should be no match. A sample cannot trigger a Jira comment.

**3. Use your own incident.** Create another issue with the label `incident`. You can write your own outage, or use this one:
- Summary: `Search results empty after index rebuild`
- Description:

```text
What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes. The indexer logged EmptyIndexError. Error rate stayed 0% because empty results are valid responses.
Wrong move: On-call restarted search-api twice; the index was still empty and the restart dropped the query cache.
Verified fix: Point the search alias back to the previous index (products_v41), then re-run the rebuild with validation on.
Services: search-api depends on search-index and product-db.
```

Move the issue to **Done**. In **Drill library**, choose **Create drill from incident**, then **Create draft**.
Select **Preview**, return to **Drill library** and choose **Review for publication**. Check the source and
outcomes. Select **Publish drill** and **Start drill**. To see the optional comment, enable
**Settings → Post automatic Jira comments** at 60/100 and save.

To see FireDrill remember it, create one more issue in the **same project**, labelled `incident`, with the summary
`search-api: Search results empty after index rebuild (EmptyIndexError)`. If enabled, the comment should direct you to the issue panel.
Open the panel to see your first issue and your published drill.

**4. Optional: explore Heatmaps, Scenario Studio & Matcher Lab (1 minute).**
- Open **Readiness → Risk heatmaps** to view Coverage Decay, the Incident Risk Quadrant, and Shared-Dependency Fragility.
- Open **Drill library → Build custom drill** to paste outage notes or edit topology/decisions with live validation and JSON import/export.
- Open **Settings → Matcher lab** to dry-run any error log with Score X-Ray and threshold sweep without writing to Jira, and expand **Diagnostics & agent radar** for MCP hit rates and audit logs.

**5. Optional: connect a coding agent (MCP).** Turn on external MCP access for all five read-only tools (`match-past-incident`, `check-change-risk`, `get-verified-runbook`, `find-service-responders`, `get-service-readiness`) in Atlassian Administration, copy the address from FireDrill's **Settings** tab and add it to Claude Code or Cursor. Step-by-step guide:
https://github.com/Auenchanters/FireDrill/blob/main/docs/MCP.md
