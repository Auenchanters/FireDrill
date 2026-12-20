# HANDOFF

## 1. Status
18 Dec 2026, ~20:55 IST · Pratun · **FD-062 (`1c485fe` / `a316bd7`) live-verified on dev `v3.11.0` & promoted to `production` on both editions (**Judge `v3.2.0`**, **Marketplace `v2.2.0`**), with live issue-panel screenshots refreshed and `FEATURE FREEZE` ready.**
- **Judge (`f3be7939-…`):** `development` **`v3.11.0`** (`one-atlas-lyot`, `one-atlas-snol`, `pravardhan26` `Up-to-date`; verified live on `one-atlas-snol` `PLAT` with 0 errors) and **`production` `v3.2.0`** (`Runs on Atlassian` eligible, `Sharing with anyone` active for `Dec 18, 2026 15:04:01 UTC`, Jira + Confluence, verified live on `firedrill-au` `KAN` `5157055e-…` + `chowdharyapoorv26txg` `KAN-14` with 0 `forge logs -e production` errors; same signed Distribution link confirmed in `docs/DEVPOST.md`).
- **Marketplace (`8fba85a1-…`):** **`production` `v2.2.0`** (`Runs on Atlassian` eligible, `Dec 18, 2026 15:05:09 UTC`, 0 installs, confirmed `Not sharing` / off install links).
- Both editions passed 333/333 tests, `typecheck`, `ui:build` (`verify-ui.mjs`), 13/13 listing checks, and authenticated `forge lint` (0 issues, dev & prod). Judge restored locally.

## 2. Goal right now
Hold **feature freeze** on FD-062 (`v3.2.0` Judge / `v2.2.0` Marketplace) and finish the remaining submission items: Partner Portal submission (`FD-006`, Marketplace `v2.2.0`), two-user access & Confluence-denial checks (Satwik), `v3.2.0` external MCP re-check, demo video (`FD-056`, recording `v3.2.0`), and Devpost submission (`FD-008` / `FD-009`).
Evidence docs: [FD-062](docs/qa/FD_062.md), [FD-061](docs/qa/ENTERPRISE_REVIEW.md), [FD-060](docs/qa/RELEASE_REVIEW.md).

## 3. Done this session
- **18 Dec evening · Pratun (Antigravity):** verified both editions of FD-062 (`1c485fe`: 333/333 tests, `typecheck`, `ui:build`, 13/13 listing checks, authenticated `forge lint` 0 issues on dev & prod), deployed Judge **`development` `v3.11.0`**, and live-verified all FD-062 features on `one-atlas-snol.atlassian.net` (`PLAT`: `fireflies.webm` HTTP 206 with 0 CSP errors, **FireDrill** nav title, `DRILL-101` → `100 · Score target met` in `7 min`, Settings `v006` upgrade retention `Post automatic Jira comments · On`, Readiness `85+ / 90 days` + live Teamwork Graph `{ issues: 1, responders: 1, errors: 0 }`, `PLAT-33510` sample isolation, and `PLAT-33512` → `DRILL-105` Issue Panel draft + inline preview + `Open PLAT-33512 in Jira` via `router.open` + Publication review → Publish → `Retire DRILL-105`, 0 errors). Then promoted **Judge `production` `v3.2.0`** (`15:04:01 UTC`) and **Marketplace `production` `v2.2.0`** (`15:05:09 UTC`, `Not sharing`), restored Judge locally, verified `v3.2.0` live on `firedrill-au.atlassian.net` (`KAN`: `fireflies.webm` HTTP 206, Settings `v006`, Readiness, `KAN-3` → `DRILL-104` publish → `KAN-4` live match `100/100` + `Start related drill`, 0 `forge logs -e production` errors), and recaptured live `highlight-2-issue-panel.png` (`1840×900`) + `-crop.png` (`580×330`) from `KAN-4`.
- **18 Dec · Codex · FD-062 / FD-061 (`35ae8dc..20eb4e7`):** separated sample guidance, added opt-in automatic comments (`v006`), redesigned Simulation/Library/Readiness/Settings, added drill retirement & source navigation (`retireDrill`, `resolveSource`), unified Readiness & MCP rosters, and added the 3D firefly intro (333 tests, 104 browser checks, 16 axe scans).
- **17–18 Dec · Pratun & Pravardhan:** verified FD-060 live (`v3.9.0`→`v3.10.0` dev, `v3.1.0` prod), completed `FD-007` clean-site Distribution link install on `firedrill-au.atlassian.net` (`5157055e-…`, Jira + Confluence), and added Prateek N (`@N_Prateek`) to `docs/DEVPOST.md`.

