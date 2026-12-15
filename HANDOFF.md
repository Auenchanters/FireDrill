 # HANDOFF
 
## 1. Status
- **15 Dec 2026, ~9:45 PM IST · Aayush (Claude Code).** `main` at the `FD-006` lint commit (section 3). **Tests green:** 280/280 and typecheck on both editions, UI build, listing check 13/13, `npm audit` 0/0, smoke 28/28 (5 runs in a row), accessibility 14/14 screens. **Forge linters on every file, no login: Judge 0 errors; Marketplace 1 (section 6).**
- **15 Dec 2026 · Pravardhan (Antigravity) handoff update (on top of Apoorv's `5a10c6b`):** Installed Judge `development` `v3.7.0` on Rovo-free site **`pravardhan26.atlassian.net`** (`Atlassian apps` 6/6 with no Rovo/Rovo Dev, no `Ask Rovo` button, `Active Rovo users: 0`), loaded demo drills (`DRILL-101..103`), and verified **Atlassian Admin allowed enabling `Expose tools to MCP-compatible apps` without requiring a Rovo entitlement** (persisted as `Enabled`). Only the OAuth 2.1 external MCP tool call (`match-past-incident`, etc.) remains to finish the `V9` / `FD-059` without-Rovo check.
- **Checked locally on today's code (bridge 7.5):** UI smoke `scripts/ui-smoke.mjs` **28/28**; accessibility `scripts/a11y-scan.mjs` **14/14 screens, 0 violations** (light and dark); both generated manifests pass `@forge/manifest`'s full validation (the local copy, 13.10, doesn't know `app.rovo`, which CLI 16.1.0 accepts, so that block was left out of the check).
- **Still not deployed.** Live state unchanged: Judge `development` `v3.7.0`, Judge `production` `v3.0.0`, Marketplace `production` `v2.0.0`. Aayush's machine has no Forge CLI or login.
- Today's audit fixes, `@forge/bridge` 7.5 and the npm overrides are on `main`. **Branch 3 (Admins only) is now ready as branch `claude/firedrill-admin-guard`** (patch applied on today's `main`, 284/284 both editions, smoke 28/28, a11y clean); not merged. **The root reference files (`AUDIT.md`, `build/`, `patches/`, the bundle, ...) stay, team decision 15 Dec.**

## How to pick up (teammates and their Claude sessions, local or cloud)
1. `git pull` on `main` (should be at `05984b3` or later), then `npm ci` and `npm ci --prefix static/main-ui`.
2. In Claude Code run `/pickup` (reads this file, `AGENTS.md`, `docs/STATUS.md`), or read them yourself in that order.
3. Take the first open item in section 5 that names you, claim it in `docs/STATUS.md`, work on a branch, open a PR into `main`, and finish with `/handoff` to rewrite this file.
4. A cloud session without an Atlassian login can do code, tests, typecheck, UI build and docs; `forge lint`, deploys and dev-site checks need a teammate with Forge access (section 7).
 
## 2. Goal right now
Get `main` linted and deployed to Judge `development` before the **Wed 16 Dec** review, then the remaining live checks and production before the **Fri 18 Dec** Marketplace submission and feature freeze (BLUEPRINT section 1).

## 3. Done this session (Aayush, 15 Dec, after comparing the code with the original v1.2 blueprint)
- `edf0f21` FD-036: Live Mode comments named the drill twice ("Practise it" in body and footer); now once, at the end.
- `bf2cb86` FD-030: fix line says `(runbook RB-checkout step 4)` (section 13 template) in matches, MCP and the panel.
- `b066cda` FD-053: the panel hint on a non-incident names the label and issue type from Settings, not always `incident`.
- `1438ddc` FD-050: tabs work with arrow keys/Home/End, tabpanel inside `<main>`; smoke check 28.
- `ceb2a49` FD-050: new `scripts/a11y-scan.mjs` (axe-core); fixed log timestamp contrast (4.1 → 5.2:1), Readiness empty header, issue panel landmark/heading.
- `c498ba6` FD-014 and `887ce9d` FD-036: the missing must-pass tests (validator upper limits; Live Mode threshold with a 40-59 match).
- `f3431ca` FD-020: matcher benchmark, results in [docs/qa/MATCHER_BENCHMARK.md](docs/qa/MATCHER_BENCHMARK.md).
- `dfed95a` FD-050: removed unused `@atlaskit/tokens` (no import anywhere). `bb30108` FD-015: named the reserved sample drill range.
- `96f1889` FD-059: BLUEPRINT matches the code (ID regex, previews save no attempt, `publishDrill` errors, tokens not Atlaskit, V3/V5/V6/V8 historical).
- `114cffb` FD-005: README results and counts, DEVPOST counts, `docs/qa/UI_SMOKE.md`.
- Later (Aayush): `98bd30b` FD-050 the app Jira serves no longer ships the sample data (`localPreview.ts` loads on demand outside Jira; main chunk 234 → 201 KB). `88b1369` FD-005 smoke test waits for the Library to settle after Clear demo (was flaky under delay).
- Review of today's audit/dependency commits (step 1 of the old list): **no problems found**. H1 (publish validates), H2 (previews store no attempt) and L1 (bad row skipped) are covered by `test/integration/judge-path.test.mjs`; removing either fix fails it.
- Later still (Aayush): new `scripts/forge-lint-local.mjs` runs Forge's 16 client-side linters (scope check included) on every `src` file without a login; `@forge/lint`'s own `lint()` skips our `.ts` files because tsconfig's `include` lists folders. Results in [docs/SETUP_NOTES.md](docs/SETUP_NOTES.md) section 8. Judge-facing docs checked for stale facts: none.
- Earlier today (Apoorv): audit fixes H1, H2, L1, L2, M2, bridge 7.5, overrides, CI for both editions; details in [docs/AUDIT-2026-12-15.md](docs/AUDIT-2026-12-15.md).

## 4. In progress
- Nothing half done in code. `main` holds the work.
- From before this session (unchanged): FD-059 live items (external MCP without Rovo, production promotion), FD-025/FD-033 two-user check, FD-006/FD-007 Marketplace submission and clean-site test.
 
## 5. Next steps, in order
1. **Done (Aayush, 15 Dec):** review of today's commits on `main`; nothing to fix (section 3).
2. **Whoever deploys next (Pravardhan or Pratun), on `main`:** `npm ci && npm ci --prefix static/main-ui`, `npm run build:judge`, `npm run ui:build`, `forge lint` (must be 0 issues, includes the scope check; also `node scripts/forge-lint-local.mjs`, see section 6), `npm run deploy:judge` to `development`. Then on a dev site: project page + issue panel load, Library loads, play `DRILL-101` to the debrief, save Settings, Jira theme applies, publish a broken draft and see the errors, 0 console errors, 0 `forge logs` errors. Also check one Live Mode comment says "Practise it" once and the tabs work with arrow keys. If all pass, mark V8 re-verified on bridge 7 (BLUEPRINT section 30). If the bridge 7 UI fails, revert only the two dependency changes (`static/main-ui/package*.json`, `lib/api.ts` cast, both `overrides` blocks) and keep the audit fixes. After the deploy, retake `docs/listing/highlight-2-issue-panel*.png` (`node docs/listing/capture-live.mjs`): the fix line now reads `(runbook RB-checkout step 4)`.
3. **Team, Wed 16 Dec review:** decide the Live Mode default threshold (benchmark: 60 reaches about 40% of repeats, 50 about 90%, no wrong comments in either; BLUEPRINT section 10 says 60). Decide on Admins only: it's ready on branch `claude/firedrill-admin-guard` (Apoorv's patch, authored as Claude, plus a count update). If yes: open a PR from it into `main`, merge, deploy to `development`, test with one admin and one non-admin account (non-admin sees the banner, Publish/Save/demo buttons disabled, server refuses). It changes a contract (`SettingsMap.adminOnly`, `canManage`), hence the team decision.
4. **Satwik (FD-025 / FD-033):** two-user check with [docs/qa/INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on Judge `development` (`v3.7.0` or newer). Record build, A/B results, keys and IDs in `docs/STATUS.md`.
5. **Apoorv (FD-059):** external MCP (`match-past-incident` from Claude Code) on a site without a Rovo entitlement. Record in `docs/SETUP_NOTES.md` section 3 and BLUEPRINT section 30.
6. **Production (after 2–5 pass and the team approves):** deploy Judge to `production`, `npm run deploy:marketplace`, then `npm run build:judge` to restore Judge locally. Pratun upgrades team sites and runs the FD-005 smoke test. Keep the Marketplace app off install links.
7. **Dates:** Wed 16 Dec review (cut order if needed: Confluence → Live Mode → Readiness). Fri 18 Dec FD-006 Marketplace submission + feature freeze. Sat 19 Dec FD-007 clean-site test. Sun 20 Dec FD-009 early Devpost. Mon 21–Tue 22 Dec FD-056 video, FD-008 final Devpost (internal deadline Tue 22 Dec 8 PM IST).
 
## 6. Decisions and facts learned
- **Marketplace lint finding (15 Dec):** `src/services/confluence.ts` calls Confluence search, which needs `search:confluence`; the Marketplace edition leaves Confluence scopes out. The call is skipped at runtime (`isJudgeEdition()`), and Marketplace `v2.0.0` deployed with it, but a `forge lint` that reads our files reports 1 error. Team decides if it ever blocks: a build step that stubs `confluence.ts` for Marketplace, or ask Atlassian. Details: SETUP_NOTES section 8.
- Audit findings and fixes: H1, H2, L1, L2, M2 fixed (on `main`); M1 (no admin role) is branch 3 (not merged); M3 (advisories) cleared with the overrides; L3 documented in `SECURITY.md`. Details and evidence in the audit doc.
- `@forge/bridge` 7.5.0 alone does **not** clear `npm audit`: it still pulls a vulnerable `prosemirror-view` through `@atlaskit/adf-schema`. The overrides do. None of the flagged packages reach the built UI; in the root they are only used by `@forge/manifest`'s validators (`@forge/api` only imports its types at runtime).
- Some overrides cross a major version the parent doesn't declare (`css-what` 8, `linkify-it` 6, `encoding-sniffer` 1). When a future `@forge/*` release raises these itself, drop the matching override.
- `forge lint` in CLI 16.1.0 needs a login even for local checks.
- Jira `mypermissions` needs `read:jira-work` (already in the manifest), so branch 3 adds no scope.
- From earlier sessions (still true): FD-059 removed the paid Rovo agent and skill, deployed as minor versions (`v3.6.0` → `v3.7.0`); external MCP without a Rovo entitlement is unverified. Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7. V1–V15 verified. `firedrill-privacy-report` trigger is live on both environments.
 
## 7. Waiting on a human
- **Aayush:** Admins only and the Live Mode threshold at the Wed 16 Dec review; Devpost `TODO`s in `docs/DEVPOST.md` (install link, video, review ticket, names, prize split in writing, 4 swag names). Aayush has no Forge login here, so the `development` deploy (step 2) needs Aayush to log in to Forge or Pravardhan/Pratun to do it.
- **Apoorv / Pravardhan:** the external MCP tool call without Rovo on `pravardhan26` (Admin step done).
- **Satwik:** FD-025 / FD-033 two-user check.

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords in this file or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` `v3.7.0` on `one-atlas-lyot`, `firedrill-au`, `one-atlas-snol`, `pravardhan26` (Rovo-free; demo drills loaded; external MCP enabled in Admin); `production` `v3.0.0` on `chowdharyapoorv26txg`. MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.0.0`, 0 installs.
- Fresh clone: `npm ci` and `npm ci --prefix static/main-ui`. If your clone is older than `1a8b31c`, run both again after `git pull` (the lockfiles changed). Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` and `node scripts/a11y-scan.mjs`. They need Playwright (and axe-core) where Node finds them; Playwright 1.65 matches an installed Chromium 1255. The benchmark prints with `npx vitest run test/shared/matcher-benchmark.test.ts --silent=false`. Listing capture: `node docs/listing/capture.mjs --only app`.
- `npm audit` should stay at 0 on `main`; if a new advisory appears, prefer a newer `@forge/*` release over another override.

## 9. Usage at handoff
Aayush / Claude Code: 5-hour 66%, weekly 10%.

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed ().
<!-- HANDOFF-BOT:START -->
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
