# Ticket board

One row per ticket from BLUEPRINT section 23. Status: `todo` · `doing (<name>)` · `done (<commit>)` · `blocked (<why>)`.
Claim a ticket before you start it (AGENTS.md, Pickup step 6). Day-1 checks V1 to V15 live in BLUEPRINT section 30.

**Milestones:** 13 Dec contracts working · 16 Dec minimum winning version on team site · 18 Dec Marketplace submitted + feature freeze · 20 Dec clean-site test + early Devpost submission · 22 Dec 8 PM IST final submission.

## P1 Captain & integrator

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-001 | Repo scaffold; vitest runs a sample test | 10 Dec | done (initial setup) | `npm test` green: demo data + usage-guard tests |
| FD-002 | `editions.json`, `build-manifest.mjs`, package scripts | 10 Dec | done (initial setup) | Both editions build; marketplace has no judge-only/Confluence lines. YAML still needs `forge lint` (V1). Script now creates `src/services/` on a fresh clone |
| FD-003 | "Hello FireDrill" project page + issue panel on team site | 11 Dec | done (live dev site) | Registered both App IDs in `editions.json`; deployed v2.1.0 (`f3be7939-...`) & verified War Room + Issue Panel live on `one-atlas-snol.atlassian.net` (Runs on Atlassian eligible) |
| FD-004 | Day-1 proof: Graph query as user; Claude Code lists MCP tools | 11 Dec | done (5a89163) | Satwik (12 Dec): [Claude Code listed four tools](evidence/fd-004-mcp.png) (V9). Pravardhan (13 Dec): fixed `/graphql/twg` root query (`jiraWorkItem` undefined → batch `objects(ids)`) and verified V7 live on `one-atlas-lyot.atlassian.net` (`development v3.5.0`, `PLAT-33510`): 5/5 invocations logged `FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }` ([Graph notes](GRAPH_NOTES.md)). |
| FD-005 | Nightly integration: deploy:judge + smoke test (section 25) | daily | doing (Pratun, Satwik, Pravardhan) | Judge `development` `v3.5.0` and `production` `v3.0.0` deployed (`5a89163`, Runs on Atlassian eligible) & Section 25 smoke tests passed live on `one-atlas-lyot.atlassian.net` (13 Dec: `Load Demo Drills` × 2, `DRILL-101` `?` costs + `55` trap → `100` clean, Readiness 4/4, Rovo `INC-204` match, Rovo `Turn INC-251 into a FireDrill drill` → `DRILL-106`, Demo Live Mode `PLAT-33513`). Daily smoke checks continue. |
| FD-006 | Marketplace edition: production deploy + listing + submission | 18 Dec | doing (Pravardhan) | Free Jira-only Marketplace edition (`8fba85a1-...`, 7 scopes) passed 188/188 tests + `forge lint` (0 issues) and deployed to Forge **`production` `v2.0.0`** (13 Dec, Runs on Atlassian eligible; no install link created). Left: complete Partner Portal listing from `docs/LISTING.md` + `docs/listing/` (all images ready; extra 3 dropped 13 Dec), submit, and save the review ticket link. |
| FD-007 | Judge install link + clean-site test | 19 Dec | doing (Pratun, Pravardhan) | Judge **`production` `v3.0.0`** deployed (`5a89163`, Runs on Atlassian eligible) & Sharing with anyone verified active in Developer Console (`f3be7939-...`, live privacy URL, Jira + optional Confluence). Still need clean-site install-link walkthrough on a fresh site by 19 Dec. |
| FD-008 | Devpost form complete | 22 Dec | todo (text ready) | Text, testing steps, and `docs/img/architecture.png` (`1920×1160`) ready in [DEVPOST.md](DEVPOST.md); `[V7]` and `[FD-024]` verified & cleared (13 Dec). Aayush is the Representative and submits it. Still to add: video link, Marketplace review ticket, full team names/Devpost handles, and `[PRIVACY]` log check. |
| FD-009 | Early eligible Devpost submission | 20 Dec | todo | Swag is first come, first served. V14 confirms edits are allowed until the 22 Dec deadline, so submitting early is safe |
| FD-00A | Read Official Rules; record findings in section 2.1 | 11 Dec | done (c3190e4) | V14 recorded in BLUEPRINT 2.1, 2.3 and 30. Key points: grand prizes 1 per category per place; no team size limit but one Representative is paid and allocates; no student rule; edits only until the deadline; Stage One pass/fail gate; ties broken on Technological Implementation; judging runs to 3 Feb 2027 so the install link must stay alive |

