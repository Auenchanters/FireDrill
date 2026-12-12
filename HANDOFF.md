# HANDOFF

## 1. Status
- 13 Dec 2026, 00:12 IST · Satwik / Codex · `7e48c3e` FD-005, runtime `31b2f0c` and `e018049`. Both editions passed 154/154 tests, typecheck, manifest checks and local rehearsal on Node 22.24.0. UI build and 13 listing checks passed. Judge generated last.
- **V9 verified live.** Judge MCP returned 8/8 expected results. **V7 open.** The Judge app is absent from Satwik’s My apps. Earlier Forge CLI 16.1.0 authentication succeeded but listing Judge development installations and lint were denied. No new deployment.
- Prior verified Judge deployment (Pravardhan, FD-054): development v2.3.0 and production v2.1.0, Runs on Atlassian eligible. War Room 55/100 paths, Blast Map, Library, Readiness, Settings, issue panel, Live Mode and Rovo draft previously verified across the two sites below.
- Privacy page live (GitHub Pages from `main` /docs, reported HTTP 200 in `a340f13`). Content corrections still needed below.

## 2. Goal right now
- 16 Dec minimum winning version. External MCP matching works. Next verify the new development build, including a judge-created Jira incident becoming a playable drill. Graph and Confluence need separate live proof.

## 3. Done this session
- `2104d6b` resumed FD-005. `7e48c3e` fixed the deployment order in `package.json` and added `test/tooling/deploy-editions.test.mjs`. Both commands now generate the intended app ID and flag before testing and typechecking. Kept the same targets. Both npm scripts passed an offline run with the opposite edition preselected and stand-ins for checks and Forge. Each stopped on simulated generation, test, typecheck, UI build and lint failures. No deployment.
- `79bb599` / `947372d` resumed FD-025 / FD-033. `e018049` changed `src/actions/saveDrillScenario.ts` to preserve existing incident records and cache only a Jira snapshot for a new source.
- `31b2f0c` updated `src/services/incidents.ts`, `src/actions/getIncidentDetails.ts` and `src/actions/getVerifiedRunbook.ts`. Reads select published drills by source, including on installations with old cached draft advice. Added 13 tests across `test/actions`, `test/services` and `test/triggers`. See BLUEPRINT sections 12, 13 and 25.
- Reproduced proposed advice in matches, runbooks, incident details, the issue panel and a simulated Jira comment before the fix. Rechecked both editions with in-memory SQLite and simulated Atlassian responses. The first draft stayed out, publishing made it available, a pending replacement preserved the first published result, and publishing the replacement switched link and advice together. Also checked legacy rows, updated Jira text, revoked access, the seeded demo link and a new drill from INC-251.
- **FD-035 / V9** · `45bf0ea` clarified [Connected apps](README.md#connect-the-judge-installation). `63a0414` recorded the [redacted terminal report](docs/evidence/fd-004-mcp.png) in README, BLUEPRINT and GRAPH_NOTES. Satwik confirmed War Room access and enabled tools for the Judge rehearsal on `chowdharyapoorv26txg` (KAN).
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
Satwik requested offline work only. Defer the steps below that need sign-in. An existing contributor can perform the development checks when the team resumes live work.

1. **FD-005 / FD-004** Use a Judge Developer contributor account. Confirm the Judge UUID in [My apps](https://developer.atlassian.com/console/myapps/) and the development installation under Monitor → Installations. Use the matching account for Forge CLI. The target must be a team-owned developer site with only synthetic data.
2. **FD-005 / FD-004 (Satwik) / FD-023 (Pratun)** Confirm `forge whoami`, `forge settings list` and `forge install list -e development`. Generate Judge, test, typecheck, build the UI, lint, deploy explicitly to the verified development environment and run [section 25](docs/BLUEPRINT.md#25-testing-and-qa). Follow [the Graph check](docs/GRAPH_NOTES.md#live-check-on-the-judge-developer-site). Record positive Graph responder counts for V7. REST and demo data can both populate Readiness.
3. **FD-025 / FD-033 (Satwik)** Run the [draft visibility check](docs/BLUEPRINT.md#25-testing-and-qa) on the new development build, including replacement drafts. Compare a user who can read that issue with a test user who cannot. Check the matcher, issue panel and incident-details action. No source key, text or fix should come from incident history for the second user. Confirm demo fixtures still work with demo mode on.
4. **FD-034 / FD-007 (Pratun)** Follow [the no-demo walkthrough](README.md#turn-your-own-incident-into-a-drill) on an empty developer installation. Record the actual source issue, drill ID and Live Mode comment.
5. **FD-024 (Pratun)** Test the OPS runbook and postmortem with a fixture that actually invokes Confluence. Confirm from evidence that the page excerpt came from Confluence.
6. **FD-055 (Apoorv)** Fill the support email in `docs/privacy.html` and `docs/LISTING.md`. Capture highlight 2 and extras 3–4 to the specs in `docs/LISTING.md` and save them into `docs/listing/`. The FD-004 image is a redacted test report. Extra 4 still needs a live coding-agent UI capture.
7. **FD-006** Marketplace production deployment and submission by 18 Dec.

## 6. Decisions and facts learned
**FD-025 / FD-033** Incident reads preserve current Jira guidance. The highest numbered published drill for that source supplies a link and missing advice. This is creation order among published drills, since the schema has no publication timestamp. A draft can still be previewed in the Library.

**Audit findings for owners, still open.** These are code observations and local reproductions, not live Forge results.
- **P3/P4, before using real data.** FD-025 excludes SQL-only real issues, including on search failure. The Jira search is capped at 100 resolved issues. FD-033 looks up a specific issue as the user. Live Mode uses the app's access and a destination issue's audience may differ from that of the matched issue. Review this before enabling it on mixed-access projects. Published drills remain separate shared content.
- **P2/P4/P6.** `jira.ts` maps display names into `resolvedBy`, and `db.ts` serializes them. `docs/privacy.html` and `docs/LISTING.md` say account IDs only. Reconcile storage and disclosures before submission.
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
- **If Satwik resumes deployment work** The Judge app admin can add the Forge account as a [Developer contributor](https://developer.atlassian.com/platform/forge/manage-app-contributors/) on the Judge app via Contributors → Add contributors. Site access and app contributor access are separate. No production changes needed.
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
