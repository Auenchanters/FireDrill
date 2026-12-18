# HANDOFF

## 1. Status
18 Dec 2026 · Codex · FD-062 candidate `a316bd7` passed 333 tests per edition, type checking, UI builds, 16 local Forge linters, 104 browser checks, 16 accessibility scans and 13 listing checks. Judge restored locally. [Independent review and pilot checks](docs/qa/FD_062.md). No deployment or submission.

**Prior release evidence**
18 Dec 2026, ~00:36 IST · Pratun & Pravardhan · **FD-060 (`589b73a` / `2604566`) live-verified on dev `v3.10.0` & prod `v3.1.0`, both editions in `production`, live issue-panel screenshots refreshed (`b60cc39`), and `FD-007` clean-site Distribution link verified.**
- **Judge (`f3be7939-…`):** `development` **`v3.10.0`** (`one-atlas-lyot`, `one-atlas-snol`, `pravardhan26` `Up-to-date`) and **`production` `v3.1.0`** (`Runs on Atlassian` eligible, `Sharing with anyone` active for `Dec 17, 2026 17:16:17 UTC`, verified live on `chowdharyapoorv26txg` `KAN` AND via clean-site Distribution link install on `firedrill-au` Jira + Confluence `5157055e-…` with 0 `forge logs -e production` errors; live install link added to `docs/DEVPOST.md`).
- **Marketplace (`8fba85a1-…`):** **`production` `v2.1.0`** (`Runs on Atlassian` eligible, `Dec 17, 2026 17:19:38 UTC`, 0 installs, confirmed `Not sharing` / off install links).
- Both editions passed 314/314 tests, `typecheck`, `ui:build` (`verify-ui.mjs`), 13/13 listing checks and authenticated `forge lint` (0 issues, dev & prod). Judge restored locally.

## 2. Goal right now
Decide which revision to install and record. The FD-062 walkthrough and captures require a new installation or upgrade. The existing install link was verified against FD-060.
Complete the remaining two-user access & Confluence-denial checks (Satwik), `v3.1.0` external MCP re-check, Partner Portal submission (`FD-006`, Marketplace `v2.1.0`), demo video (`FD-056`), and Devpost submission (`FD-008` / `FD-009`).
The [release review](docs/qa/RELEASE_REVIEW.md) contains evidence and known limitations.

## 3. Done this session
- **18 Dec · Codex · FD-062** `d580916` adds restricted history, retirement, source checks and consistent roster calculations. `a316bd7` updates the project UI, issue panel, comment controls and opening animation. A fresh reviewer recommended an administrator-led pilot (84/100 before follow-up repairs). The local preview uses simulated data and navigation.
- **18 Dec · Codex** `35ae8dc` separates sample data, corrects score feedback and adds admin-controlled Jira comments. `268e7b6` revises Simulation, publication review, readiness and settings. `f167749` updates walkthroughs and captures. The independent reviewer scored the candidate 82/100 versus 57/100 and recommends a controlled pilot.
- **17–18 Dec · Pratun (Antigravity):** installed updated lockfiles (0 npm audit warnings), verified both Marketplace and Judge editions (314/314 tests, `typecheck`, `ui:build`, 13/13 listing checks, authenticated `forge lint` 0 issues on dev & prod), deployed Judge `development` **`v3.10.0`**, promoted Judge **`production` `v3.1.0`** and Marketplace **`production` `v2.1.0`** (`Runs on Atlassian` eligible), restored Judge locally, confirmed Distribution states (Judge `Sharing with anyone` at `17:16:17 UTC`; Marketplace `Not sharing` at `17:19:38 UTC`), verified Judge `production` `v3.1.0` live on `chowdharyapoorv26txg.atlassian.net` (`KAN`: `DRILL-101` → `100 · On-call ready`, all 4 tabs, demo drills re-seeded), refreshed live issue-panel listing screenshots (`b60cc39`: `highlight-2-issue-panel.png` 1840×900 + `-crop.png` 580×330 from `KAN-14`), and completed **FD-007** clean-site Distribution link install & first-run walkthrough on `firedrill-au.atlassian.net` (Jira + Confluence, `5157055e-…`, 0 `forge logs -e production` errors; live install link saved in `docs/DEVPOST.md`).
- **17 Dec · Pravardhan (Antigravity):** deployed `589b73a` as Judge `development` `v3.9.0` (314/314 tests, `tsc --noEmit`, `ui:build`, `forge lint -e development` 0 issues) and ran full live Jira Cloud verification across `v3.9.0`→`v3.10.0` (`0` FireDrill console errors, `0` `forge logs -e development` runtime errors):
  - `pravardhan26.atlassian.net` (`MP`, Jira dark theme): re-seeded branching demo drills (`Clear demo data` → `Load Demo Drills`, `DRILL-101..103`); verified keyboard `ArrowRight`/`ArrowLeft` tabs inside Jira iframe; played `DRILL-101` directed Blast Map arrows (0 overlap) on trap route (**`55`**, `-25` trap, `-20` MTTR, sparkline `812 -> 130`) and clean replay (**`100 · On-call ready`**, `7 min`); verified **Readiness** (`checkout-api` updated to `Dec 17`, blame-free) and **Settings** (Admin controls unlocked, `Settings saved.`).
  - **Issue Panel height & eligibility (`MP-1`, `To Do`):** clean `551×585` iframe fit with no cut-off/excess whitespace, matched `INC-204 (92%)` + `RB-checkout step 4` + 5 responders, and withheld drafting while unresolved.
  - **Reopened-source publish block & FD-060 Live Mode (`MP-2` → `DRILL-104` → `MP-3`):** drafted `DRILL-104` from resolved `MP-2` (`catalog-api`); reopening `MP-2` to `To Do` blocked Publish (`"The source must still be a resolved incident. Check it in Jira before publishing."`); moving `MP-2` back to `Done` allowed Publish; creating `MP-3` fired the privacy-safe Live Mode comment (zero source detail leakage) and `MP-3` Issue Panel matched `MP-2 (90%)` + `DRILL-104`.
  - `one-atlas-lyot.atlassian.net` (`PLAT-33510`, Jira light theme): self-match excluded, `Turn PLAT-33510 into drill` shown for resolved incident, Readiness showed live Teamwork Graph responder on `search-api` (`forge logs`: `{ issues: 2, responders: 1, errors: 0 }`).
  - Minor cosmetic UI note: initial War Room load programmatically focuses `<h2>Choose a drill</h2>` (`tabIndex=-1`), drawing a full-width focus ring in Chrome.