## P2 Drill engine & content

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-010 | `src/shared/types.ts` exactly as section 6 | 10 Dec | done (initial setup) | Copied verbatim. FROZEN |
| FD-011 | `DRILL-101.json` + test that loads it | 11 Dec | done (initial setup) | `test/demo/demo-data.test.ts` |
| FD-012 | `startState`, `applyChoice` + tests | 13 Dec | done (56afc6f) | Section 7 |
| FD-013 | `scoreAttempt`, `band` + 4 must-pass tests | 13 Dec | done (9ef747a) | Section 8 |
| FD-014 | `validateScenario`: pass + fail test per rule | 13 Dec | done (75804b7) | Section 9; DRILL-101/102/103 must pass |
| FD-015 | Forge SQL module, migrations, `db.ts` helpers | 15 Dec | done (76c3461) | Verified live on `one-atlas-snol.atlassian.net` (`sql: engine: mysql`, all 5 tables migrated). `eb00c56` (Aayush) per-installation migrations deployed (`v3.0.0`+) and verified live on fresh site `one-atlas-lyot.atlassian.net` alongside `firedrill-au` and `one-atlas-snol` (13 Dec, Pravardhan). |
| FD-016 | `DRILL-102.json`, `DRILL-103.json`, demo attempts | 14 Dec | done (a889dfe) | `incidents.json` + `responders.json` + `attempts.json` + DRILL-102/103 validated |
| FD-017 | Seeder `loadDemo()` / `clearDemo()`, idempotent | 15 Dec | done (76c3461) | Verified live on `one-atlas-snol.atlassian.net` via "Try the demo drills" |

## P3 Incident memory & Graph

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-020 | `normalise` + `matchIncidents` + must-pass tests | 13 Dec | done (2ea5dbd) | Section 10 |
| FD-021 | `readiness()` + tests | 14 Dec | done (5ad831c) | Section 11. Never sort by score |
| FD-022 | `jira.ts`: issue, JQL, comment, ADF→text, `isIncident` | 15 Dec | done (62ab4e5) | Verified live on `one-atlas-snol.atlassian.net` (`issuetype` detection, `isIncident` label fallback on `PLAT-33510`, ADF comment posted) |
| FD-023 | `graph.ts`: responders for a service (as user) | 15 Dec | done (5a89163) | Local follow-up `b5a2204` uses Jira when Graph rows have missing or conflicting identifiers or competing assignees. 23 responder tests passed. Live check pending for this revision. Switched `src/services/graph.ts` to batch `objects(ids: [ID!]!) { id data { ... on JiraWorkItem { issueId assignee { ... on AtlassianUser { accountId name } } } } }` and verified V7 live on `one-atlas-lyot.atlassian.net` (`v3.5.0`, 13 Dec: `issues: 1, responders: 1, errors: 0` × 5; [GRAPH_NOTES.md](GRAPH_NOTES.md)). |
| FD-024 | `confluence.ts` (judge edition) | 16 Dec | done (05e9236) | Verified live end-to-end on `one-atlas-lyot.atlassian.net` (`development v3.5.0`, 13 Dec, Pravardhan): `get-verified-runbook` returned `LEDGER_SYNC_PAUSE=true` and `ledger_offsets` from Confluence-only `Runbook payments-ledger` (`ENGS` page `3375391`), and Rovo drafted `DRILL-105` from terse Bug `PLAT-33512` incorporating Confluence-only services (`promo-service`, `promo-redis`, `promo-db`, `checkout-api`), metrics, trap, and fix (`PROMO_CACHE_STALE_WHILE_REVALIDATE=true`, `volatile-lru`) from linked `Postmortem PLAT-33512` (`ENGS` page `3506187`). |
| FD-025 | `listIncidents()` real-mode mapping + demo merge | 16 Dec | blocked (live two-user check) | Satwik · `970705b` limits incident reads to visible Jira issues and enabled demo data; `31b2f0c` resolves guidance from published drills and ignores draft links; `2cc5da6` (Aayush) infers service from the published drill when Jira has no component. **Draft visibility check + service inference verified live** on `one-atlas-lyot.atlassian.net` (`v3.5.0`, 13 Dec, Pravardhan: `PLAT-33514` → draft `DRILL-107` hidden across all 5 surfaces on `PLAT-33515`; after publishing `DRILL-107`, `INVENTORY_LOCK_ORDER=sku_asc`, `DRILL-107`, & `inventory-sync` appeared on `PLAT-33516` + runbook; replacement draft `DRILL-108` did not leak on `PLAT-33517`). 14 Dec · `018a00b` passed locally with separate project access for two users on one installation. Satwik to [repeat on FD-059 in Judge](qa/INCIDENT_ACCESS.md) after the upgrade. |

