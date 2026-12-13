# HANDOFF

## 1. Status
- 13 Dec 2026 · Aayush / Claude Code · second audit round (section 3), on top of `01bdf5b` FD-032, `2cc5da6` FD-025 and `45945cb` FD-040. Both editions **167/167** tests and typecheck clean; UI build and 13 listing checks pass. Judge generated last. **Not deployed or checked live:** this machine has no Forge CLI or login.
- 13 Dec 2026 · Apoorv / Claude Code · repo audit and build plan (section 5). `main` was at `8210a7d` (CI green, **154/154** tests, typecheck clean) when this was written; nothing of Apoorv's was unpushed. **Schedule position: 3 days to the 16 Dec milestone, 5 to the 18 Dec feature freeze, 9 to submission.**
- **Critical path is access, not code.** No one on the team has confirmed deploy rights to the Judge app from a second machine: Apoorv's Forge login works but `forge lint -e development` returns `Permission denied` (requestId `5008830a37ef4464816ff68099f83ed9`), and Satwik hit the same. Site admin on a Jira site is not app contributor access.
- 13 Dec 2026, 00:12 IST · Satwik / Codex · `7e48c3e` FD-005, runtime `31b2f0c` and `e018049`. Both editions passed 154/154 tests, typecheck, manifest checks and local rehearsal on Node 22.24.0. UI build and 13 listing checks passed. Judge generated last.
- **V9 verified live.** Judge MCP returned 8/8 expected results. **V7 open.** The Judge app is absent from Satwik’s My apps. Earlier Forge CLI 16.1.0 authentication succeeded but listing Judge development installations and lint were denied. No new deployment.
- Prior verified Judge deployment (Pravardhan, FD-054): development v2.3.0 and production v2.1.0, Runs on Atlassian eligible. War Room 55/100 paths, Blast Map, Library, Readiness, Settings, issue panel, Live Mode and Rovo draft previously verified across the two sites below.
- Privacy page live (GitHub Pages from `main` /docs, reported HTTP 200 in `a340f13`). Content rechecked against the code on 13 Dec (section 3); only the support email is missing.

## 2. Goal right now
- 16 Dec minimum winning version (BLUEPRINT section 1) on the team site, then feature freeze 18 Dec 11:59 PM IST. External MCP matching works. Still unproven live: the newest local fixes on a development build, a judge-created Jira incident becoming a playable drill, Graph (V7) and Confluence.