## 4. In progress
Both editions are promoted to `production` on **FD-062** (**Judge `v3.2.0`**, **Marketplace `v2.2.0`**), all listing captures match `v3.2.0` (including live `highlight-2-issue-panel*.png`), and `docs/DEVPOST.md` is aligned with `v3.2.0`. Remaining items: two-user permissions/concurrent-draft & Confluence linked-page denial checks (Satwik), four MCP tools re-check on `v3.2.0`, Partner Portal submission (`FD-006`, Marketplace `v2.2.0`), demo video (`FD-056`), and Devpost submission (`FD-008` / `FD-009`).

## 5. Next steps, in order
**Feature freeze:** do not push further product/UI rewrites to `main` unless a live submission check finds a blocker.
1. Complete the Marketplace Partner Portal listing & submission (`FD-006`, Marketplace **`v2.2.0`**, keep Marketplace off install links) using `docs/LISTING.md` + `docs/listing/` and save the review-ticket link.
2. Run the [two-user checks](docs/qa/INCIDENT_ACCESS.md) on Judge `development` **`v3.11.0`** (Satwik: non-admin member can play but cannot manage/retire; restricted-project source, `resolveSource` links & Confluence page denial hidden; concurrent draft save).
3. Re-verify the four MCP tools on `v3.2.0` / `v3.11.0` (consistent coverage with Jira Readiness) and confirm clean fresh-site install defaults (`Post automatic Jira comments · Off`) if another fresh site is tested.
4. Record/publish the public YouTube walkthrough of Judge **`v3.2.0`** (`FD-056`) and complete [the Devpost form](docs/DEVPOST.md) (`FD-008` / `FD-009`, install link already filled in; include Marketplace evidence only if entering that bonus).

## 6. Decisions and facts learned
- Administrator checks are mandatory on management operations (including `retireDrill`).
- Live Mode retains threshold 60 (`40 / 60 / 90` presets), excludes sample matches, posts a panel prompt without source details, starts off on fresh installs, and retains enabled on upgrades from `v005`.
- Retain the root reference files and archives per the team's prior decision. No data was migrated or deleted.
- The local preview is separate from the deployed bundle. Use `npm --prefix static/main-ui run dev` for local QA.

## 7. Waiting on a human
- Pravardhan for `FD-006` Marketplace Partner Portal listing & submission (Marketplace **`v2.2.0`**, save review-ticket link) and `v3.2.0` MCP re-check.
- Satwik for the two-account Jira permissions, Confluence denial and concurrent draft checks.
- Aayush for remaining team Devpost handles, video (`FD-056`, recording **`v3.2.0`**) and Devpost submission (`FD-008` / `FD-009`).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords in this file or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` **`v3.11.0`** on `one-atlas-lyot`, `one-atlas-snol`, `pravardhan26` (FD-062, Rovo-free; external MCP enabled in Admin); **`production` `v3.2.0`** (`Dec 18, 2026 15:04:01 UTC`) on `chowdharyapoorv26txg` (Jira) and `firedrill-au` (Jira + Confluence, clean Distribution link install `5157055e-…`). MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` **`production` `v2.2.0`** (`Dec 18, 2026 15:05:09 UTC`), 0 installs (`Not sharing` / off install links).
- Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` and `node scripts/a11y-scan.mjs`. `node scripts/forge-lint-local.mjs` needs `@forge/lint` 6.4.2.
- The handoff bot (`.github/workflows/handoff-bot.yml`) rewrites section 10 after every push to `main`; don't edit between its markers.

## 9. Usage at handoff
Session usage percentages are unavailable.

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed (Tests  333 passed (333)).
<!-- HANDOFF-BOT:START -->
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
- `9827c56` · 15 Dec, 08:57 pm IST · Aayush Singh · handoff: Forge linters run on every file, Marketplace Confluence finding for the team · 1 file(s): `HANDOFF.md`
- `bab9852` · 15 Dec, 08:57 pm IST · Aayush Singh · FD-006: run Forge's linters on every source file without a login · 2 file(s): `docs/SETUP_NOTES.md`, `scripts/forge-lint-local.mjs`
- `8e7c3d7` · 15 Dec, 08:49 pm IST · Aayush Singh · handoff: audit commits reviewed, sample data out of the Jira bundle, Admins only ready on a branch · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
<!-- HANDOFF-BOT:END -->