## P4 MCP & live mode (Rovo removed 14 Dec, FD-059)

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-030 | `format.ts` text templates + tests | 13 Dec | done (a98bbea) | Section 13 |
| FD-031 | Actions `match-past-incident`, `get-verified-runbook` | 14 Dec | done (062f26f) | Deployed (`v3.5.0` dev / `v3.0.0` prod) and verified live via Rovo on `one-atlas-lyot.atlassian.net` (13 Dec); including `get-verified-runbook` returning Confluence-only `Runbook payments-ledger`. Raw MCP JSON on prod v3 (`chowdharyapoorv26txg`, 13 Dec): `match-past-incident` `RedisTimeoutError checkout-api` returned INC-204 (86) and INC-251 (47), INC-231 dropped; a weaker symptom shows "Possible match: INC-231 (36%)". |
| FD-032 | Actions `find-service-responders`, `get-service-readiness` | 15 Dec | done (01bdf5b) | Deployed (`v3.5.0` dev / `v3.0.0` prod) and verified live on `one-atlas-lyot.atlassian.net` (13 Dec) with Teamwork Graph V7 live (`issues: 1, responders: 1, errors: 0`) and Readiness displaying all 4 services. |
| FD-033 | Actions `get-incident-details`, `save-drill-scenario` (FD-059: now `src/services/drafting.ts`, no longer actions) | 15 Dec | blocked (live two-user and simultaneous-save checks) | Earlier action build (`v3.5.0` dev / `v3.0.0` prod); single-user end-to-end (`PLAT-33510` → `DRILL-104`) and **Draft visibility check** (`PLAT-33514` → `DRILL-107` published / `DRILL-108` replacement draft) verified live on `one-atlas-lyot.atlassian.net` (13 Dec, Pravardhan). 14 Dec · Satwik · `018a00b` / `6a44cc1` verified locally through `draftDrillFromIncident` that hidden sources and lost access prevent saves, and that both drafts survive a duplicate ID. The [live checks](qa/INCIDENT_ACCESS.md) for visibility (`c0b462b`/`e8d51d9`/`9600685`/`1767d6d`) and simultaneous saves (`4d9ef0a`) await the FD-059 upgrade and two Jira users. |
| FD-034 | SKILL.md (schema + DRILL-101 example); agent prompt tuning | 16 Dec | superseded by FD-059 (skill removed 14 Dec) | Built in `84cd28d`, prompt tuned in `05e9236`; verified on the `5a89163` build. Verified live no-demo bring-your-own-incident walkthrough on fresh site `one-atlas-lyot.atlassian.net` (13 Dec, demo cleared): Bug `PLAT-33510` (`incident`, `Done`) → Rovo drafted `DRILL-104` (5/5 ticks) → Published → Played (`?` costs, `100 · On-call ready`) → follow-up `PLAT-33511` got 1 Live Mode comment (`PLAT-33510` 80%, `DRILL-104`) + Issue Panel match. |
| FD-035 | External MCP on; Claude Code demo rehearsed 5× | 16 Dec | done (63a0414) | Satwik · 12 Dec, Judge. [V9 verified](evidence/fd-004-mcp.png) with four tools and eight successful live calls. INC-204 at 86% on 5/5 matches. RB-checkout step 4 and 2/5 drilled. [Rehearsal](MCP.md#rehearse-firedrill-in-claude-code-fd-035). |
| FD-036 | Live-mode trigger | 17 Dec | done (f3cbb6d) | Verified live on `PLAT-33510` (Story + `incident` label → 1 automatic `INC-204` 89% comment, V10), plus `4d9ef0a` (Aayush duplicate-comment guard) deployed in `v3.5.0` dev / `v3.0.0` prod and verified live across `PLAT-33511`, `PLAT-33513`, `PLAT-33515`, `PLAT-33516`, `PLAT-33517` (1 comment each, 13 Dec, Pravardhan). |
| FD-037 | (stretch) Assignable agent | – | blocked (V12 = no) | V12 verified 13 Dec: native assignable work items require `rovo:agentConnector` (A2A 1.0 remote server), incompatible with FireDrill's zero-egress Runs-on-Atlassian design; skipped intentionally. |
| FD-038 | Watch session recordings; fill section 2.7 | 11 Dec | todo | V15 |

## P5 War Room

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-040 | War Room drill player from DRILL-101 | 14 Dec | done (45945cb) | `WarRoom.tsx` wired to `startAttempt`/`choose` + local preview. `d10323e` (`?` hidden costs) and `45945cb` (debrief fallback on final move failure) deployed (`v3.5.0` dev / `v3.0.0` prod) and `?` costs verified live on `one-atlas-lyot.atlassian.net` (13 Dec). |
| FD-041 | Blast map: layered layout, colours, 1 s animation, legend | 15 Dec | done (ecd7769) | `static/main-ui/src/warroom/BlastMap.tsx` layered from `dependsOn` with 1 s transitions |
| FD-042 | Debrief panel from `finishAttempt` | 16 Dec | done (ecd7769) | `static/main-ui/src/warroom/DebriefPanel.tsx` score, band, deductions, skipped, who to ask, replay |
| FD-043 | Drill picker + Preview entry from the Library | 16 Dec | done (ecd7769) | Picker cards + draft preview banner in `WarRoom.tsx` |
| FD-044 | Realism polish | 19 Dec | done (0400c30) | Log styling (timestamp column, per-outcome glyph, trap/fix tint, newest fades in, auto-scroll, duplicate clock removed), metric chips + sparkline from `warroom/metrics.ts` (15 tests), trap jolt + pill pulse + alert flare, all off under `prefers-reduced-motion`. Played DRILL-101 end to end at 1280px in local preview. **Also fixed:** `lib/api.ts` imported `@forge/bridge` at the top level, which blanked the page outside Jira — local preview (`npm --prefix static/main-ui run dev`) works now |

## P6 Screens, demo & video

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-050 | `static/main-ui` (React + Vite + Atlaskit), `App.tsx` routing, tabs, `api.ts` | 13 Dec | done (ecd7769) | `npm run ui:build` passes; V8 verified in `@forge/bridge` v5 |
| FD-051 | Drill Library | 16 Dec | done (ecd7769) | Verified live on `one-atlas-snol.atlassian.net` (`DRILL-101..103` Published + Rovo draft `DRILL-104` with validation ticks, Preview, Publish) |
| FD-052 | Readiness tab | 17 Dec | done (ecd7769) | Verified live on `one-atlas-snol.atlassian.net` (`checkout-api` 2/5, `auth-service` 0/3, `webhook-worker` 2/2, blame-free) |
| FD-053 | Issue panel | 17 Dec | done (062f26f) | Verified live on `PLAT-33510` (`INC-204` 89%) and `one-atlas-lyot.atlassian.net` `PLAT-33511` (`PLAT-33510` 80%, `Who knows search-api 1/1`, `v3.5.0` dev / `v3.0.0` prod, 13 Dec). |
| FD-054 | Empty/loading/error states; light/dark | 18 Dec | done (11c2e0a) | Fixed live BlastMap 9px horizontal node overlap (`blastLayout.ts` + 4 tests covering DRILL-101..103 & 1–5 node layers), dark-cockpit War Room skeletons, dark-mode `<select>`/`<input>` & fallback tokens, `SettingsTab` error/Retry state (no infinite skeleton), `WarRoom` Retry Debrief + stale-start guard, `demoBusy` propagation, `white-space: nowrap` buttons (Readiness verified at 1280px & 860px), and emerald recovered BlastMap note. Deployed to Judge dev `v2.3.0` + production `v2.1.0` (`forge lint` 0 issues, Runs on Atlassian eligible) and verified live on `chowdharyapoorv26txg.atlassian.net` (`KAN`) |
| FD-055 | Listing assets: icon, screenshots, descriptions, privacy page | 17 Dec | done (1ab087e) | Copy + privacy page (`2fe61f7`); logo 144×144, banner 1120×548, highlights 1 & 3 (1840×900 + 580×330 crops) and extras 1, 2, 5 done in `docs/listing/` (`a7abefd`, rebuilt by `node docs/listing/capture.mjs`). Extra 4 (MCP, `mcp.html`) and highlight 2 (live `KAN-14`, `capture-live.mjs`) done 13 Dec. Extra 3 (Rovo) dropped 13 Dec; every listing image is done. `a903f74` (Aayush): privacy page and listing data answers rechecked against the code. `7aa2bab` (Aayush) adds weekly personal-data reporting; deployed in v3 |
| FD-056 | Video: first cut 20 Dec, final 21 Dec | 21 Dec | todo (script ready) | Section 27. Script and recording checklist in [VIDEO.md](VIDEO.md) (`d3348cd`). Recording still to do |
| FD-057 | Onboarding + Settings tab + "New drill from an incident" | 17 Dec | done (ecd7769) | Verified live on `one-atlas-snol.atlassian.net` (Onboarding → Try Demo → DRILL-101; Settings `not on this site` badge + MCP URL) |
| FD-058 | Impact research: 2–3 linked sources | 17 Dec | done (2fe61f7) | `docs/IMPACT.md`: Uptime Institute 2026 (57% >$100k), Google SRE ch. 28 (Wheel of Misfortune), DORA docs quality (SRE lift 79% → 343%). Video hook line ready |
| FD-059 | Remove Rovo (paid): drop the agent, skill and 2 agent-only actions; drafts built from the incident's own text, no AI | 14 Dec | done in code, live check pending (456dbb1) | Builder by Apoorv (`b6710cc`, `1cbfb84`, `59d3b04`, `1c23a10`). Team decision 14 Dec: Rovo is paid. Manifest loses `rovo:agent`, `rovo:skill`, `get-incident-details`, `save-drill-scenario`; MCP (4 read-only tools) stays. New resolver `draftDrillFromIncident`, `src/shared/draft.ts` (fixed rules), `src/services/drafting.ts`. Apoorv verified 205 tests and full Forge lint on both editions (`403ab92`). Local `456dbb1` reads current source fields on replacement and keeps adjacent labels separate. 224 tests including 1,500 fuzz cases, local UI smoke 14/14. **Left:** authenticated Forge lint on local revision, deploy and live walkthrough in HANDOFF step 2. |
