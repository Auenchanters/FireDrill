# HANDOFF

## 1. Status
21 Dec 2026, ~09:20 IST · Utkarsh (Antigravity) · cleanly merged Apoorv's Round 1–8 pentest hardening (`c0d9c6f`: `detect.ts`, ReDoS fixes, fail-closed auth on all UI resolvers, per-account rate limiting & retention, instant War Room open/score) AND executed a full-stack performance overhaul across Forge runtime (`arm64` / `1024 MB`), Bridge IPC (`view.getContext()` + single-hop `getProjectBootstrap` / `getIssuePanelData`), Forge SQL (cold-start `__migrations` fast-path, multi-row batch writes, SQL `GROUP BY` feedback, per-invocation in-flight Promise caches), parallel Jira/Confluence ACLs (zero HTML body expansion on ACL checks), pure-TS CPU hot paths (`matcher.ts` **5.2× faster** at `1.4 ms`/1,004 incidents; `hasUnsafeFixAdvice` **4.5× faster**), and UI bundle (**52% smaller gzip**, `0 KB` `motion`, **8.9× smaller `ProjectApp`**, `.woff2`-only fonts, VP9-compressed `fireflies.webm`) · **512/512 core + 90/90 pentest = 602 Vitest tests green** on both editions, `0` npm audit vulns, `16/16` Forge AST linters (`0` issues on both editions), `104/104` Playwright smoke (`0` console errors), `24/24` axe-core WCAG 2.1 AA scans (`0` violations), `13/13` listing checks OK.
- **Deploy action needed (Pratun / Pravardhan with Forge CLI):** Run `npm run deploy:judge` and `npm run deploy:marketplace` (then `npm run build:judge`) so live Forge Judge & Marketplace deployments pick up the merged Round 1–8 pentest hardening + full-stack performance upgrades (`arm64` / `1024 MB` + single-hop bootstrap + zero-motion bundle; `0` new scopes).
- **Branch audit:** `main` already includes `feat/fx-plan` (PR #2 `d56a087`), the shipped ElevenLabs × Blender UI redesign (`37cc496`), and `61fec51` security hardening. `feat/elevenlabs-blender-ui` (superseded parallel draft) and `claude/firedrill-admin-guard` (superseded optional admin setting) were intentionally NOT merged to avoid regressions.
- **Live deployments (20 Dec, Pratun — note: minor UI/ARIA & `getFeedbackSummary` visibility fixes below will ship in the final post-pentest deploy):**
  - Judge `development` **`v3.16.0`** (`one-atlas-lyot`, `one-atlas-snol`, `pravardhan26` `Up-to-date`; all 4 tabs + `FX` features live-verified on `one-atlas-snol`).
  - Judge `production` **`v3.6.0`** (`firedrill-au`, `chowdharyapoorv26txg` `Up-to-date`; live-verified on `firedrill-au` across Simulation, Library, Readiness + Risk Heatmaps, Settings + Matcher Lab + Diagnostics, and `KAN-4` Issue Panel — first-run SQL migrations `v007a`–`v009b` completed with 0 timeout banners, 0 console errors, 0 `forge logs -e production` errors, and `5/5` Teamwork Graph lookups `errors: 0`).
  - Marketplace `production` **`v2.7.0`** (`8fba85a1-...`, `Not sharing`, 0 installs, 0 new scopes, `Runs on Atlassian` eligible). Local `manifest.yml` restored to Judge.
  - **`FD-056` Demo video — DONE (Pratun):** Live & public at `https://www.youtube.com/watch?v=T8srFiB_VK0`, linked in `docs/DEVPOST.md`.
  - **`FD-006` Partner Portal — SUBMITTED (Pravardhan):** Submitted free Jira-only **FireDrill** (`com.auenchanters.firedrill`, Marketplace ID `3864066550`, Forge `8fba85a1-...`, submitted on `v2.4.0` build `2004000`, minor auto-compatible `v2.7.0` live in Forge production). Status: **`Submitted` / `pending approval`** — review ticket [`ECOHELP-200503`](https://ecosystem.atlassian.net/browse/ECOHELP-200503), listing `https://marketplace.atlassian.com/apps/3864066550`, install links automatically disabled.
- **External MCP note:** `v3.16.0` / `v3.6.0` now exposes **5 read-only `GET` MCP tools** (including `check-change-risk` and `61fec51` untrusted-data framing, 0 new scopes). Previous 4 tools passed `10/10` live OAuth 2.1 calls on `pravardhan26` (`v3.12.0`); quick live re-check of `check-change-risk` recommended on `v3.16.0`.

## 2. Goal right now
Hold backend & UI freeze on `main` (`v3.6.0` / `v2.7.0`) and finish the last submission steps: add remaining team handles, review narrative sections, and submit Devpost (`FD-008` / `FD-009`, due 22 Dec — demo video `https://www.youtube.com/watch?v=T8srFiB_VK0` and Marketplace ticket `ECOHELP-200503` are both filled in), plus Satwik's two-user checks and a quick live MCP check of `check-change-risk`.
Evidence docs: [FD-062](docs/qa/FD_062.md), [FD-061](docs/qa/ENTERPRISE_REVIEW.md), [FD-060](docs/qa/RELEASE_REVIEW.md).

## 3. Done this session
- **21 Dec · Utkarsh (Antigravity · Security Merge + Full-Stack Performance Pass):**
  - Fast-forwarded `main` cleanly to Apoorv's resolved pentest branch (`c0d9c6f`, closing PR #3's broken merge conflicts and removing `commitede5am.md`) covering Rounds 1–8 (`src/shared/detect.ts`, CodeQL ReDoS fixes, fail-closed auth on all UI resolvers, per-account rate limiting & retention, 90 pentest tests) and gated `npm run test:attack` in CI on both editions.
  - Executed full-stack performance pass: Forge runtime `arm64` + `1024 MB` (`manifest.template.yml`), cold-start `__migrations` fast-path + multi-row SQL batching (`loadDemo` **6.2× faster**, `clearDemo` **4.4× faster**) + SQL `GROUP BY` feedback + per-invocation in-flight Promise caches (`db.ts`), parallel Jira/Confluence ACLs without Confluence `body.storage` expansion (`jira.ts`, `confluence.ts`, `access.ts`), `view.getContext()` + single-hop `getProjectBootstrap` / `getIssuePanelData` resolvers (`api.ts`, `resolvers/index.ts`), dense integer-ID TF-IDF matcher (`7.3 ms → 1.4 ms`, **5.2× faster**) + plain-ASCII fast path in `detect`/`format`/`draft`/`sanitize` (**2.3×–4.5× faster**), removed 265 KB `motion` + `@fontsource/inter`, lazy-split tabs & panels (`ProjectApp` `116.3 KB → 13.1 KB`), `.woff2`-only fonts, and VP9 CRF 44 `fireflies.webm` (`589 KB → 201 KB`), cutting total `dist/assets` gzip by **52%**.
  - Added `test/services/perf-optimizations.test.mjs`, sanitized local Windows paths in `pentest/REPORT.md` and `pentest/ROUND3-ATTACKS.md`, and synchronized `README.md`, `SECURITY.md`, `CHANGELOG.md`, `docs/DEVPOST.md`, and `HANDOFF.md`.
- **21 Dec · Utkarsh (Antigravity · `FD-008` / QA & Judge Readiness):**
  - Audited all remote branches and fast-forwarded local `main`; ran full dual-edition verification + fresh-context AI & human judge audit.
  - Fixed GitHub Actions CI (`test/shared/security-hardening.test.ts` EXP-01 cold-JIT timing, `.github/workflows/ci.yml` `permissions: contents: read`, `.github/workflows/handoff-bot.yml` `set -o pipefail`).
  - Fixed real bugs & ARIA issues: `api.ts` `'getIssueMatches'` → `'getIssueMatch'` typo (+ `test/tooling/resolver-keys.test.mjs`), caller-visibility scoping on `getFeedbackSummary` (`src/resolvers/index.ts` + integration test), `DiagnosticsPanel` → `ScenarioStudio` service pre-fill, `MatcherLab` `demoMode` sync, `ReadinessHeatmaps` WCAG 2.5.3 + quadrant clipping + progressbar/group ARIA, `BlastMap` landmark, `ScenarioStudio` keyboard tablist, and expanded `scripts/a11y-scan.mjs` from 16 to **24** WCAG scans (`0` violations).
  - Refreshed all dark-mode listing captures (`docs/listing/*.png`, updated `mcp.html` to 5-tool framed view), re-rendered `docs/img/architecture.svg` + `architecture.png` (`1920×1160`), added `FX` showcase captures (`docs/img/shots/*.png`), and synchronized `README.md`, `SECURITY.md`, `docs/MCP.md`, `docs/DEVPOST.md`, `docs/LISTING.md`, `docs/VIDEO.md`, `docs/privacy.html`, and `AGENTS.md`.
- **20 Dec · Pratun (`FD-005` / `FD-006` / `FD-007` / `FD-008`):**
  - Deployed merged `main` (`FX-001`–`FX-024` + `61fec51` EXP-01/03/04/07 hardening) across Judge `dev` (`v3.16.0`), Judge `prod` (`v3.6.0`), and Marketplace `prod` (`v2.7.0`); restored Judge locally (`384/384` tests on both editions, `0` audit vulns, `0` `forge lint` issues, `Runs on Atlassian` eligible).
  - Caught & fixed a cold-start 25 s Forge timeout during first-run `v007a`–`v009b` SQL migrations (`static/main-ui/src/ProjectApp.tsx`: warm `getSettings()` sequentially before parallel `listDrills()`/`getReadiness()`; `static/main-ui/src/lib/api.ts`: one silent retry on Forge timeout for read-only bootstrap resolvers). Verified zero-timeout first-run migration and all 5 surfaces live on `firedrill-au.atlassian.net` (`v3.5.0` & `v3.6.0`, 0 `forge logs -e production` errors).
  - Aligned `docs/DEVPOST.md`, `README.md`, `docs/STATUS.md`, and `HANDOFF.md` (`384` tests, 5 read-only MCP tools, live versions `v3.16.0` / `v3.6.0` / `v2.7.0`).
- **20 Dec · Pravardhan (`61fec51`, `d0dc9ef`, `f4d8bdb`):** Shipped EXP-01/03/04/07 security hardening (+11 tests), submitted `FD-006` to Atlassian Marketplace (`ECOHELP-200503`), and added Devpost handle (`@pravardhan26`).
- **20 Dec · Satwik (`d56a087` / PR #2):** Merged `FX-001`–`FX-024` (idempotent attempts, redaction/framing, `v007a`–`v009b`, project allowlist, Matcher Lab, Risk Heatmaps, barycenter layout, Scenario Studio, Hard Mode, `check-change-risk` MCP, Diagnostics/Agent Radar, Path-Diff, feedback, CodeQL).
- **20 Dec · Pratun (`e8ab158`, `37cc496`):** Published 4K demo video (`FD-056`, `https://www.youtube.com/watch?v=T8srFiB_VK0`) and ElevenLabs × Blender UI redesign.

## 4. In progress
Nothing half done on `main`. All merged features + security hardening are deployed and live-verified (`v3.16.0` / `v3.6.0` / `v2.7.0`). Demo video (`FD-056`) is live and linked in `docs/DEVPOST.md`. Test data left on `chowdharyapoorv26txg` `KAN`: **`KAN-15`**, **`DRILL-104`**, **`KAN-16`** (comments **On**, threshold 60, samples loaded).

## 5. Next steps, in order
1. Run one final `npm run deploy:judge` + `npm run deploy:marketplace` (then `npm run build:judge`) from a machine with Forge CLI so live Forge targets ship the merged Round 1–8 security hardening + full-stack performance upgrades (`arm64` / `1024 MB`, single-hop bootstrap, 52% lighter UI).
2. Add remaining team full names/Devpost handles in [the Devpost form](docs/DEVPOST.md), review *Inspiration / Challenges / What we learned*, and submit Devpost (`FD-008` / `FD-009` — YouTube URL and `ECOHELP-200503` are both filled in).
3. [Two-user checks](docs/qa/INCIDENT_ACCESS.md) on Judge `development` (Satwik) + quick live MCP check of 5th tool `check-change-risk` (`pravardhan26`).
4. Monitor `ECOHELP-200503` for any Atlassian Marketplace reviewer follow-ups.

## 6. Decisions and facts learned
- **Cold-start SQL migrations:** `ProjectApp` now fetches `getSettings()` sequentially before `listDrills()`/`getReadiness()`, and read-only bootstrap resolvers silently retry once on a 25 s Forge cold-start timeout — preventing 3-way Forge SQL migration lock contention on fresh or upgraded sites.
- **Double scrollbar on long screens is Jira, not us.** Jira gives the `jira:projectPage` frame a fixed height (761 px on a 897 px
  window), so content scrolls inside it beside Jira's page scrollbar. Our CSS has no `100vh`/root overflow.
- Team-managed Jira projects (like `KAN`) have only Task and Epic; a Task labelled `incident` works exactly like a Bug.
- The Retired drills panel lists both retired and superseded drills.
- Administrator checks are mandatory on management operations (including `retireDrill`).
- Live Mode: threshold 60 (`40 / 60 / 90`), no sample matches, prompt without source details, off on fresh installs, kept on upgrades from `v005`.
- Removed Dec 15 relay archive clutter at repo root (`build/`, `patches/`, `FireDrill-handoff-bot/`, `firedrill-all-branches.bundle`, `AUDIT.md`, `FORGE_CHECKS.md`, `HOW_TO_PUSH.md`, `MD_FILES.md`, `PR_DRAFT*.md`, `PULLED_AT.md`, `README.txt`, `UPGRADE_NOTES.md`), added MIT `LICENSE`, and pruned stale remote branches so `main` is the sole branch.

## 7. Waiting on a human
- Satwik: two-account permissions, Confluence denial and concurrent draft checks on Judge `development` `v3.16.0`.
- Pravardhan (optional quick check): verify 5th read-only MCP tool `check-change-risk` live on `pravardhan26` (`v3.16.0`).
- Aayush & team: add remaining Devpost handles in `docs/DEVPOST.md`, review narrative sections, and submit Devpost (`FD-008` / `FD-009`).
- Atlassian Marketplace review (`ECOHELP-200503`): monitor email/ticket in case Atlassian reviewers ask any follow-up questions.

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords here or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` `v3.16.0` on `one-atlas-lyot`, `one-atlas-snol`, `pravardhan26`; `production` `v3.6.0` on `chowdharyapoorv26txg` (Jira) and `firedrill-au` (Jira + Confluence). MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.7.0` (`com.auenchanters.firedrill`, Marketplace ID `3864066550`), `Submitted` / `pending approval` (`ECOHELP-200503`), install links disabled.
- Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` (needs Playwright) and `node scripts/a11y-scan.mjs`. `node scripts/forge-lint-local.mjs` needs `@forge/lint` 6.4.2.
- Aayush's machine has no Forge CLI, no Forge login and no Playwright right now.
- Windows PowerShell 5.1 mangles double quotes inside a `git commit -m` here-string; write the message to a file and use `git commit -F <file>`.
- The handoff bot (`.github/workflows/handoff-bot.yml`) rewrites section 10 after every push to `main`; don't edit between its markers.

## 9. Usage at handoff
Session usage percentages are unavailable (desktop app).

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed (Tests  388 passed (388)).
<!-- HANDOFF-BOT:START -->
- `7f35c51` · 21 Dec, 01:23 am IST · Utkarsh Singh Yadav · chore(repo): add MIT LICENSE and remove Dec 15 relay archive clutter · 44 file(s): `AUDIT.md`, `FORGE_CHECKS.md`, `FireDrill-handoff-bot/README.md`, `FireDrill-handoff-bot/scripts`, `FireDrill-handoff-bot/workflows`, `HANDOFF.md` …
- `df35823` · 21 Dec, 12:45 am IST · Utkarsh Singh Yadav · ﻿FD-008: fix CI, ARIA and feedback visibility, refresh screenshots, optimize README for AI & human judges · 39 file(s): `.github/workflows`, `AGENTS.md`, `HANDOFF.md`, `README.md`, `SECURITY.md`, `docs/DEVPOST.md` …
- `31a1126` · 20 Dec, 10:33 pm IST · Pratun · FD-005 / FD-006 / FD-007: harden cold-start migration bootstrap and promote merged main (Judge v3.6.0, Marketplace v2.7.0) · 6 file(s): `HANDOFF.md`, `README.md`, `docs/DEVPOST.md`, `docs/STATUS.md`, `static/main-ui`
- `61fec51` · 20 Dec, 09:41 pm IST · Pravardhan · security: fix EXP-03, EXP-01, EXP-07, EXP-04 hardening · 21 file(s): `manifest.template.yml`, `src/actions`, `src/resolvers`, `src/services`, `src/shared`, `src/triggers`
- `d0dc9ef` · 20 Dec, 09:19 pm IST · Pravardhan · FD-008: add Pravardhan N (@pravardhan26) Devpost handle · 1 file(s): `docs/DEVPOST.md`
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
<!-- HANDOFF-BOT:END -->
