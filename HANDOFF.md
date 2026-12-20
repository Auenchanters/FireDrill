# HANDOFF

## 1. Status
20 Dec 2026, ~11:25 IST · Pratun · deployed `c1ac3bc` across all editions · **333/333 tests green**, `typecheck` + `ui:build` + `forge lint` (0 issues on both editions) + 13/13 listing checks OK.
- **Deployed & promoted `c1ac3bc` (Retired drills labels):**
  - Judge `development` **`v3.12.0`** (Runs on Atlassian eligible; `one-atlas-lyot`, `one-atlas-snol`, `pravardhan26` `Up-to-date`).
  - Judge `production` **`v3.3.0`** (Runs on Atlassian eligible; `firedrill-au` and `chowdharyapoorv26txg` `Up-to-date`, Distribution link unchanged).
  - Marketplace `production` **`v2.3.0`** (Runs on Atlassian eligible; `Not sharing`, 0 installs). Local `manifest.yml` restored to Judge.
- **Prior live check (20 Dec, Aayush):** Judge production `v3.2.0` tested end to end on `chowdharyapoorv26txg` (`KAN`): no functional bugs, 0 console errors. `c1ac3bc` adds only the two `DrillLibrary.tsx` Retired drills labels.
- **FD-062 External MCP live re-check (20 Dec, Pravardhan):** Verified on `pravardhan26` (`development` **`v3.12.0`**, same `c1ac3bc` code as `v3.3.0`): OAuth 2.1 listed **only 4 read-only tools** and passed **10/10 live calls** (`isError: false`); verified sample isolation, multi-remedy pairing (`INC-251` + `INC-204`/`DRILL-101`, `RB-checkout step 4`), and unified Readiness coverage (`2 of 5 scored 85+ in 90 days` + 50/500 scope disclosure matching Jira Readiness).
- **UI redesign branch (off `main`):** Pushed ElevenLabs × Blender frontend redesign to separate branch `feat/elevenlabs-blender-ui` (`49c1a2b`, `main` untouched under feature freeze): `333/333` tests on both editions, `16/16` Forge linters, `104/104` Playwright smoke, `16/16` axe-core WCAG scans, `0` npm audit vulns, `1.49 MB` bundle.
- **FD-006 Partner Portal:** Validated `13/13` copy blocks & `12` PNGs, confirmed `8fba85a1-...` (`v2.3.0`) is `Not sharing` and `Not currently listed on Marketplace`; Partner Portal paused at Atlassian 2-step email verification + Partner/Vendor account creation.

## 2. Goal right now
Hold **feature freeze** on `main` (`v3.3.0` / `v2.3.0`) and finish the submission items: Partner Portal (`FD-006`, Marketplace `v2.3.0`), two-user checks (Satwik),
`v3.3.0` MCP re-check, demo video (`FD-056`, recording `v3.3.0`) and Devpost (`FD-008` / `FD-009`, due 22 Dec).
Evidence docs: [FD-062](docs/qa/FD_062.md), [FD-061](docs/qa/ENTERPRISE_REVIEW.md), [FD-060](docs/qa/RELEASE_REVIEW.md).

## 3. Done this session
- **20 Dec · Pravardhan (Antigravity):**
  - Pushed ElevenLabs × Blender UI redesign to separate branch `feat/elevenlabs-blender-ui` (`49c1a2b`, keeping `main` on feature freeze): `333/333` tests on both editions, `16/16` Forge linters (`0` issues), `104/104` Playwright smoke (`0` console errors), `16/16` axe-core WCAG scans (`0` violations), `0` npm audit vulns, `1.49 MB` bundle (`@xyflow/react` lazy-loaded).
  - Re-verified External MCP live over OAuth 2.1 on `pravardhan26` (`development` **`v3.12.0`**, `c1ac3bc`): **4** read-only tools exposed, **10/10** calls `isError: false`, verified sample-vs-real isolation (`match-past-incident`), multi-remedy pairing + practice-only disclaimer (`get-verified-runbook`), and unified `2 of 5` Readiness + 50/500 scope disclosure (`find-service-responders`, `get-service-readiness`).
  - Checked `FD-006`: validated `13/13` listing blocks + `12` PNGs, confirmed `8fba85a1-...` (`v2.3.0`) stays `Not sharing`; Partner Portal paused for Atlassian 2SV code & Partner profile setup.
- **20 Dec · Pratun · deployed and promoted `c1ac3bc` (`Retired drills` labels) across both editions:**
  - Verified 333/333 tests, `typecheck`, `ui:build` (`verify-ui.mjs`), and `forge lint` (0 issues on Judge & Marketplace).
  - Deployed Judge `development` **`v3.12.0`**, Judge `production` **`v3.3.0`**, and Marketplace `production` **`v2.3.0`** (all three Runs on Atlassian eligible; 0 errors in `forge logs`). Restored Judge locally (`npm run build:judge`) and confirmed all 5 Judge installations `Up-to-date` on Version `3`.
