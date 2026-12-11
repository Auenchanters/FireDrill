# Ticket board

One row per ticket from BLUEPRINT section 23. Status: `todo` · `doing (<name>)` · `done (<commit>)` · `blocked (<why>)`.
Claim a ticket before you start it (AGENTS.md, Pickup step 6). Day-1 checks V1 to V15 live in BLUEPRINT section 30.

**Milestones:** 13 Dec contracts working · 16 Dec minimum winning version on team site · 18 Dec Marketplace submitted + feature freeze · 20 Dec clean-site test + early Devpost submission · 22 Dec 8 PM IST final submission.

## P1 Captain & integrator

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-001 | Repo scaffold; vitest runs a sample test | 10 Dec | done (initial setup) | `npm test` green: demo data + usage-guard tests |
| FD-002 | `editions.json`, `build-manifest.mjs`, package scripts | 10 Dec | done (initial setup) | Both editions build; marketplace has no judge-only/Confluence lines. YAML still needs `forge lint` (V1). Script now creates `src/services/` on a fresh clone |
| FD-003 | "Hello FireDrill" project page + issue panel on team site | 11 Dec | todo | Needs app IDs (`forge register` ×2) and team site first |
| FD-004 | Day-1 proof: Graph query as user; Claude Code lists MCP tools | 11 Dec | todo | With P3/P4. Output: `docs/GRAPH_NOTES.md` |
| FD-005 | Nightly integration: deploy:judge + smoke test (section 25) | daily | todo | |
| FD-006 | Marketplace edition: production deploy + listing + submission | 18 Dec | todo | With P6. Save the review ticket link |
| FD-007 | Judge install link + clean-site test | 19 Dec | todo | |
| FD-008 | Devpost form complete | 22 Dec | todo | With P6 |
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
| FD-015 | Forge SQL module, migrations, `db.ts` helpers | 15 Dec | doing (Pratun) | `src/services/db.ts` implemented (`@forge/sql` API verified); needs `forge lint` + live deploy check |
| FD-016 | `DRILL-102.json`, `DRILL-103.json`, demo attempts | 14 Dec | done (a889dfe) | `incidents.json` + `responders.json` + `attempts.json` + DRILL-102/103 validated |
| FD-017 | Seeder `loadDemo()` / `clearDemo()`, idempotent | 15 Dec | doing (Pratun) | `src/services/demo.ts` implemented; needs live Forge SQL verify |

## P3 Incident memory & Graph

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-020 | `normalise` + `matchIncidents` + must-pass tests | 13 Dec | done (2ea5dbd) | Section 10 |
| FD-021 | `readiness()` + tests | 14 Dec | done (5ad831c) | Section 11. Never sort by score |
| FD-022 | `jira.ts`: issue, JQL, comment, ADF→text, `isIncident` | 15 Dec | doing (Pratun) | `src/services/jira.ts` + 4 unit tests implemented; needs live Jira verify |
| FD-023 | `graph.ts`: responders for a service (as user) | 15 Dec | doing (Pratun) | `src/services/graph.ts` implemented (graceful `[]` fallback); V7 live query proof still pending |
| FD-024 | `confluence.ts` (judge edition) | 16 Dec | doing (Pratun) | `src/services/confluence.ts` implemented (`isJudgeEdition()` gated); needs live Confluence verify |
| FD-025 | `listIncidents()` real-mode mapping + demo merge | 16 Dec | doing (Pratun) | `src/services/incidents.ts` implemented; needs live Jira + SQL verify |