## 3. Done this session
- **Aayush, 13 Dec, `062f26f` FD-053 / FD-031: weak matches.** Matches under 30% no longer appear in the issue panel or the JSON block of `match-past-incident`; before, the text said "no match" while the JSON still carried a wrong trap and fix. The panel says "Possible match" below 60. New `usableMatches` in `src/shared/format.ts`.
- **Aayush, 13 Dec, `0b0c695` FD-004: responders without a component.** `getRespondersForService` in `src/services/incidents.ts` also counts the assignee of a resolved, component-less issue when a published drill made from it names the service. It runs one extra Jira search, only when such a drill exists.
- **Aayush, 13 Dec, `a903f74` FD-055: privacy page, listing answers and `SECURITY.md` checked line by line against the code.** They now cover drill text that names people, shared drafts, Live Mode running as the app, the lack of an admin role and of per-record delete. README test count updated.
- **Aayush, 13 Dec, `3f8f899` FD-054: local walkthrough.** Every tab and the issue panel with demo data; the tabs also at phone width in dark mode. No overflow. One low-contrast hint fixed in `styles.css`.
- **Aayush, 13 Dec, `01bdf5b` FD-032.** `src/shared/readiness.ts` ignores letter case in the service name, so `CHECKOUT-API` and `checkout-api` both return 2/5. `getReadiness` in `src/resolvers/index.ts` lists such spellings as one service. Tests in `test/shared/readiness.test.ts`, `test/actions/mcp.test.ts` and the new `test/resolvers/readiness.test.ts`.
- **Aayush, 13 Dec, `2cc5da6` FD-025.** `enrichVisibleIncident` in `src/services/incidents.ts` uses the published drill's `serviceName` when the Jira issue has no component (`UNKNOWN_SERVICE` in `jira.ts`). The walkthrough's search follow-up now scores 93 without a component (was 63, threshold 60). BLUEPRINT sections 11 and 12 updated.
- **Aayush, 13 Dec, `45945cb` FD-040.** If `choose` failed on the winning move, the War Room said "Review your debrief below" with no debrief, retry or replay, and the attempt was never saved. The new `static/main-ui/src/warroom/submitMove.ts` calls `finishAttempt` anyway (it replays the path on the server) and shows Retry debrief if that fails too. 5 tests in `test/warroom/submit-move.test.ts`; failures at each point also simulated in the local preview.
- **13 Dec · Utkarsh / Claude Code · repo presentation.** README rewritten as the product page for judges (hero, badges, verified results, screenshots, architecture, judge walkthrough unchanged with the same anchors). Team setup, relay and scripts moved to `CONTRIBUTING.md`; the MCP rehearsal and connection guide moved to `docs/MCP.md` (same anchors; inbound links updated). Added `SECURITY.md`, package metadata, and the GitHub description, topics and homepage. No code changes; 154/154 tests.
- **Apoorv, 11–13 Dec:** FD-058 `docs/IMPACT.md` (`2fe61f7`); FD-00A Official Rules into BLUEPRINT 2.1/2.3/30 (`c3190e4`); FD-044 War Room polish (`0400c30`); FD-055 listing copy, `docs/listing/` images and `capture.mjs` (`a7abefd`). Forge CLI 16.1.0 installed and logged in on the Windows box.
- **Apoorv, 13 Dec, privacy disclosure corrected.** `docs/privacy.html` and `docs/LISTING.md` said "account IDs only, no names". The code stores the Jira **display name** next to each responder's account ID (`incidents.resolved_by`, `jira.ts`), and `drills.created_by` is only `demo`/`rovo`/`human`, never an account ID. Both documents now say exactly that. If the team would rather stop storing names, change the code and revise the text back; do not leave them disagreeing.
- `2104d6b` resumed FD-005. `7e48c3e` fixed the deployment order in `package.json` and added `test/tooling/deploy-editions.test.mjs`. Both commands now generate the intended app ID and flag before testing and typechecking. Kept the same targets. Both npm scripts passed an offline run with the opposite edition preselected and stand-ins for checks and Forge. Each stopped on simulated generation, test, typecheck, UI build and lint failures. No deployment.
- `79bb599` / `947372d` resumed FD-025 / FD-033. `e018049` changed `src/actions/saveDrillScenario.ts` to preserve existing incident records and cache only a Jira snapshot for a new source.
- `31b2f0c` updated `src/services/incidents.ts`, `src/actions/getIncidentDetails.ts` and `src/actions/getVerifiedRunbook.ts`. Reads select published drills by source, including on installations with old cached draft advice. Added 13 tests across `test/actions`, `test/services` and `test/triggers`. See BLUEPRINT sections 12, 13 and 25.
- Reproduced proposed advice in matches, runbooks, incident details, the issue panel and a simulated Jira comment before the fix. Rechecked both editions with in-memory SQLite and simulated Atlassian responses. The first draft stayed out, publishing made it available, a pending replacement preserved the first published result, and publishing the replacement switched link and advice together. Also checked legacy rows, updated Jira text, revoked access, the seeded demo link and a new drill from INC-251.
- **FD-035 / V9** · `45bf0ea` clarified [Connected apps](docs/MCP.md#connect-the-judge-installation). `63a0414` recorded the [redacted terminal report](docs/evidence/fd-004-mcp.png) in README, BLUEPRINT and GRAPH_NOTES. Satwik confirmed War Room access and enabled tools for the Judge rehearsal on `chowdharyapoorv26txg` (KAN).
- **12 Dec, 23:46 IST** · Claude Code 2.1.346 authenticated to Judge via OAuth. Exactly four read-only tools. Five separate `match-past-incident` calls with `RedisTimeoutError checkout-api` returned INC-204 at 86%, the primary DB warning, `RETRY_JITTER=true` and DRILL-101. `get-verified-runbook` returned RB-checkout step 4. `find-service-responders` and `get-service-readiness` agreed on 2 of 5 demo responders drilled.
- A temporary local driver supplied fixed tool requests without model inference. Claude Code executed all eight calls against Atlassian. Logged the client out, verified it required authentication and removed the temporary installation. The rehearsal covers the existing deployed app. It does not prove the newer local visibility fixes or Graph.
- `cfa8645` / `4f41b72` reopened FD-025 and FD-033. `970705b` restricted `src/services/incidents.ts` to real results visible in the current Jira search, plus enabled demo fixtures. Nine added tests across `test/services/incidents.test.ts` and `test/actions/mcp.test.ts`.
- `c0b462b` restricted `src/actions/getIncidentDetails.ts` to the user-visible Jira issue or an enabled synthetic fixture. `e8d51d9` covered HTTP 401, 403, 404 and 500 when the app can still see the same issue. `9600685` limits service hints to the current incident and published drills. Twelve tests in `test/actions/incident-details.test.ts`.
- The local rehearsal no longer returned hidden issue text or posted a new comment after the source issue was removed from simulated Jira.
- `914c2e2` FD-005 claim in `docs/STATUS.md`. `2742e91` added the incident sample and corrected the Live Mode instructions in README and BLUEPRINT. `e2cf2d0` added 5 tests in `test/triggers/judge-walkthrough.test.mjs`. No matcher changes.
- Local rehearsal with an in-memory database and simulated Atlassian responses passed. Loaded demo twice, played 55/100 and 100/100, checked Blast Map state, readiness, the issue panel, four action handlers and five checkout matches. A hand-written search draft passed validation, preview, publish and play. The follow-up got one comment on sequential redelivery.
- Existing responder implementation `c5724d9` reuses the resolved incident search and falls back to Jira per issue. Query and proof procedure in [Graph notes](docs/GRAPH_NOTES.md).

## 4. In progress
- **FD-025 / FD-033 (Satwik)** Local checks green. Deployment and verification on a developer site with synthetic issues still needed.
- **FD-005 (Satwik)** Development deployment and section 25 smoke tests still pending. Latest `forge lint -e development` requires login. Previous authenticated Judge installation list and lint were denied, lint request ID `1fb97882fdcf437dbbafbad6ee727915`.
- **FD-004 (Satwik)** MCP tool list captured. Awaiting development deployment and signed-in resolver proof. See [Graph notes](docs/GRAPH_NOTES.md) for the query, scopes and success criteria. Local tests use mocked platform responses.
- **FD-055 (Apoorv)** Needs the issue panel on a labelled Bug with `RedisTimeoutError on checkout-api` (highlight 2, 1840×900 + 580×330), Rovo chat (extra 3), a coding-agent screenshot for the listing (extra 4) and support email. See `docs/LISTING.md`.
- **FD-007** `doing (Pratun)`: FireDrill is now installed and verified on `chowdharyapoorv26txg.atlassian.net` (`KAN`); still need clean-site `incident`-label / Live Mode / no-demo walkthrough after deploying `FD-054`.

## 5. Next steps, in order
Dates and gates come from BLUEPRINT sections 24 and 26–28. **The blueprint's weekday names are one day off for 2026; the dates are right.** Items marked *(proposed)* are Apoorv's additions, not blueprint rules.

**Gate 0, today (Sun 13 Dec): deploy rights.** Every other step needs it.
1. Judge app admin adds each deployer as a [Developer contributor](https://developer.atlassian.com/platform/forge/manage-app-contributors/): Apoorv (Windows box), Satwik, anyone else who will run `forge deploy`. Apoorv: sign in at the Developer Console and check whether Judge `f3be7939-…` is listed under your account. *Not yet checked: the console sign-in was not completed on 13 Dec.* Done when `forge lint -e development` passes from that machine, in PowerShell or cmd.

**Sun 13 – Mon 14 Dec: prove the newest code on a development build** *(Satwik, Pratun)*
2. Deploy to **development only**, explicitly (`npm run deploy:judge` regenerates the right edition first since `7e48c3e`). Run BLUEPRINT section 25.
3. FD-025 / FD-033 visibility check with two users, one who can read the issue and one who cannot. FD-034 no-demo walkthrough on an empty installation, recording the real source issue, drill ID and Live Mode comment.
4. FD-004 / V7: positive Teamwork Graph responder count, procedure in `docs/GRAPH_NOTES.md`. FD-024: Confluence runbook with a fixture that really calls Confluence.

**Mon 14 – Tue 15 Dec: fix what the audit found, before the freeze** *(owners in section 6)*
5. Must: none of the audit items blocks the minimum winning version. Both Should items and the War Room dead end are fixed in code (`01bdf5b`, `2cc5da6`, `45945cb`); Pratun and Satwik review them, plus the 13 Dec responder and weak-match changes in section 3, and include them in the step 2 live checks. Left for the owners to accept or fix by Tue 15 Dec, documented in BLUEPRINT section 28: concurrent-save drill-ID race (P2, P4) and Live Mode double-post on concurrent events (P4). Recommendation *(proposed)*: accept both, since a fix changes live-verified database behaviour that nobody can currently redeploy and recheck.

**Wed 16 Dec: minimum winning version review** *(whole team, on the team site)*
6. Checklist, BLUEPRINT section 1: Load Demo Drills; DRILL-101 end to end (55 then 100); `match-past-incident` from Claude Code; Rovo builds one valid draft; Readiness shows `checkout-api`; **bring-your-own incident** from a judge-written issue with demo data cleared. Also ask "does it feel like a quiz?" (risk table). **If it fails, cut in this order: Confluence reading, then live mode, then the Readiness tab** (decide: P1). If V7 shows no positive Graph result, do not claim one in the video or Devpost; show demo responders labelled as demo *(proposed wording, decide with P1)*.

**Thu 17 Dec: listing and security review**
7. FD-055 (Apoorv): support email into `docs/privacy.html` and `docs/LISTING.md`; capture highlight 2, extras 3 and 4 into `docs/listing/`; re-run `node docs/listing/capture.mjs` after any UI change. FD-058 numbers are final (`docs/IMPACT.md`).
8. Run the `forge-security-review` and `forge-app-review` skills (BLUEPRINT section 25) and fix findings. Re-check the privacy page against the code one more time, since it was wrong once.

**Fri 18 Dec: Marketplace submission and feature freeze 11:59 PM IST** *(FD-006, P1 with P6)*
9. `npm run deploy:marketplace` (App ID #2, production), complete the listing, submit, **save the review-ticket link** (the Marketplace bonus needs it). **Never share App ID #2 by install link.** After 11:59 PM: bug fixes only.

**Sat 19 – Sun 20 Dec: install link and early submission**
10. FD-007: Judge production deploy (App ID #1), install link from Developer Console → Distribution, tested on a **clean** site as site admin. A broken link outranks every feature. FD-009 early Devpost submission by Sun 20 Dec for the swag; the Rules allow edits until the deadline. FD-056 first video cut.

**Mon 21 – Tue 22 Dec: video and final form**
11. FD-056: record on the team site per BLUEPRINT section 27 (real computed scores, 1080p, under 5:00, public on YouTube, bonus names on screen). Use a **real issue** for the Rovo scene, not demo JSON. FD-008 Devpost form: category, four bonuses, install link and steps, review-ticket link, technology explanation, write-up, screenshots, all six members. **Internal deadline Tue 22 Dec 8:00 PM IST**; official 12:00 PM PT is 1:30 AM IST on 23 Dec.

**Rule from Sat 19 Dec** *(proposed)*: any deploy to Judge production is followed by the clean-site test again. **After the deadline:** keep both apps and the install link alive until at least 3 Feb 2027.

## 6. Decisions and facts learned
**FD-025 / FD-033** Incident reads preserve current Jira guidance. The highest numbered published drill for that source supplies a link and missing advice. This is creation order among published drills, since the schema has no publication timestamp. A draft can still be previewed in the Library.

**Audit findings for owners, still open.** These are code observations and local reproductions, not live Forge results.
- **P3/P4, before using real data.** FD-025 excludes SQL-only real issues, including on search failure. The Jira search is capped at 100 resolved issues. FD-033 looks up a specific issue as the user. Live Mode uses the app's access and a destination issue's audience may differ from that of the matched issue. Review this before enabling it on mixed-access projects. Published drills remain separate shared content.
- **P2/P4/P6, documented 13 Dec.** `jira.ts` maps display names into `resolvedBy` and `db.ts` stores them; the privacy page and listing say so. Nothing reads them for real issues, so they can simply stop being stored. Patch ready (section 7).
- **P5.** The War Room shows `+2 min` on diagnostics and `?` on traps before a choice is made, so the label gives the trap away. BLUEPRINT asked for this. Patch ready (section 7).
- **P4.** `save-drill-scenario` accepts an issue key the user cannot open. Patch ready (section 7).
- **P1, before 18 Dec.** Atlassian's [privacy guidelines](https://developer.atlassian.com/platform/forge/user-privacy-guidelines/) require apps that store personal data to report account IDs regularly. We store players' account IDs and do not report them. Needs the `report:personal-data` scope and probably a scheduled trigger; the docs do not say whether ID-only storage is exempt.
- **P1.** Any user can publish, change settings and load or clear demo data.
- **P1.** `npm audit`: 7 moderate (root) and 12 (UI, 5 high), all through `@forge/api` and `@forge/bridge`. `npm audit fix` changes nothing.
- **P3.** Jira text becomes `postmortem` and seeded INC-204 already has one, so neither exercises the page lookup in `getIncidentDetails.ts`.
- **FD-032, fixed in `01bdf5b`.** Readiness ignores letter case.
- **P3, fixed in `2cc5da6`.** A component-less issue takes its service from its published drill. It stays `general` until one is published, and a real component named `general` is treated the same way. More of these incidents now pass the Live Mode threshold (60). Checkout still scores 86 on seed data.
- **P3, fixed in `0b0c695`.** The assignee of a component-less incident counts as a responder once its drill is published (section 3).
- **P2/P4/P5.** Concurrent saves can choose the same `nextDrillId` and upsert over each other. Live Mode checks before posting and records afterward, so concurrent events can double-post. Both are still open (step 5). The War Room final-move failure is fixed in `45945cb`.

**FD-004 scope:** Forge MCP documented the direct `jiraWorkItem` field and assignee lookup. The Graph call uses the signed-in user and at most 15 unique numeric issue IDs per service. REST backs up each missing assignee. No scopes, dependencies, manifest or frozen contracts changed. Linked pages were outside this change.

**Previously verified team notes**
- **V1–V4:** `forge lint` requires `sql: engine: mysql`, function keys ≤ 23 chars (`find-responders-fn`, `service-readiness-fn`), and every `rovo:skill` `dependencies.tools` item mentioned in `SKILL.md`. `app.rovo` (`tag: fdrill`) passes cleanly.
- **Forge `ts-loader`:** root `tsconfig.json` must NOT set `"noEmit": true` (`npm run typecheck` passes `--noEmit` on the CLI instead). Also root `tsconfig.json` has no `@types/node`, so tests in `test/` should import JSON directly rather than `node:fs`.
- **V5/V6/V10/V11:** Rovo passes top-level inputs + ~3.5 KB `scenarioJson` cleanly (1st-try valid `DRILL-104`); `avi:jira:created:issue` fires on an `incident`-labelled Story without an `Incident` issue type; all 12 scopes install cleanly on a fresh site.
- **`@forge/bridge` lazy import:** `lib/api.ts` dynamically `import()`s `@forge/bridge` only inside a Forge iframe so local Vite preview works against `lib/localPreview.ts`.
- **Blast Map layout:** 3-node rows at `boxW = 124` overlapped by 9px under `svgWidth / (n + 1)`; `blastLayout.ts` now enforces `MIN_GAP = 16` and expands `svgWidth` dynamically for 4+ node rows.
- **V14 & Marketplace limits:** 1 grand prize per category/place; edits allowed until 22 Dec deadline; keep install link alive until **3 Feb 2027**; Forge uninstall soft-deletes storage; verify copy with `node scripts/check-listing.mjs`.

## 7. Waiting on a human
- **Owners, yes or no on four tested patches.** Aayush has them outside the repo and will send them: War Room cost labels (P5), Live Mode limited to the same project (P3/P4), no stored assignee names (P1/P3/P4/P6), and a source check in `save-drill-scenario` (P4). All four together pass 169/169 on both editions.
- **P1:** decide on personal-data reporting before the 18 Dec Marketplace submission (section 6). A first Devpost draft also comes from Aayush.
- **Judge app admin (Pratun or the Developer Space owner), first:** add Apoorv and Satwik as Developer contributors (step 1). Nothing Forge-side runs from their machines until then.
- **Apoorv:** sign in at the Developer Console and report whether Judge shows under your account; supply the support email; take the three live-site screenshots (step 7).
- **Pratun:** add Apoorv's Atlassian account to Developer Space `Auenchanters FireDrill` (`495789af-9191-4d59-add8-118f1a2c801f`) so `forge deploy`/`forge logs` work from Apoorv's box too (Pravardhan `pravardhan26@gmail.com` is now added and deployed successfully). **Confirmed 12 Dec ~20:30 IST:** Apoorv is logged in on the Windows box, but `forge lint -e development` returns `Permission denied` (requestId `5008830a37ef4464816ff68099f83ed9`) — Forge checks app access even for lint, so nothing Forge-side runs from that box until Apoorv is added.
- **Apoorv (site admin of `chowdharyapoorv26txg.atlassian.net`):** FireDrill is installed in `My Software Team` (`KAN`), demo drills are loaded, and Confluence is currently not enabled on that site; turn on Rovo if testing the Rovo coach there.
- **Whole team (before submitting):** pick the **Devpost Representative** (paid and allocates prize), agree split in writing, and pick **4 of 6** participation-swag names.
- **P1:** support email for `docs/privacy.html` & `docs/LISTING.md`; decide whether to wire `scripts/check-listing.mjs` into `package.json`; keep deployment + install link alive until at least **3 Feb 2027**.
- **P4:** **FD-038** watch session recordings (V15).

## 8. Environment notes
- Live deployed sites: `https://one-atlas-snol.atlassian.net/jira` (Pratun dev site: Judge `f3be7939-4a5e-4b32-a692-a221f60ea409`, dev `v2.3.0` + prod `v2.1.0`, Jira + Confluence + Rovo) and `https://chowdharyapoorv26txg.atlassian.net/jira/software/projects/KAN` (Apoorv site: Judge production `v2.1.0` verified live, demo drills loaded). MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- **`static/main-ui` has its own `node_modules`.** Run `npm ci` at both root and `static/main-ui` on a fresh clone (UI pins TypeScript ^5.8.2 while root uses TS 7).
- **Local UI preview works without Forge:** `npm --prefix static/main-ui run dev` → `http://localhost:5173`.
- **Windows PowerShell note:** if execution policy blocks `npm.ps1`, invoke `npm.cmd`.
- **Never run `forge` from Git Bash on Windows, not even through `powershell -Command` launched from it — it deletes your login.** Forge keeps credentials in `%LOCALAPPDATA%\Atlassian\Forge\credentials.json` and, whenever it reads them (even for `forge lint --help`), runs `whoami.exe /user` then `icacls` to re-lock the file. Anything started from Git Bash inherits a `PATH` where `whoami.exe` is Git's own, which rejects `/user`; Forge treats that as a security failure and **removes `credentials.json`**. Run `forge` only in a PowerShell or cmd window opened normally. This cost two logins on 11–12 Dec.
- Forge CLI `16.1.0` requires Node `^22.23.4 || ^24.22.1 || >=26.12.1` (Pravardhan's box has Node `v24.24.0`, `gh 2.106.1`, Forge CLI `16.1.0` authenticated as `pravardhan26@gmail.com`; Apoorv's box has Node `v26.15.0`, Forge CLI `16.1.0`; Pratun's Mac has Forge CLI `16.1.0`).
- `node scripts/check-listing.mjs` must stay green whenever `docs/LISTING.md` changes.
- **Rebuilding listing images:** start the preview (`npm --prefix static/main-ui run dev`), then `node docs/listing/capture.mjs` (`--only logo,banner,app` to pick). It finds Chrome or Edge on its own (`CHROME_PATH` to override) and shuts the browser down with `Browser.close`; killing headless Chrome instead leaves its temp profile locked under `%TEMP%\fd-capture-*`.

## 9. Usage at handoff
Aayush / Claude Code: 5-hour 19%, weekly 73%. Satwik / Codex: unavailable. Apoorv / Claude Code: 5-hour 7%, weekly 44%, context 47%.