- **20 Dec · Aayush (Claude Code) · live judge-path test of production `v3.2.0`** on `chowdharyapoorv26txg` `KAN`: all paths passed, 0 console errors; pushed `4e9d93e` (Task/Bug wording) and `c1ac3bc` (Retired drills labels).
- 18 Dec (Pratun): promoted FD-062 to production (`v3.2.0` / `v2.2.0`) and refreshed live issue-panel captures.

## 4. In progress
Nothing half done on `main`. Test data left on `chowdharyapoorv26txg` `KAN`: **`KAN-15`** (Task, `incident`, Done), **`DRILL-104`**
(published from `KAN-15`, has saved attempts), **`KAN-16`** (Task, `incident`, To Do, one FireDrill comment). Site settings untouched
(comments **On**, threshold 60, samples loaded).

## 5. Next steps, in order
**Feature freeze:** no product/UI rewrites to `main` unless a live submission check finds a blocker.
1. Marketplace Partner Portal listing & submission (`FD-006`, Marketplace `v2.3.0`, keep off install links) from `docs/LISTING.md` + `docs/listing/`; save the review-ticket link.
2. [Two-user checks](docs/qa/INCIDENT_ACCESS.md) on Judge `development` `v3.12.0` (Satwik).
3. Re-verify the four MCP tools on `v3.3.0` (coverage matches Jira Readiness).
4. Before recording the video: delete `KAN-16` and retire `DRILL-104` on `chowdharyapoorv26txg` if you want a clean site (or record on `firedrill-au`).
5. Record/publish the `v3.3.0` walkthrough (`FD-056`) and submit [the Devpost form](docs/DEVPOST.md) (`FD-008` / `FD-009`).

## 6. Decisions and facts learned
- **Double scrollbar on long screens is Jira, not us.** Jira gives the `jira:projectPage` frame a fixed height (761 px on a 897 px
  window), so content scrolls inside it beside Jira's page scrollbar. Our CSS has no `100vh`/root overflow. Forge docs list no resize
  call or `viewportSize` for this module; `layout: blank` is untested and would drop Jira's page header. Left as is during the freeze.
- Team-managed Jira projects (like `KAN`) have only Task and Epic; a Task labelled `incident` works exactly like a Bug.
- The Retired drills panel lists both retired and superseded drills.
- Administrator checks are mandatory on management operations (including `retireDrill`).
- Live Mode: threshold 60 (`40 / 60 / 90`), no sample matches, prompt without source details, off on fresh installs, kept on upgrades from `v005`.
- Keep the root reference files and archives untouched.

