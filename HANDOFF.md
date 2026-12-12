# HANDOFF

## 1. Status
- 12 Dec 2026, 23:04 IST · Satwik / Codex · `ccb88bd` FD-035, runtime `9600685`. Both editions generated, typechecked and passed 137/137 tests on Node 22.24.0. UI build, 13 listing checks and local rehearsal passed.
- Forge CLI 16.1.0 authenticated but cannot list Judge development installations or lint. The app admin must give this account contributor access. No new deploy or live Graph proof. V7 and V9 remain open.
- Prior verified Judge deployment (Pravardhan, FD-054): development v2.3.0 and production v2.1.0, Runs on Atlassian eligible. War Room 55/100 paths, Blast Map, Library, Readiness, Settings, issue panel, Live Mode and Rovo draft previously verified across the two sites below.
- Privacy page live (GitHub Pages from `main` /docs, reported HTTP 200 in `a340f13`). Content corrections still needed below.

## 2. Goal right now
- 16 Dec minimum winning version. Demonstrate external MCP matching and a judge-created Jira incident becoming a playable drill. Graph and Confluence still need live proof.

## 3. Done this session
- `cfa8645` / `4f41b72` reopened FD-025 and FD-033. `970705b` restricted `src/services/incidents.ts` to real results visible in the current Jira search, plus enabled demo fixtures. Nine added tests across `test/services/incidents.test.ts` and `test/actions/mcp.test.ts`.
- `c0b462b` restricted `src/actions/getIncidentDetails.ts` to the user-visible Jira issue or an enabled synthetic fixture. `e8d51d9` covered HTTP 401, 403, 404 and 500 when the app can still see the same issue. `9600685` limits service hints to the current incident and published drills. Twelve tests in `test/actions/incident-details.test.ts`.
- The local rehearsal no longer returned hidden issue text or posted a new comment after the source issue was removed from simulated Jira.
- `914c2e2` FD-005 claim in `docs/STATUS.md`. `2742e91` added the incident sample and corrected the Live Mode instructions in README and BLUEPRINT. `e2cf2d0` added 5 tests in `test/triggers/judge-walkthrough.test.mjs`. No matcher changes.
- Local rehearsal with an in-memory database and simulated Atlassian responses passed. Loaded demo twice, played 55/100 and 100/100, checked Blast Map state, readiness, the issue panel, four action handlers and five checkout matches. A hand-written search draft passed validation, preview, publish and play. The follow-up got one comment on sequential redelivery.
- `7d11c03` and `ccb88bd` cover remote terminal sign-in and per-site access in the [README rehearsal](README.md#rehearse-firedrill-in-claude-code-fd-035). Both generated manifests list exactly four GET actions with the expected inputs and handlers. Satwik confirmed the Judge URL and reports external MCP enabled.
- Existing responder implementation `c5724d9` reuses the resolved incident search and falls back to Jira per issue. Query and proof procedure in [Graph notes](docs/GRAPH_NOTES.md).

## 4. In progress
- **FD-025 / FD-033 (Satwik)** Local checks green. Deployment and verification on a developer site with synthetic issues still needed.
- **FD-005 (Satwik)** Development deployment and section 25 live smoke tests still pending. Repeated Judge installation list and lint with the authenticated CLI. Both denied access, latest lint request ID `1fb97882fdcf437dbbafbad6ee727915`.
- **FD-004 (Satwik)** pending authenticated developer deployment, signed-in resolver proof and Claude Code screenshot. See [Graph notes](docs/GRAPH_NOTES.md) for the candidate query, scopes and success criteria. Local tests use mocked platform responses.
- **FD-035 (Satwik)** Claude Code 2.1.346 reached the Judge OAuth page. A different Atlassian account was signed in and the site selector offered no choice. No authenticated tool list or live calls. The offline fixture returns INC-204 at 86% for `RedisTimeoutError checkout-api`, RB-checkout step 4 and 2/5 drilled.
- **FD-055 (Apoorv)** Needs the issue panel on a labelled Bug with `RedisTimeoutError on checkout-api` (highlight 2, 1840×900 + 580×330), Rovo chat (extra 3), MCP after FD-035 (extra 4) and support email. See `docs/LISTING.md`.
- **FD-007** `doing (Pratun)`: FireDrill is now installed and verified on `chowdharyapoorv26txg.atlassian.net` (`KAN`); still need clean-site `incident`-label / Live Mode / no-demo walkthrough after deploying `FD-054`.

## 5. Next steps, in order
1. **FD-035 / FD-031 / FD-032** Use a synthetic-data-only developer site. The deployed builds predate the visibility fixes. Follow [README](README.md#rehearse-firedrill-in-claude-code-fd-035) with the Judge installation. Verify all four calls from Claude Code, repeat matcher five times and save redacted evidence. Record actual results in BLUEPRINT section 30 V9 and the board. No production deploy needed.
2. **FD-005 / FD-004 (Satwik) / FD-023 (Pratun)** After the Judge app admin grants contributor access, verify the development installation, deploy the Judge development build and run [section 25](docs/BLUEPRINT.md#25-testing-and-qa). Follow [the Graph check](docs/GRAPH_NOTES.md#live-check-on-the-judge-developer-site). Record positive Graph responder counts and update V7. A populated screen alone may reflect REST fallback.
3. **FD-025 / FD-033 (Satwik)** On the new development build, cache a synthetic source by generating a draft. Compare a user who can read that issue with a test user who cannot. Check the matcher, issue panel and incident-details action. No source key, text or fix should come from incident history for the second user. Confirm demo fixtures still work with demo mode on.
4. **FD-034 / FD-007 (Pratun)** Follow [the no-demo walkthrough](README.md#turn-your-own-incident-into-a-drill) on an empty developer installation. Record the actual source issue, drill ID and Live Mode comment.
5. **FD-024 (Pratun)** Test the OPS runbook and postmortem with a fixture that actually invokes Confluence. Confirm from evidence that the page excerpt came from Confluence.
6. **FD-055 (Apoorv)** Fill the support email in `docs/privacy.html` and `docs/LISTING.md`. Capture highlight 2 and extras 3–4 on the live site to the specs in `docs/LISTING.md` and save them into `docs/listing/`.
7. **FD-006** Marketplace production deployment and submission by 18 Dec.

## 6. Decisions and facts learned
**Audit findings for owners, still open.** These are code observations and local reproductions, not live Forge results.
- **P3/P4, before using real data.** FD-025 excludes SQL-only real issues, including on search failure. The Jira search is capped at 100 resolved issues. FD-033 looks up a specific issue as the user. Live Mode uses the app's access and a destination issue's audience may differ from that of the matched issue. Review this before enabling it on mixed-access projects. Published drills remain separate shared content.
- **P2/P4/P6.** `jira.ts` maps display names into `resolvedBy`, and `db.ts` serializes them. `docs/privacy.html` and `docs/LISTING.md` say account IDs only. Reconcile storage and disclosures before submission. `saveDrillScenario.ts` also writes the draft ID and missing trap/fix into incident memory before publication, so matcher output can include unreviewed content.
- **P3.** Jira text becomes `postmortem` and seeded INC-204 already has one, so neither exercises the page lookup in `getIncidentDetails.ts`.
- **FD-032.** With demo fixtures both responder actions return 0/5 for `CHECKOUT-API` vs 2/5 for `checkout-api`. The actions filter case-insensitively but `readiness()` requires the exact service string.
- **P3.** If a resolved Jira issue has no component, merging it can replace the stored service with `general`. The revised [walkthrough](README.md#judge-walkthrough) passes locally in this case. Checkout scores 86 on seed data, search scores 63 without a component and 93 with `search-api` on a clean installation. The default threshold remains 60.
- **P2/P4/P5.** Concurrent saves can choose the same `nextDrillId` and upsert over each other. Live Mode checks before posting and records afterward, so concurrent events can double-post. If `choose` fails on the final move, War Room keeps the optimistic resolved state without a debrief retry.

**FD-004 scope:** Forge MCP documented the direct `jiraWorkItem` field and assignee lookup. The Graph call uses the signed-in user and at most 15 unique numeric issue IDs per service. REST backs up each missing assignee. No scopes, dependencies, manifest or frozen contracts changed. Linked pages were outside this change.

**Previously verified team notes**
- **V1–V4:** `forge lint` requires `sql: engine: mysql`, function keys ≤ 23 chars (`find-responders-fn`, `service-readiness-fn`), and every `rovo:skill` `dependencies.tools` item mentioned in `SKILL.md`. `app.rovo` (`tag: fdrill`) passes cleanly.
- **Forge `ts-loader`:** root `tsconfig.json` must NOT set `"noEmit": true` (`npm run typecheck` passes `--noEmit` on the CLI instead). Also root `tsconfig.json` has no `@types/node`, so tests in `test/` should import JSON directly rather than `node:fs`.
- **V5/V6/V10/V11:** Rovo passes top-level inputs + ~3.5 KB `scenarioJson` cleanly (1st-try valid `DRILL-104`); `avi:jira:created:issue` fires on an `incident`-labelled Story without an `Incident` issue type; all 12 scopes install cleanly on a fresh site.
- **`@forge/bridge` lazy import:** `lib/api.ts` dynamically `import()`s `@forge/bridge` only inside a Forge iframe so local Vite preview works against `lib/localPreview.ts`.
- **Blast Map layout:** 3-node rows at `boxW = 124` overlapped by 9px under `svgWidth / (n + 1)`; `blastLayout.ts` now enforces `MIN_GAP = 16` and expands `svgWidth` dynamically for 4+ node rows.
- **V14 & Marketplace limits:** 1 grand prize per category/place; edits allowed until 22 Dec deadline; keep install link alive until **3 Feb 2027**; Forge uninstall soft-deletes storage; verify copy with `node scripts/check-listing.mjs`.

## 7. Waiting on a human
- **Site admin / Satwik** Use an account that opens the War Room on the test site. If needed, [invite the separate account to Jira](https://support.atlassian.com/user-management/docs/invite-a-user/) and grant project access. Confirm the site's Connected apps → FireDrill → Tools settings, then start a fresh OAuth login in the same browser profile.
- **Judge app admin** Add the account used for Forge CLI as a [Developer contributor](https://developer.atlassian.com/platform/forge/manage-app-contributors/) on the Judge app. Site access and contributor access are separate.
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
Satwik / Codex: 5-hour and weekly percentages unavailable.
