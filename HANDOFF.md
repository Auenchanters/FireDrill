 # HANDOFF
 
## 1. Status
- **15 Dec 2026 · Pravardhan (Antigravity) handoff update (on top of Apoorv's `5a10c6b`):** Installed Judge `development` `v3.7.0` on Rovo-free site **`pravardhan26.atlassian.net`** (`Atlassian apps` 6/6 with no Rovo/Rovo Dev, no `Ask Rovo` button, `Active Rovo users: 0`), loaded demo drills (`DRILL-101..103`), and verified **Atlassian Admin allowed enabling `Expose tools to MCP-compatible apps` without requiring a Rovo entitlement** (persisted as `Enabled`). Only the OAuth 2.1 external MCP tool call (`match-past-incident`, etc.) remains to finish the `V9` / `FD-059` without-Rovo check.
- **15 Dec 2026, 6:46 PM IST · handed off by Apoorv (Claude Duet).** Today's work is **on `main`**, committed straight to `main` by Apoorv instead of through the 3 branches: `1a8b31c` "commit part A", `3bf9d7b` "commit was just too much", `05984b3` "Enhance CI workflow YML" (checked on GitHub at 6:46 PM IST).
- **Code on `main` = branch 2 (`claude/firedrill-forge-bridge-7`) exactly:** audit fixes + `@forge/bridge` 7.5 + the npm overrides, and CI for both editions plus the UI build. Checked file by file against the tested branch.
- **Not on GitHub:** no `claude/*` branches exist on the remote (only `main`). Branch 3 (`claude/firedrill-admin-guard`, optional Admins only setting) is not merged and not pushed; it lives in the delivery zip's bundle and `patches/admin-guard/`.
- **Reference files at the repo root (kept on purpose, team decision 15 Dec):** `AUDIT.md`, `FORGE_CHECKS.md`, `HOW_TO_PUSH.md`, `MD_FILES.md`, `PR_DRAFT.md`, `PR_DRAFT_forge-bridge-7.md`, `README.txt`, `UPGRADE_NOTES.md`, `PULLED_AT.md`, `build/` (a snapshot of the 15 Dec built UI and manifests for both editions), `firedrill-all-branches.bundle` (all 3 branches) and `patches/` (audit, forge-bridge-7, admin-guard). They are for reference and don't affect the build: `npm run build:*` writes the root `manifest.yml` and `src/services/edition.generated.ts`, not `build/`, and the UI builds to `static/main-ui/dist`. Don't delete or edit them; `MD_FILES.md` says what each Markdown file is for. `HOW_TO_PUSH.md` describes the old branch plan and is superseded by this file.
- **Tests: green** on the same code (branch 2), from a fresh clone, both editions (`judge`, `marketplace`): 276/276, `typecheck`, UI `tsc`, `npm run ui:build`, `node scripts/check-listing.mjs` (13/13), `npm audit` **0 / 0**. Not yet confirmed by GitHub Actions on `main`: check the Actions tab for `05984b3`.
- **Forge lint without a login (both editions):** Forge CLI 16.1.0's linters (`@forge/lint` 6.4.2) run directly: 15 of 16 with 0 errors and 0 warnings. The scope linter could not run (needs developer.atlassian.com).
- **Not done (needs an Atlassian login):** full `forge lint`, any deploy, any click-through on a dev site. Nothing from today is deployed. Live state is unchanged: Judge `development` `v3.7.0` (Pravardhan, 14 Dec), Judge `production` `v3.0.0`, Marketplace `production` `v2.0.0`.
- **Not run:** `scripts/ui-smoke.mjs` (Playwright's Chromium couldn't be downloaded in the build environment).
 
## How to pick up (teammates and their Claude sessions, local or cloud)
1. `git pull` on `main` (should be at `05984b3` or later), then `npm ci` and `npm ci --prefix static/main-ui`.
2. In Claude Code run `/pickup` (reads this file, `AGENTS.md`, `docs/STATUS.md`), or read them yourself in that order.
3. Take the first open item in section 5 that names you, claim it in `docs/STATUS.md`, work on a branch, open a PR into `main`, and finish with `/handoff` to rewrite this file.
4. A cloud session without an Atlassian login can do code, tests, typecheck, UI build and docs; `forge lint`, deploys and dev-site checks need a teammate with Forge access (section 7).
 
## 2. Goal right now
Get today's `main` (`05984b3`) linted and deployed to Judge `development` before the **Wed 16 Dec** review, then finish the remaining live checks and promote to production before the **Fri 18 Dec** Marketplace submission and feature freeze (BLUEPRINT section 1: the minimum winning version must be live and correct).
 
## 3. Done this session, now on `main` (ticket FD-059, full report in [docs/AUDIT-2026-12-15.md](docs/AUDIT-2026-12-15.md))
Audit fixes (were branch 1; hashes below are from the branch, the same changes landed in `1a8b31c`/`3bf9d7b`):
- `b14318f` `PULLED_AT.md`: exact pull point of `main`.
- `09fb282` `src/services/db.ts`: an unreadable drill row is logged and skipped instead of breaking the Library (L1).
- `cd2455b` `src/resolvers/index.ts`, `static/main-ui/src/lib/{api,localPreview}.ts`, `DrillLibrary.tsx`: `publishDrill` runs `validateScenario` on the server and returns `{ ok, errors? }` (H1); `finishAttempt` only saves attempts on published drills, so draft previews no longer count as practice (H2).
- `334324e` `.github/workflows/ci.yml`: CI runs tests + typecheck on both editions and builds the UI (M2).
- `fcb0cd6` audit report. `d7e37de` `src/shared/validate.ts`: drill IDs valid up to 10 digits (L2).
- `f361259` 33 new tests (settings, context, not-found, every validator shape rule). `39a5e34` README/DEVPOST counts → 276.
 
Dependencies (were branch 2, now on `main`):
- "upgrade @forge/bridge to 7.5 in the UI": `@forge/bridge` 5.17.0 → 7.5.0 in `static/main-ui`; one cast in `lib/api.ts` (since bridge 6 `invoke` is typed `T | { body, metadata }`; the wrapped shape only comes back when a metadata argument is passed, and we never pass one).
- "clear every npm audit warning with pinned patched versions": npm `overrides` in both `package.json` files pin patched `css-what`, `glob`, `minimatch`, `encoding-sniffer` (+ UI: `prosemirror-view`, `linkify-it`): `npm audit` 0, `npm ci` prints no warnings. `vitest.config.mts` hides Node's `node:sqlite` experimental warning in tests. The built UI is byte-for-byte the same as before the overrides.
 
Optional, NOT on `main` (branch 3, in the delivery zip only):
- "optional Admins only setting": **Admins only** setting (M1): when on, only Jira admins (`/rest/api/3/mypermissions?permissions=ADMINISTER`, fails closed) can publish, change settings or load/clear demo data. Off by default. Adds `SettingsMap.adminOnly` and `canManage` on `getSettings`/`getContextInfo` (contract change: needs team agreement).
 
## 4. In progress
- Nothing half done in code. `main` holds the work.
- From before this session (unchanged): FD-059 live items (external MCP without Rovo, production promotion), FD-025/FD-033 two-user check, FD-006/FD-007 Marketplace submission and clean-site test.
 
## 5. Next steps, in order
0. **Apoorv:** check GitHub Actions is green on `main` (`05984b3`) for both editions and the `ui` job.
1. **Reviewer (anyone but Apoorv):** review today's commits on `main` after the fact. Check: `publishDrill` now returns `{ ok, errors? }` (additive), draft previews no longer write attempts, `@forge/bridge` 7.5 cast in `lib/api.ts`, npm `overrides` in both `package.json` files.
2. **Whoever deploys next (Pravardhan or Pratun), on `main`:** `npm ci && npm ci --prefix static/main-ui`, `npm run build:judge`, `npm run ui:build`, `forge lint` (must be 0 issues, includes the scope check), `npm run deploy:judge` to `development`. Then on a dev site: project page + issue panel load, Library loads, play `DRILL-101` to the debrief, save Settings, Jira theme applies, publish a broken draft and see the errors, 0 console errors, 0 `forge logs` errors. If all pass, mark V8 re-verified on bridge 7 (BLUEPRINT section 30). If the bridge 7 UI fails, revert only the two dependency changes (`static/main-ui/package*.json`, `lib/api.ts` cast, both `overrides` blocks) and keep the audit fixes.
3. **Team, Wed 16 Dec review:** decide on Admins only (branch 3, not on GitHub). If yes: apply `patches/admin-guard/0001-*.patch` from the delivery zip onto `main` on a new branch, open a PR, merge, deploy to `development`, test with one admin and one non-admin account (non-admin sees the banner, Publish/Save/demo buttons disabled, server refuses).
4. **Satwik (FD-025 / FD-033):** two-user check with [docs/qa/INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on Judge `development` (`v3.7.0` or newer). Record build, A/B results, keys and IDs in `docs/STATUS.md`.
5. **Apoorv (FD-059):** external MCP (`match-past-incident` from Claude Code) on a site without a Rovo entitlement. Record in `docs/SETUP_NOTES.md` section 3 and BLUEPRINT section 30.
6. **Production (after 2–5 pass and the team approves):** deploy Judge to `production`, `npm run deploy:marketplace`, then `npm run build:judge` to restore Judge locally. Pratun upgrades team sites and runs the FD-005 smoke test. Keep the Marketplace app off install links.
7. **Dates:** Wed 16 Dec review (cut order if needed: Confluence → Live Mode → Readiness). Fri 18 Dec FD-006 Marketplace submission + feature freeze. Sat 19 Dec FD-007 clean-site test. Sun 20 Dec FD-009 early Devpost. Mon 21–Tue 22 Dec FD-056 video, FD-008 final Devpost (internal deadline Tue 22 Dec 8 PM IST).
 
## 6. Decisions and facts learned
- Audit findings and fixes: H1, H2, L1, L2, M2 fixed (on `main`); M1 (no admin role) is branch 3 (not merged); M3 (advisories) cleared with the overrides; L3 documented in `SECURITY.md`. Details and evidence in the audit doc.
- `@forge/bridge` 7.5.0 alone does **not** clear `npm audit`: it still pulls a vulnerable `prosemirror-view` through `@atlaskit/adf-schema`. The overrides do. None of the flagged packages reach the built UI; in the root they are only used by `@forge/manifest`'s validators (`@forge/api` only imports its types at runtime).
- Some overrides cross a major version the parent doesn't declare (`css-what` 8, `linkify-it` 6, `encoding-sniffer` 1). When a future `@forge/*` release raises these itself, drop the matching override.
- `forge lint` in CLI 16.1.0 needs a login even for local checks.
- Jira `mypermissions` needs `read:jira-work` (already in the manifest), so branch 3 adds no scope.
- From earlier sessions (still true): FD-059 removed the paid Rovo agent and skill, deployed as minor versions (`v3.6.0` → `v3.7.0`); external MCP without a Rovo entitlement is unverified. Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7. V1–V15 verified. `firedrill-privacy-report` trigger is live on both environments.
 
## 7. Waiting on a human
- **Apoorv:** confirmed Actions is green on `main`; external MCP without-Rovo check.
**[aayush](https://github.com/aayushsinghtech)** deceides   Admins only decision (branch 3) at the Wed 16 Dec review, then does forge lint` + `development` deploy + click-through of `main` (step 2); production release and FD-006 submission.
 - **next teammates** FD-025 / FD-033 two-user check and Devpost `TODO`s in `docs/DEVPOST.md` (install link after prod promote, video link, Marketplace review ticket, team names/handles, CI test count: now 276, prize split in writing, 4 swag names).
 
## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords in this file or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` `v3.7.0` on `one-atlas-lyot`, `firedrill-au`, `one-atlas-snol`, `pravardhan26` (Rovo-free; demo drills loaded; external MCP enabled in Admin); `production` `v3.0.0` on `chowdharyapoorv26txg`. MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.0.0`, 0 installs.
- Fresh clone: `npm ci` and `npm ci --prefix static/main-ui`. If your clone is older than `1a8b31c`, run both again after `git pull` (the lockfiles changed). Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI smoke: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` (needs Playwright with Chromium). Listing capture: `node docs/listing/capture.mjs --only app`.
- `npm audit` should stay at 0 on `main`; if a new advisory appears, prefer a newer `@forge/*` release over another override.

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed ().
<!-- HANDOFF-BOT:START -->
- `23c62ad` · 15 Dec, 07:59 pm IST · Pravardhan · FD-059: handoff, Rovo-free pravardhan26 MCP enabled in Admin on dev v3.7.0 · 2 file(s): `HANDOFF.md`, `docs/STATUS.md`
- `3e09fab` · 15 Dec, 07:33 pm IST · Apoorv  Chowdhary · Rename update-handoff.js to update-handoff.mjs · 1 file(s): `scripts/update-handoff.mjs`
<!-- HANDOFF-BOT:END -->