## 7. Waiting on a human
- Pravardhan: `FD-006` Partner Portal submission (Marketplace `v2.3.0`) and the `v3.3.0` MCP re-check.
- Satwik: two-account permissions, Confluence denial and concurrent draft checks on Judge `development` `v3.12.0`.
- Aayush: remaining Devpost handles, video (`FD-056`) and Devpost submission (`FD-008` / `FD-009`).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords here or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` `v3.12.0` on `one-atlas-lyot`, `one-atlas-snol`, `pravardhan26`; `production` `v3.3.0` on `chowdharyapoorv26txg` (Jira) and `firedrill-au` (Jira + Confluence). MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.3.0`, 0 installs (`Not sharing`).
- Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` (needs Playwright) and `node scripts/a11y-scan.mjs`. `node scripts/forge-lint-local.mjs` needs `@forge/lint` 6.4.2.
- Aayush's machine has no Forge CLI, no Forge login and no Playwright right now.
- Windows PowerShell 5.1 mangles double quotes inside a `git commit -m` here-string; write the message to a file and use `git commit -F <file>`.
- The handoff bot (`.github/workflows/handoff-bot.yml`) rewrites section 10 after every push to `main`; don't edit between its markers.

## 9. Usage at handoff
Session usage percentages are unavailable (desktop app).

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed (Tests  333 passed (333)).
<!-- HANDOFF-BOT:START -->
- `8ae4529` · 20 Dec, 11:59 am IST · Pravardhan · FD-035: record FD-062 v3.12.0 live MCP verification and UI redesign branch · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `091e582` · 20 Dec, 11:23 am IST · Pratun · FD-062: deploy and promote c1ac3bc (Judge v3.3.0, Marketplace v2.3.0) · 3 file(s): `HANDOFF.md`, `docs/DEVPOST.md`, `docs/STATUS.md`
- `4234742` · 20 Dec, 10:10 am IST · Aayush Singh · handoff: Aayush tested production v3.2.0 live with no functional bugs, wording fixes pushed, label fix not deployed · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `4e9d93e` · 20 Dec, 10:02 am IST · Aayush Singh · FD-008: judge walkthroughs accept a Task when the project has no Bug type · 2 file(s): `README.md`, `docs/DEVPOST.md`
- `9888351` · 18 Dec, 08:58 pm IST · Pratun · FD-006 / FD-007: promote FD-062 to production (Judge v3.2.0, Marketplace v2.2.0) and refresh live issue-panel captures · 6 file(s): `HANDOFF.md`, `docs/DEVPOST.md`, `docs/LISTING.md`, `docs/STATUS.md`, `docs/listing`
- `20eb4e7` · 18 Dec, 03:01 pm IST · Utkarsh Singh Yadav · FD-062: document the independent review, verification and pilot checks with current captures · 15 file(s): `HANDOFF.md`, `README.md`, `docs/BLUEPRINT.md`, `docs/MCP.md`, `docs/STATUS.md`, `docs/listing`
- `a316bd7` · 18 Dec, 03:00 pm IST · Utkarsh Singh Yadav · FD-062: add the 3D firefly opening, motion, comment controls and in-context drill navigation · 16 file(s): `scripts/ui-navigation.mjs`, `scripts/ui-smoke.mjs`, `static/main-ui`
- `d580916` · 18 Dec, 02:59 pm IST · Utkarsh Singh Yadav · FD-062: retire obsolete drills, verify source access and align readiness across Jira and MCP · 23 file(s): `src/actions`, `src/resolvers`, `src/services`, `src/shared`, `test/actions`, `test/integration`
- `4f751d7` · 18 Dec, 08:07 am IST · Utkarsh Singh Yadav · FD-062: claim drill lifecycle, navigation and motion review · 1 file(s): `docs/STATUS.md`
- `47d6bbb` · 18 Dec, 07:50 am IST · Utkarsh Singh Yadav · FD-061: record enterprise judgment, repairs, pilot checks and final evidence · 9 file(s): `HANDOFF.md`, `README.md`, `docs/DEVPOST.md`, `docs/STATUS.md`, `docs/listing`, `docs/qa`
- `f167749` · 18 Dec, 07:46 am IST · Utkarsh Singh Yadav · FD-061: update walkthroughs and replace simulation and readiness captures · 17 file(s): `README.md`, `SECURITY.md`, `docs/BLUEPRINT.md`, `docs/DEVPOST.md`, `docs/LISTING.md`, `docs/MCP.md`
- `268e7b6` · 18 Dec, 07:46 am IST · Utkarsh Singh Yadav · FD-061: redesign incident simulation, publication review, readiness and site settings · 16 file(s): `manifest.template.yml`, `scripts/a11y-scan.mjs`, `scripts/ui-smoke.mjs`, `static/main-ui`
- `35ae8dc` · 18 Dec, 07:46 am IST · Utkarsh Singh Yadav · FD-061: separate sample guidance, explain drill scores and gate automatic comments by site · 25 file(s): `src/actions`, `src/demo`, `src/resolvers`, `src/services`, `src/shared`, `src/triggers`
- `335fd29` · 17 Dec, 06:13 pm IST · Utkarsh Singh Yadav · FD-061: claim enterprise workflow review and repairs · 1 file(s): `docs/STATUS.md`
- `7505e3c` · 18 Dec, 12:56 am IST · Pratun · FD-008: add Prateek N (@N_Prateek) Devpost handle · 1 file(s): `docs/DEVPOST.md`
- `500c0bb` · 18 Dec, 12:42 am IST · Pratun · FD-007: complete clean-site Judge production v3.1.0 install-link verification · 3 file(s): `HANDOFF.md`, `docs/DEVPOST.md`, `docs/STATUS.md`
- `b60cc39` · 18 Dec, 12:31 am IST · Pratun · FD-055: refresh live issue-panel listing screenshots on Judge production v3.1.0 · 2 file(s): `docs/listing`
- `d0fa9ea` · 17 Dec, 11:49 pm IST · Pratun · FD-007: verify Judge production v3.1.0 and Distribution links live · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `bad995b` · 17 Dec, 10:53 pm IST · Pratun · FD-006 / FD-007: promote Judge production v3.1.0 and Marketplace production v2.1.0 · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `4010240` · 17 Dec, 10:52 pm IST · Pravardhan · FD-005: record live Jira verification on Judge dev v3.9.0/v3.10.0 (FD-060) · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `2908ba1` · 17 Dec, 10:41 pm IST · Pratun · FD-005: deploy FD-060 candidate to Judge development v3.10.0 · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `c3fd5fc` · 17 Dec, 08:29 am IST · Utkarsh Singh Yadav · FD-060: record independent QA, verified repairs and remaining Jira checks · 13 file(s): `HANDOFF.md`, `README.md`, `docs/APPROVALS.md`, `docs/BLUEPRINT.md`, `docs/DEVPOST.md`, `docs/LISTING.md`
- `2604566` · 17 Dec, 08:28 am IST · Utkarsh Singh Yadav · FD-060: close independent QA findings on incident eligibility, responder recovery and matcher latency · 11 file(s): `scripts/ui-smoke.mjs`, `src/resolvers`, `src/services`, `src/shared`, `static/main-ui`, `test/integration`
- `44359bb` · 16 Dec, 11:48 pm IST · Utkarsh Singh Yadav · FD-060: refresh release evidence, listing assets, judge instructions and privacy disclosures · 32 file(s): `README.md`, `SECURITY.md`, `docs/APPROVALS.md`, `docs/BLUEPRINT.md`, `docs/DEVPOST.md`, `docs/LISTING.md`
- `0ad292a` · 16 Dec, 11:45 pm IST · Utkarsh Singh Yadav · FD-060: isolate edition transports, protect linked pages and verify Forge and browser builds in CI · 24 file(s): `.github/workflows`, `.gitignore`, `package.json`, `scripts/build-manifest.mjs`, `scripts/ensure-edition.mjs`, `scripts/ui-smoke.mjs` …
- `68df059` · 16 Dec, 11:38 pm IST · Utkarsh Singh Yadav · FD-060: branch all demo drills, direct dependency arrows, normalize charts and batch readiness · 19 file(s): `src/demo`, `src/resolvers`, `src/services`, `src/shared`, `static/main-ui`, `test/demo`
- `4420846` · 16 Dec, 11:33 pm IST · Utkarsh Singh Yadav · FD-060: gate matches on symptom evidence, improve draft parsing and reconcile scores · 12 file(s): `src/services`, `src/shared`, `static/main-ui`, `test/shared`, `test/triggers`
- `c887a1e` · 16 Dec, 11:29 pm IST · Utkarsh Singh Yadav · FD-060: enforce Jira administrator controls and source visibility across drills, MCP and comments · 25 file(s): `src/actions`, `src/resolvers`, `src/services`, `src/shared`, `src/triggers`, `static/main-ui`
- `eb48edb` · 16 Dec, 11:24 pm IST · Utkarsh Singh Yadav · FD-060: claim release review and record baseline · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `57c3666` · 16 Dec, 10:47 pm IST · Utkarsh Singh Yadav · FD-054: record independent UI findings, retests and open Jira verification · 1 file(s): `docs/qa`
- `295d951` · 16 Dec, 10:44 pm IST · Utkarsh Singh Yadav · FD-020: cap concurrent Vitest workers for the matcher latency check · 1 file(s): `vitest.config.mts`
- `214fba8` · 16 Dec, 10:42 pm IST · Utkarsh Singh Yadav · FD-040 FD-042 FD-054: start at drill header and vary sample response positions · 3 file(s): `scripts/ui-smoke.mjs`, `static/main-ui`
- `69fef46` · 16 Dec, 07:58 pm IST · Utkarsh Singh Yadav · FD-042 FD-050 FD-051: protect active attempts, flag duplicate drafts and stop narrow score wraps · 5 file(s): `scripts/ui-smoke.mjs`, `static/main-ui`
- `c0ba52e` · 16 Dec, 05:50 pm IST · Utkarsh Singh Yadav · FD-016: mark the timing-out webhook partner as degraded until recovery · 2 file(s): `src/demo`, `test/demo`
- `ad27451` · 16 Dec, 05:43 pm IST · Utkarsh Singh Yadav · FD-051 FD-052 FD-053 FD-057: make reviews, responder actions and settings work in compact views · 7 file(s): `scripts/ui-smoke.mjs`, `static/main-ui`
- `8d8d5bc` · 16 Dec, 05:39 pm IST · Utkarsh Singh Yadav · FD-040 FD-041 FD-042: align decisions, dependency states and recovery actions in the War Room · 5 file(s): `static/main-ui`
- `b0a6a99` · 16 Dec, 05:36 pm IST · Utkarsh Singh Yadav · FD-050 FD-057: give onboarding one demo entry and preserve active drills across tabs · 4 file(s): `static/main-ui`
- `3bd7225` · 15 Dec, 11:06 pm IST · Pravardhan · FD-059: verify V9 external MCP live on Rovo-free pravardhan26 (8/8 calls) · 4 file(s): `HANDOFF.md`, `docs/BLUEPRINT.md`, `docs/SETUP_NOTES.md`, `docs/STATUS.md`
- `6df6e34` · 15 Dec, 10:12 pm IST · Pravardhan · FD-005: deploy Judge dev v3.8.0 and verify live on pravardhan26 · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `83bea2c` · 15 Dec, 09:02 pm IST · Aayush Singh · handoff: Aayush wraps up 15 Dec, 280 tests green, main not deployed, next is the development deploy · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
<!-- HANDOFF-BOT:END -->