- **16–17 Dec · Utkarsh / Codex (`FD-060`):**
  - `c887a1e` restricted management and real-source access, bounded replay and removed details from Jira comments.
  - `4420846` improved matching, validation, drafting and score accounting.
  - `68df059` added branches, dependency arrows, unit-aware charts, batched responder lookup and local decisions.
  - `0ad292a` removed the Marketplace Confluence transport, checked page access and separated preview assets.
  - `44359bb` refreshed submission materials and listing captures. A fresh reviewer tested this candidate.
  - `2604566` addressed their findings on eligibility, panel resilience, setup and matcher speed.

## 4. In progress
The last deployments predate FD-061 and FD-062. The team promoted both editions to `production` (**Judge `v3.1.0`**, **Marketplace `v2.1.0`**), live issue-panel screenshots are refreshed (`b60cc39`), and **FD-007** clean-site Distribution link install & walkthrough passed on `firedrill-au.atlassian.net` (`5157055e-…`, Jira + Confluence, 0 production errors). Remaining items: two-user permissions/concurrent-draft & Confluence linked-page denial checks (Satwik), four MCP tools re-check on `v3.1.0`, Partner Portal submission (`FD-006`), demo video (`FD-056`), and Devpost submission (`FD-008` / `FD-009`).

## 5. Next steps, in order
For FD-062, test retirement and simultaneous publication, source navigation after revocation, media playback and consistent MCP coverage for a busy service. Also verify a new site (comments off) and upgrade from v005 (previous behavior retained), comment opt-out, real vs sample results, two-user access and iframe sizing on an approved developer site. Update the live issue-panel capture and verify the distributed revision before promotion. No deployment was included in the review authorization.

**Remaining FD-060 release tasks**
1. On Judge `development` **`v3.10.0`**, run the [two-user checks](docs/qa/INCIDENT_ACCESS.md) (Satwik: non-admin member can play but cannot manage; restricted-project source & Confluence linked-page access hidden; concurrent draft save).
2. Re-verify the four MCP tools on `v3.1.0` / `v3.10.0` and review legacy records without stored page IDs.
3. Complete the Marketplace Partner Portal listing & submission (`FD-006`, Marketplace **`v2.1.0`**, keep Marketplace off install links) and save the review-ticket link.
4. Record/publish the public YouTube walkthrough of Judge **`v3.1.0`** (`FD-056`) and complete [the Devpost form](docs/DEVPOST.md) (`FD-008` / `FD-009`, install link already filled in; include Marketplace evidence only if entering that bonus).

## 6. Decisions and facts learned
- Administrator checks are mandatory on management operations. Do not merge the older optional admin branch.
- Live Mode retains threshold 60. It excludes sample matches and posts a panel prompt without source details.
- Retain the root reference files and archives per the team's prior decision. No data was migrated or deleted.
- The local preview is separate from the deployed bundle. Use `npm --prefix static/main-ui run dev` for local QA.

## 7. Waiting on a human
- Pravardhan for `FD-006` Marketplace Partner Portal listing & submission (Marketplace `v2.1.0`, save review-ticket link) and `v3.1.0` MCP re-check.
- Satwik for the two-account Jira permissions, Confluence denial and concurrent draft checks.
- Aayush for team details, video (`FD-056`) and Devpost submission (`FD-008` / `FD-009`).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords in this file or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` **`v3.10.0`** on `one-atlas-lyot`, `one-atlas-snol`, `pravardhan26` (FD-060, Rovo-free; external MCP enabled in Admin); **`production` `v3.1.0`** on `chowdharyapoorv26txg` (Jira) and `firedrill-au` (Jira + Confluence, clean Distribution link install `5157055e-…`). MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` **`production` `v2.1.0`**, 0 installs (off install links).
- Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` and `node scripts/a11y-scan.mjs` (need Playwright 1.66 and axe-core 4.14.1, where Node finds them). `node scripts/forge-lint-local.mjs` needs `@forge/lint` 6.4.2. Benchmark output: `npx vitest run test/shared/matcher-benchmark.test.ts --silent=false`.
- The handoff bot (`.github/workflows/handoff-bot.yml`) rewrites section 10 after every push to `main`; don't edit between its markers.

## 9. Usage at handoff
Session usage percentages are unavailable.

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed (Tests  333 passed (333)).
<!-- HANDOFF-BOT:START -->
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
- `88b1369` · 15 Dec, 08:48 pm IST · Aayush Singh · FD-005: smoke test waits for the Library to settle after Clear demo · 1 file(s): `scripts/ui-smoke.mjs`
- `98bd30b` · 15 Dec, 08:48 pm IST · Aayush Singh · FD-050: the app Jira serves no longer ships the sample data · 1 file(s): `static/main-ui`
<!-- HANDOFF-BOT:END -->