## P4 Rovo, MCP & live mode

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-030 | `format.ts` text templates + tests | 13 Dec | done (a98bbea) | Section 13 |
| FD-031 | Actions `match-past-incident`, `get-verified-runbook` | 14 Dec | doing (Pratun) | Handlers implemented (`src/actions/`); needs live Rovo/MCP verify (V5) |
| FD-032 | Actions `find-service-responders`, `get-service-readiness` | 15 Dec | doing (Pratun) | Handlers implemented (`src/actions/`); needs live Rovo/MCP verify |
| FD-033 | Actions `get-incident-details`, `save-drill-scenario` | 15 Dec | doing (Pratun) | Handlers implemented + 3 unit tests for `saveDrillScenario`; needs live Rovo verify (V6) |
| FD-034 | SKILL.md (schema + DRILL-101 example); agent prompt tuning | 16 Dec | todo | Schema + DRILL-101 example filled in `skills/incident-to-drill/SKILL.md`; prompt tuning still pending live Rovo test |
| FD-035 | External MCP on; Claude Code demo rehearsed 5× | 16 Dec | todo | V9 |
| FD-036 | Live-mode trigger | 17 Dec | doing (Pratun) | `src/triggers/liveMode.ts` + 3 unit tests implemented; needs live Jira `avi:jira:created:issue` verify (V10) |
| FD-037 | (stretch) Assignable agent | – | todo | Only if V12 = yes |
| FD-038 | Watch session recordings; fill section 2.7 | 11 Dec | todo | V15 |

## P5 War Room

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-040 | War Room drill player from DRILL-101 | 14 Dec | done (ecd7769) | `static/main-ui/src/warroom/WarRoom.tsx` wired to `startAttempt`/`choose` + local preview |
| FD-041 | Blast map: layered layout, colours, 1 s animation, legend | 15 Dec | done (ecd7769) | `static/main-ui/src/warroom/BlastMap.tsx` layered from `dependsOn` with 1 s transitions |
| FD-042 | Debrief panel from `finishAttempt` | 16 Dec | done (ecd7769) | `static/main-ui/src/warroom/DebriefPanel.tsx` score, band, deductions, skipped, who to ask, replay |
| FD-043 | Drill picker + Preview entry from the Library | 16 Dec | done (ecd7769) | Picker cards + draft preview banner in `WarRoom.tsx` |
| FD-044 | Realism polish | 19 Dec | doing (Apoorv) | Log styling, sparkline for numeric clues, trap shake/pulse |

## P6 Screens, demo & video

| Ticket | Task | Due | Status | Notes |
|---|---|---|---|---|
| FD-050 | `static/main-ui` (React + Vite + Atlaskit), `App.tsx` routing, tabs, `api.ts` | 13 Dec | done (ecd7769) | `npm run ui:build` passes; V8 verified in `@forge/bridge` v5 |
| FD-051 | Drill Library | 16 Dec | todo | UI (`DrillLibrary.tsx`) + resolvers (`f3cbb6d`) implemented — needs live Jira deploy & click-through |
| FD-052 | Readiness tab | 17 Dec | todo | UI (`ReadinessTab.tsx`) + resolvers (`f3cbb6d`) implemented — needs live Jira deploy & click-through |
| FD-053 | Issue panel | 17 Dec | todo | V8 verified; UI (`IssuePanel.tsx`) + resolvers (`f3cbb6d`) implemented — needs live Jira deploy & click-through |
| FD-054 | Empty/loading/error states; light/dark | 18 Dec | todo | Base states + `view.theme.enable()` tokens wired; needs 1280px light/dark QA on live Jira |
| FD-055 | Listing assets: icon, screenshots, descriptions, privacy page | 17 Dec | doing (Apoorv) | Copy + privacy page done (`2fe61f7`): `docs/LISTING.md` (all blocks inside the verified field limits, `node scripts/check-listing.mjs`) and `docs/privacy.html`. Left: 144×144 PNG logo, 1120×548 banner, 3 highlight + 5 extra screenshots (need a live deploy), support email, publish the page |
| FD-056 | Video: first cut 20 Dec, final 21 Dec | 21 Dec | todo | Section 27 |
| FD-057 | Onboarding + Settings tab + "New drill from an incident" | 17 Dec | todo | UI (`OnboardingBanner.tsx`, `SettingsTab.tsx`, picker) + resolvers (`f3cbb6d`) implemented — needs live Jira click-through |
| FD-058 | Impact research: 2–3 linked sources | 17 Dec | done (2fe61f7) | `docs/IMPACT.md`: Uptime Institute 2026 (57% of major outages cost >$100k; procedures are the leading human-error driver), Google SRE ch. 28 (Wheel of Misfortune), DORA documentation quality (SRE lift 79% → 343%). Video hook line ready; "how we do not use it" noted per source |
