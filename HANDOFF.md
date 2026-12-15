# HANDOFF

## 1. Status
- **15 Dec 2026, 6:10 PM IST · handed off by Apoorv (Claude Code).** `main` is still `167b86f` (checked 6:07 PM IST). All of today's work is on **3 branches that are not pushed or merged yet**, because the Claude GitHub App isn't installed on the Auenchanters org. Apoorv pushes them from his machine (zip / bundle / patches, see the zip's `HOW_TO_PUSH.md`).
- This handoff is the last commit of branch 1. Branches 2 and 3 are built on it and don't touch `HANDOFF.md` or `docs/STATUS.md`, so every branch carries this same text.
- **Tests: green.** From a fresh clone, on both editions (`judge`, `marketplace`):

| Branch (merge in this order) | On top of | Commits | Tests | `npm audit` |
|---|---|---|---|---|
| 1. `claude/firedrill-audit-2026-12-15` | `main` `167b86f` | 8 + this handoff | 276/276 | 9 root, 12 UI (unchanged from main) |
| 2. `claude/firedrill-forge-bridge-7` | branch 1 | +2 | 276/276 | **0 / 0** |
| 3. `claude/firedrill-admin-guard` (optional) | branch 1 | +1 | 280/280 | same as branch 1 until 2 is merged |

  All three also pass `typecheck`, UI `tsc`, `npm run ui:build` and `node scripts/check-listing.mjs` (13 blocks, 0 over limit). Merging 1, then 2, then 3 into `main` is clean (tried locally: 280/280 after all three).
- **Forge lint without a login (branch 2, both editions):** Forge CLI 16.1.0's linters (`@forge/lint` 6.4.2) were run directly: 15 of 16 linters ran with 0 errors and 0 warnings. The scope linter could not run (it downloads the scope list from developer.atlassian.com). A deliberately broken handler was caught, so the run was real.
- **Not done (needs an Atlassian login):** full `forge lint`, any deploy, any click-through on a dev site. Nothing from these branches is deployed. Live state is unchanged: Judge `development` `v3.7.0` (Pravardhan, 14 Dec), Judge `production` `v3.0.0`, Marketplace `production` `v2.0.0`.
- **Not run:** `scripts/ui-smoke.mjs` (Playwright's Chromium couldn't be downloaded in the build environment).

## 2. Goal right now
Get the 3 branches pushed, reviewed and deployed to Judge `development` before the **Wed 16 Dec** review, then finish the remaining live checks and promote to production before the **Fri 18 Dec** Marketplace submission and feature freeze (BLUEPRINT section 1: the minimum winning version must be live and correct).

## 3. Done this session (ticket FD-059, full report in [docs/AUDIT-2026-12-15.md](docs/AUDIT-2026-12-15.md))
Branch 1, audit fixes:
- `b14318f` `PULLED_AT.md`: exact pull point of `main`.
- `09fb282` `src/services/db.ts`: an unreadable drill row is logged and skipped instead of breaking the Library (L1).
- `cd2455b` `src/resolvers/index.ts`, `static/main-ui/src/lib/{api,localPreview}.ts`, `DrillLibrary.tsx`: `publishDrill` runs `validateScenario` on the server and returns `{ ok, errors? }` (H1); `finishAttempt` only saves attempts on published drills, so draft previews no longer count as practice (H2).
- `334324e` `.github/workflows/ci.yml`: CI runs tests + typecheck on both editions and builds the UI (M2).
- `fcb0cd6` audit report. `d7e37de` `src/shared/validate.ts`: drill IDs valid up to 10 digits (L2).
- `f361259` 33 new tests (settings, context, not-found, every validator shape rule). `39a5e34` README/DEVPOST counts → 276.

Branch 2, dependencies:
- "upgrade @forge/bridge to 7.5 in the UI": `@forge/bridge` 5.17.0 → 7.5.0 in `static/main-ui`; one cast in `lib/api.ts` (since bridge 6 `invoke` is typed `T | { body, metadata }`; the wrapped shape only comes back when a metadata argument is passed, and we never pass one).
- "clear every npm audit warning with pinned patched versions": npm `overrides` in both `package.json` files pin patched `css-what`, `glob`, `minimatch`, `encoding-sniffer` (+ UI: `prosemirror-view`, `linkify-it`): `npm audit` 0, `npm ci` prints no warnings. `vitest.config.mts` hides Node's `node:sqlite` experimental warning in tests. The built UI is byte-for-byte the same as before the overrides.

Branch 3, optional:
- "optional Admins only setting": **Admins only** setting (M1): when on, only Jira admins (`/rest/api/3/mypermissions?permissions=ADMINISTER`, fails closed) can publish, change settings or load/clear demo data. Off by default. Adds `SettingsMap.adminOnly` and `canManage` on `getSettings`/`getContextInfo` (contract change: needs team agreement).

## 4. In progress
- Nothing half done in code. Waiting for Apoorv to push the branches (section 7).
- From before this session (unchanged): FD-059 live items (external MCP without Rovo, production promotion), FD-025/FD-033 two-user check, FD-006/FD-007 Marketplace submission and clean-site test.

## 5. Next steps, in order
0. **Apoorv:** push branches 1 and 2 (3 only if the team wants it) and open draft PRs into `main` with the texts in the zip (`PR_DRAFT.md`, `PR_DRAFT_forge-bridge-7.md`). Never force-push `main`. If `main` moved: `git rebase --onto origin/main 167b86f claude/firedrill-audit-2026-12-15`, then rebase 2 and 3 onto the new branch 1 (`git rebase --onto <new branch 1> <old branch 1 tip> <branch>`) and rerun `npm test` on both editions.
1. **Reviewer (anyone but Apoorv):** review and merge branch 1. Check: `publishDrill` now returns `{ ok, errors? }` (additive), and draft previews no longer write attempts.
2. **Whoever deploys next (Pravardhan or Pratun), on branch 2 merged into main:** `npm ci && npm ci --prefix static/main-ui`, `npm run build:judge`, `npm run ui:build`, `forge lint` (must be 0 issues, includes the scope check), `npm run deploy:judge` to `development`. Then on a dev site: project page + issue panel load, Library loads, play `DRILL-101` to the debrief, save Settings, Jira theme applies, publish a broken draft and see the errors, 0 console errors, 0 `forge logs` errors. If all pass, merge branch 2 and mark V8 re-verified on bridge 7 (BLUEPRINT section 30). If anything fails, merge only branch 1 and leave 2 for after the freeze.
3. **Team, Wed 16 Dec review:** decide on Admins only (branch 3). If yes: merge, deploy to `development`, test with one admin and one non-admin account (non-admin sees the banner, Publish/Save/demo buttons disabled, server refuses).
4. **Satwik (FD-025 / FD-033):** two-user check with [docs/qa/INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on Judge `development` (`v3.7.0` or newer). Record build, A/B results, keys and IDs in `docs/STATUS.md`.
5. **Apoorv (FD-059):** external MCP (`match-past-incident` from Claude Code) on a site without a Rovo entitlement. Record in `docs/SETUP_NOTES.md` section 3 and BLUEPRINT section 30.
6. **Production (after 2–5 pass and the team approves):** deploy Judge to `production`, `npm run deploy:marketplace`, then `npm run build:judge` to restore Judge locally. Pratun upgrades team sites and runs the FD-005 smoke test. Keep the Marketplace app off install links.
7. **Dates:** Wed 16 Dec review (cut order if needed: Confluence → Live Mode → Readiness). Fri 18 Dec FD-006 Marketplace submission + feature freeze. Sat 19 Dec FD-007 clean-site test. Sun 20 Dec FD-009 early Devpost. Mon 21–Tue 22 Dec FD-056 video, FD-008 final Devpost (internal deadline Tue 22 Dec 8 PM IST).

## 6. Decisions and facts learned
- Audit findings and fixes: H1, H2, L1, L2, M2 fixed on branch 1; M1 (no admin role) is branch 3; M3 (advisories) cleared on branch 2; L3 documented in `SECURITY.md`. Details and evidence in the audit doc.
- `@forge/bridge` 7.5.0 alone does **not** clear `npm audit`: it still pulls a vulnerable `prosemirror-view` through `@atlaskit/adf-schema`. The overrides do. None of the flagged packages reach the built UI; in the root they are only used by `@forge/manifest`'s validators (`@forge/api` only imports its types at runtime).
- Some overrides cross a major version the parent doesn't declare (`css-what` 8, `linkify-it` 6, `encoding-sniffer` 1). When a future `@forge/*` release raises these itself, drop the matching override.
- `forge lint` in CLI 16.1.0 needs a login even for local checks.
- Jira `mypermissions` needs `read:jira-work` (already in the manifest), so branch 3 adds no scope.
- From earlier sessions (still true): FD-059 removed the paid Rovo agent and skill, deployed as minor versions (`v3.6.0` → `v3.7.0`); external MCP without a Rovo entitlement is unverified. Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7. V1–V15 verified. `firedrill-privacy-report` trigger is live on both environments.

## 7. Waiting on a human
- **Apoorv:** push the 3 branches and open the draft PRs (no GitHub access from the build environment); external MCP without-Rovo check.
- **Pravardhan / Pratun:** `forge lint` + `development` deploy + click-through of branch 2 (step 2); production release and FD-006 submission.
- **Team:** Admins only decision (branch 3) at the Wed 16 Dec review.
- **Satwik:** FD-025 / FD-033 two-user check.
- **Aayush:** Devpost `TODO`s in `docs/DEVPOST.md` (install link after prod promote, video link, Marketplace review ticket, team names/handles, CI test count: now 276, prize split in writing, 4 swag names).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords in this file or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` `v3.7.0` on `one-atlas-lyot`, `firedrill-au`, `one-atlas-snol`; `production` `v3.0.0`. MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.0.0`, 0 installs.
- Fresh clone: `npm ci` and `npm ci --prefix static/main-ui`. After pulling branch 2, run both again (the lockfiles changed). Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI smoke: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` (needs Playwright with Chromium). Listing capture: `node docs/listing/capture.mjs --only app`.
- `npm audit` should stay at 0 on branch 2; if a new advisory appears, prefer a newer `@forge/*` release over another override.

## 9. Usage at handoff
Apoorv / Claude Code (remote session): usage figures not visible from this session.
