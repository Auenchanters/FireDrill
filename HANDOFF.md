# HANDOFF

## 1. Status
20 Dec 2026, ~20:56 IST · Satwik · `feat/fx-plan` (PR #2) merged with `origin/main` (`699575b`, `FD-006` Marketplace submitted + `FD-056` demo video live) · **373/373 tests green** (34 files, both editions), `0` high/critical npm audit vulns, `104/104` Playwright smoke (`0` console errors), `16/16` axe-core WCAG scans (`0` violations), `forge lint` (`0` errors, `0` warnings across 39 files on both editions), `13/13` listing checks OK.
- **Branch note:** All `FX-001`–`FX-024` work + `origin/main` merges live strictly on **`feat/fx-plan` (PR #2)**; `main` untouched (`v3.4.0` / `v2.4.0` freeze preserved until manual PR review/merge).
- **Live deployments & submissions on `main` (20 Dec, Pratun & Pravardhan):**
  - Judge `development` **`v3.13.0`** (`one-atlas-lyot`, `one-atlas-snol`, `pravardhan26` `Up-to-date`; 0 `forge logs` errors); Judge `production` **`v3.4.0`** (`firedrill-au`, `chowdharyapoorv26txg` `Up-to-date`, 0 errors); Marketplace `production` **`v2.4.0`** (`Not sharing`, 0 installs). Local `manifest.yml` restored to Judge.
  - **`FD-056` Demo video — DONE (Pratun):** Live & public at `https://www.youtube.com/watch?v=T8srFiB_VK0`, linked in `docs/DEVPOST.md`.
  - **`FD-006` Partner Portal — SUBMITTED (Pravardhan):** Submitted free Jira-only **FireDrill** (`com.auenchanters.firedrill`, Marketplace ID `3864066550`, Forge `8fba85a1-...`, production `v2.4.0` build `2004000`, `Commercial - no charge` + standard EULA). Status: **`Submitted` / `pending approval`** — review ticket [`ECOHELP-200503`](https://ecosystem.atlassian.net/browse/ECOHELP-200503), listing `https://marketplace.atlassian.com/apps/3864066550`, install links automatically disabled.
- **FD-062 External MCP live re-check (20 Dec, Pravardhan):** Verified on `pravardhan26` (`development` `v3.12.0`): OAuth 2.1 listed 4 read-only tools and passed 10/10 live calls (`isError: false`). (PR #2 adds 5th read-only `GET` MCP tool `check-change-risk` with 0 new scopes, pending deploy if merged.)

## 2. Goal right now
Hold backend & UI freeze on `main` (`v3.4.0` / `v2.4.0`) and finish the last submission steps: add remaining team handles, review narrative sections, and submit Devpost (`FD-008` / `FD-009`, due 22 Dec — demo video `https://www.youtube.com/watch?v=T8srFiB_VK0` and Marketplace ticket `ECOHELP-200503` are both filled in), plus Satwik's two-user checks.
Evidence docs: [FD-062](docs/qa/FD_062.md), [FD-061](docs/qa/ENTERPRISE_REVIEW.md), [FD-060](docs/qa/RELEASE_REVIEW.md).

## 3. Done this session
- **20 Dec · Satwik · `feat/fx-plan` (PR #2) Phases 0–6 (`FX-001`–`FX-024`) + `origin/main` merges:**
  - Implemented `FX-001`–`FX-024`: SHA-256 idempotent `finishAttempt`, secret redaction & prompt-injection framing (`src/shared/sanitize.ts`), `-5` repeated-ineffective-diagnostic penalty, SQL secondary indexes (`v007a`–`v007e`) + telemetry (`v008`) + feedback (`v009`), per-project `commentProjectKeys` allowlist, Matcher Lab & Score X-Ray, blame-free Reliability Heatmaps, barycenter layout + transitive blast-radius inspector (`BlenderGraph.tsx`), Scenario Studio + Drills-as-Code JSON, Hard Mode mutator & Hypothesis Box, 5th read-only MCP tool `check-change-risk` (0 new scopes), Diagnostics & Agent Radar, Path-Diff + Copy Markdown debrief, feedback loop, metric deltas, Library multi-facets / War Room shortcuts (`1–4`, `r`) / Readiness CSV export, and CI `npm audit` + CodeQL.
  - Merged `origin/main` through `699575b` (ElevenLabs × Blender UI redesign, `FD-006` Marketplace submission `ECOHELP-200503`, `FD-056` live YouTube URL & Devpost updates), resolved all conflicts preserving both sides, and verified both editions (`373/373` tests, `ui:build`, `lint:forge`, `13/13` listing, `104/104` smoke, `16/16` axe-core WCAG).
- **20 Dec · Pratun (`FD-008` / `FD-056` / UI redesign):** Shipped & promoted ElevenLabs × Blender UI redesign (`v3.13.0` / `v3.4.0` / `v2.4.0`); published 4K demo video live on YouTube (`https://www.youtube.com/watch?v=T8srFiB_VK0`), updated `docs/DEVPOST.md`, and marked `FD-056` `done` in `docs/STATUS.md`.
- **20 Dec · Pravardhan (Antigravity):** Completed **`FD-006`** Marketplace Partner Portal submission (`com.auenchanters.firedrill`, `3864066550`, `ECOHELP-200503`, `Submitted` / `pending approval`, install links disabled); re-verified External MCP live over OAuth 2.1 (`10/10` calls `isError: false`, 4 read-only tools).
- **20 Dec · Pratun (`091e582`) & Aayush (`4e9d93e`, `c1ac3bc`):** Live judge-path walkthrough on `chowdharyapoorv26txg` (`v3.2.0`), 0 bugs; deployed `v3.3.0`/`v2.3.0`.

## 4. In progress
Nothing half done on `feat/fx-plan` or `main`. PR #2 (`feat/fx-plan` → `main`) is conflict-free and ready for manual team review; if merged to `main`, Forge `deploy` + `install --upgrade` (no new scopes, SQL migrations `v007a`–`v009`) and MCP re-check of `check-change-risk` are needed on a Forge-authenticated machine. Demo video (`FD-056`) is done and linked in `docs/DEVPOST.md`. Test data left on `chowdharyapoorv26txg` `KAN`: **`KAN-15`**, **`DRILL-104`**, **`KAN-16`** (comments **On**, threshold 60, samples loaded).

## 5. Next steps, in order
**Feature freeze:** no backend or manifest changes unless a live submission check finds a blocker.
1. Add remaining team full names/Devpost handles in [the Devpost form](docs/DEVPOST.md), review *Inspiration / Challenges / What we learned*, and submit Devpost (`FD-008` / `FD-009` — YouTube URL and `ECOHELP-200503` are both filled in).
2. [Two-user checks](docs/qa/INCIDENT_ACCESS.md) on Judge `development` `v3.13.0` (Satwik).
3. Monitor `ECOHELP-200503` for any Atlassian Marketplace reviewer follow-ups.

## 6. Decisions and facts learned
- **Double scrollbar on long screens is Jira, not us.** Jira gives the `jira:projectPage` frame a fixed height (761 px on a 897 px
  window), so content scrolls inside it beside Jira's page scrollbar. Our CSS has no `100vh`/root overflow.
- Team-managed Jira projects (like `KAN`) have only Task and Epic; a Task labelled `incident` works exactly like a Bug.
- The Retired drills panel lists both retired and superseded drills.
- Administrator checks are mandatory on management operations (including `retireDrill`).
- Live Mode: threshold 60 (`40 / 60 / 90`), no sample matches, prompt without source details, off on fresh installs, kept on upgrades from `v005`.
- Keep the root reference files and archives untouched.

## 7. Waiting on a human
- Satwik: two-account permissions, Confluence denial and concurrent draft checks on Judge `development` `v3.13.0`.
- Aayush & team: add remaining Devpost handles in `docs/DEVPOST.md`, review narrative sections, and submit Devpost (`FD-008` / `FD-009`).
- Atlassian Marketplace review (`ECOHELP-200503`): monitor email/ticket in case Atlassian reviewers ask any follow-up questions.

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords here or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` `v3.13.0` on `one-atlas-lyot`, `one-atlas-snol`, `pravardhan26`; `production` `v3.4.0` on `chowdharyapoorv26txg` (Jira) and `firedrill-au` (Jira + Confluence). MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.4.0` (`com.auenchanters.firedrill`, Marketplace ID `3864066550`), `Submitted` / `pending approval` (`ECOHELP-200503`), install links disabled.
- Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` (needs Playwright) and `node scripts/a11y-scan.mjs`. `node scripts/forge-lint-local.mjs` needs `@forge/lint` 6.4.2.
- Aayush's machine has no Forge CLI, no Forge login and no Playwright right now.
- Windows PowerShell 5.1 mangles double quotes inside a `git commit -m` here-string; write the message to a file and use `git commit -F <file>`.
- The handoff bot (`.github/workflows/handoff-bot.yml`) rewrites section 10 after every push to `main`; don't edit between its markers.

## 9. Usage at handoff
Session usage percentages are unavailable (desktop app).

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed (Tests  373 passed (373)).
<!-- HANDOFF-BOT:START -->
- `d375b0a` · 20 Dec, 12:03 pm IST · Satwik Kumar · FX-001..024: Phases 0-6 (hardening, Matcher Lab, heatmaps, Scenario Studio, check-change-risk MCP, diagnostics, path-diff, feedback) · 61 file(s): `.github/workflows`, `README.md`, `docs/MCP.md`, `manifest.template.yml`, `src/actions`, `src/resolvers` …
- `e8ab158` · 20 Dec, 06:52 pm IST · Pratun · FD-056: add live YouTube demo URL to Devpost and mark video done · 3 file(s): `HANDOFF.md`, `docs/DEVPOST.md`, `docs/STATUS.md`
- `20bf6db` · 20 Dec, 06:50 pm IST · Pratun · FD-008 / FD-056: align Devpost test count and roadmap, record video live on YouTube · 3 file(s): `HANDOFF.md`, `docs/DEVPOST.md`, `docs/STATUS.md`
- `f4d8bdb` · 20 Dec, 03:54 pm IST · Pravardhan · FD-006: submit FireDrill to Atlassian Marketplace (ECOHELP-200503) · 3 file(s): `HANDOFF.md`, `docs/DEVPOST.md`, `docs/STATUS.md`
- `37cc496` · 20 Dec, 12:20 pm IST · Pratun · FD-062: ship ElevenLabs x Blender UI redesign and promote (Judge v3.4.0, Marketplace v2.4.0) · 39 file(s): `HANDOFF.md`, `docs/DEVPOST.md`, `docs/STATUS.md`, `docs/listing`, `docs/qa`, `static/main-ui`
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
<!-- HANDOFF-BOT:END -->
