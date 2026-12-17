# HANDOFF

## 1. Status
17 Dec 2026, ~22:36 IST · Pratun (Antigravity) · **Judge `development` `v3.10.0` deployed (`589b73a` / `FD-060` at `2604566`).** Both editions (`marketplace` and `judge`) passed 314/314 tests, `typecheck`, `ui:build` (`verify-ui.mjs`), 13/13 listing checks and authenticated `forge lint -e development` (0 issues; Judge restored locally). All 4 dev sites (`one-atlas-lyot`, `firedrill-au`, `pravardhan26`, `one-atlas-snol`) are `Up-to-date` on v3 (`v3.10.0`, `Runs on Atlassian` eligible). Production stays on Judge `v3.0.0` and Marketplace `v2.0.0` until live dev checks pass and the team approves promotion. Live Jira verification on `v3.10.0` remains open.

## 2. Goal right now
Verify the release candidate on a free Jira developer site before production or recording.
The [release review](docs/qa/RELEASE_REVIEW.md) contains evidence and known limitations.

## 3. Done this session
- **17 Dec · Pratun (Antigravity):** installed updated lockfiles (0 npm audit warnings in root + UI), verified both Marketplace and Judge editions (314/314 tests, `typecheck`, `ui:build`, 13/13 listing checks, authenticated `forge lint -e development` 0 issues), restored Judge locally, and deployed Judge `development` **`v3.10.0`** (`Runs on Atlassian` eligible; all 4 dev sites `Up-to-date` on v3).
- **16–17 Dec · Utkarsh / Codex (`FD-060`):**
  - `c887a1e` restricted management and real-source access, bounded replay and removed details from Jira comments.
  - `4420846` improved matching, validation, drafting and score accounting.
  - `68df059` added branches, dependency arrows, unit-aware charts, batched responder lookup and local decisions.
  - `0ad292a` removed the Marketplace Confluence transport, checked page access and separated preview assets.
  - `44359bb` refreshed submission materials and listing captures. A fresh reviewer tested this candidate.
  - `2604566` addressed their findings on eligibility, panel resilience, setup and matcher speed.

## 4. In progress
Judge `development` **`v3.10.0`** is live and ready for authenticated Jira checks. Live click-through verification on `v3.10.0` (two-user permissions, reopened-source publish block, panel height, keyboard tabs, Graph, linked-page access, MCP tools, refreshed live panel capture) remains open. Older screenshots and logs are historical.

## 5. Next steps, in order
1. On upgraded Judge `development` **`v3.10.0`**, run the [two-user checks](docs/qa/INCIDENT_ACCESS.md) with synthetic incidents and verify a reopened source cannot publish.
2. Check the panel height and keyboard tabs in Jira, then test Graph, linked-page access and the four MCP tools.
   Refresh the live issue-panel listing image and MCP example. Review legacy records without stored page IDs.
3. With team approval, promote the editions separately. Keep Marketplace off install links. Restore Judge locally.
4. Test a fresh installation using the Judge distribution link. Record a public YouTube walkthrough of the same build.
   Complete [the Devpost form](docs/DEVPOST.md) and include Marketplace evidence only if entering that bonus.

## 6. Decisions and facts learned
- Administrator checks are mandatory on management operations. Do not merge the older optional admin branch.
- Live Mode retains threshold 60. It excludes sample matches and posts a panel prompt without source details.
- Retain the root reference files and archives per the team's prior decision. No data was migrated or deleted.
- The local preview is separate from the deployed bundle. Use `npm --prefix static/main-ui run dev` for local QA.

## 7. Waiting on a human
- Pravardhan or Pratun for the authenticated developer-site verification, live captures and team-approved promotion.
- Satwik for the two-account Jira permissions and concurrent draft checks.
- Aayush for team details, install link, video and submission. No production deployment or submission is authorized here.

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords in this file or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` **`v3.10.0`** on `one-atlas-lyot`, `firedrill-au`, `one-atlas-snol`, `pravardhan26` (FD-060 candidate, Rovo-free; external MCP enabled in Admin); `production` `v3.0.0` on `chowdharyapoorv26txg`. MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.0.0`, 0 installs.
- Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` and `node scripts/a11y-scan.mjs` (need Playwright 1.66 and axe-core 4.14.1, where Node finds them). `node scripts/forge-lint-local.mjs` needs `@forge/lint` 6.4.2. Benchmark output: `npx vitest run test/shared/matcher-benchmark.test.ts --silent=false`.
- The handoff bot (`.github/workflows/handoff-bot.yml`) rewrites section 10 after every push to `main`; don't edit between its markers.

## 9. Usage at handoff
Session usage percentages are unavailable.

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed (Tests  314 passed (314)).
<!-- HANDOFF-BOT:START -->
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
- `c911182` · 15 Dec, 07:17 pm IST · Aayush Singh · handoff: 12 commits after the blueprint comparison, 280 tests, a11y and smoke clean, not deployed · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `114cffb` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-005: record 280 tests, the benchmark, 28/28 smoke and 14/14 accessibility · 3 file(s): `README.md`, `docs/DEVPOST.md`, `docs/qa`
- `96f1889` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-059: bring the blueprint in line with the code · 1 file(s): `docs/BLUEPRINT.md`
- `bb30108` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-015: name the drill numbers reserved for the sample drills · 1 file(s): `src/services`
- `dfed95a` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-050: drop the unused @atlaskit/tokens package · 3 file(s): `AGENTS.md`, `static/main-ui`
- `f3431ca` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-020: matcher benchmark with realistic errors, lookalikes and 1,000 incidents · 2 file(s): `docs/qa`, `test/shared`
- `887ce9d` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-036: test the Live Mode threshold with a 40-59 match · 1 file(s): `test/triggers`
- `c498ba6` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-014: test the validator's upper limits, 7 nodes and 5 choices · 1 file(s): `test/shared`
- `ceb2a49` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-050: no accessibility violations on any screen (axe, light and dark) · 4 file(s): `scripts/a11y-scan.mjs`, `static/main-ui`
- `1438ddc` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-050: tabs work with the keyboard and label their panel · 2 file(s): `scripts/ui-smoke.mjs`, `static/main-ui`
- `b066cda` · 15 Dec, 07:16 pm IST · Aayush Singh · FD-053: issue panel hint names the label and issue type set in Settings · 1 file(s): `static/main-ui`
- `bf2cb86` · 15 Dec, 07:15 pm IST · Aayush Singh · FD-030: name the runbook in the verified fix line · 3 file(s): `src/shared`, `static/main-ui`, `test/shared`
- `edf0f21` · 15 Dec, 07:15 pm IST · Aayush Singh · FD-036: Live Mode comment says "Practise it" once, in the footer · 2 file(s): `src/shared`, `test/shared`
- `23c62ad` · 15 Dec, 07:59 pm IST · Pravardhan · FD-059: handoff, Rovo-free pravardhan26 MCP enabled in Admin on dev v3.7.0 · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `3e09fab` · 15 Dec, 07:33 pm IST · Apoorv  Chowdhary · Rename update-handoff.js to update-handoff.mjs · 1 file(s): `scripts/update-handoff.mjs`
<!-- HANDOFF-BOT:END -->
