# HANDOFF

## 1. Status
- **16 Dec · FD-060** Codex is working locally from e53e883 on the approved six-phase audit response. Baseline 281/281 passed. Do not deploy this revision until two-user and clean-install checks pass.
- **15 Dec 2026, ~10:15 PM IST · Pravardhan (Antigravity) deployed Judge `development` `v3.8.0` (`c8f393b`) and ran the live Jira click-through.** Authenticated `forge lint -e development` (0 issues), **280/280** tests, `typecheck`, `ui:build`, `check-listing.mjs` (13/13) all green. All 4 dev sites (`one-atlas-lyot`, `firedrill-au`, `one-atlas-snol`, `pravardhan26`) are `Up-to-date` on **`v3.8.0`** (`Runs on Atlassian` eligible). Live click-through on `pravardhan26.atlassian.net` (`MP`) passed: project page + Jira light theme, Drill Library (`DRILL-101..103`), `DRILL-101` → Debrief (`100 · On-call ready`, `MTTR 7 min`, `Runbook: RB-checkout step 4`), Save Settings (`Settings saved.`), synthetic Bug `MP-1` (`RedisTimeoutError on checkout-api`, `incident`) got 1 Live Mode comment with `"Practise it"` once in the footer + `(runbook RB-checkout step 4)` and Issue Panel match `INC-204 (86%)` + `Who knows checkout-api (2 of 5 drilled)`, **0** FireDrill console errors, **0** `forge logs -e development` errors. Two small items left from step 1: visually check/confirm Issue Panel iframe height under `@forge/bridge` 7.5 (screenshot showed clipping at ~120px) + manual arrow-key tab check, and retake `docs/listing/highlight-2-issue-panel*.png` via `node docs/listing/capture-live.mjs`.
- **15 Dec 2026, 9:00 PM IST · handed off by Aayush (Claude Code).** Last work commit `9827c56` (plus the bot's log commit). **Tests green:** 280/280 and `typecheck` on both editions (`judge`, `marketplace`), UI build, listing check 13/13, `npm audit` 0/0. GitHub Actions CI green on `9827c56`.
- **Checked locally on today's `main`:** UI smoke `scripts/ui-smoke.mjs` 28/28 (5 runs in a row); accessibility `scripts/a11y-scan.mjs` 14/14 screens, 0 violations (light and dark); Forge's 16 client-side linters on every source file (`scripts/forge-lint-local.mjs`, no login): **Judge 0 errors, Marketplace 1** (section 6).
- **Live state:** Judge `development` **`v3.8.0`** (`c8f393b`, Pravardhan, 15 Dec), Judge `production` `v3.0.0`, Marketplace `production` `v2.0.0`.
- **Pravardhan (15 Dec, V9 / FD-059 CLOSED):** On Rovo-free `pravardhan26.atlassian.net` (`development` **`v3.8.0`**, no Rovo/Rovo Dev in `Atlassian apps`, `Active Rovo users: 0`), enabled "Expose tools to MCP-compatible apps" in Admin without a Rovo license and verified live over OAuth 2.1 Streamable HTTP (`2025-03-26`, `mcp-remote` auth): `tools/list` returned only the 4 read-only tools (`*_development`) and **8/8 live calls passed** (`5/5` `match-past-incident` → `INC-204` 86% with `DRILL-101` & `(runbook RB-checkout step 4)`, `get-verified-runbook` → `RB-checkout step 4`, `find-service-responders` & `get-service-readiness` → `2 of 5 drilled`). Recorded in `docs/SETUP_NOTES.md` section 3 and `docs/BLUEPRINT.md` V9/V13.
- **Admins only (old branch 3) is ready on branch `claude/firedrill-admin-guard`**, on top of today's `main`: 284/284 both editions, smoke 28/28, a11y clean. Not merged (team decision, step 2).
- **Root reference files** (`AUDIT.md`, `FORGE_CHECKS.md`, `build/`, `patches/`, the bundle, ...) stay: team decision 15 Dec. Don't delete or edit them.

## How to pick up (teammates and their Claude sessions, local or cloud)
1. `git pull` on `main`, then `npm ci` and `npm ci --prefix static/main-ui`.
2. In Claude Code run `/pickup` (reads this file, `AGENTS.md`, `docs/STATUS.md`), or read them yourself in that order.
3. Take the first open item in section 5 that names you, claim it in `docs/STATUS.md`, and finish with `/handoff`.
4. A session without an Atlassian login can do code, tests, typecheck, UI build, docs and `scripts/forge-lint-local.mjs`; `forge lint`, deploys and dev-site checks need Forge access.

## 2. Goal right now
Deploy today's `main` to Judge `development` and check it live before the **Wed 16 Dec** review, then the remaining live checks and production before the **Fri 18 Dec** Marketplace submission and feature freeze (BLUEPRINT section 1: the minimum winning version must be live and correct).

## 3. Done this session (Aayush, 15 Dec; started from a check of the code against the v1.2 blueprint)
- `edf0f21` FD-036 Live Mode comments say "Practise it" once. `bf2cb86` FD-030 fix line reads `(runbook RB-checkout step 4)`. `b066cda` FD-053 panel hint names the label and issue type from Settings.
- `1438ddc`, `ceb2a49` FD-050 keyboard tabs and 0 axe violations (new `scripts/a11y-scan.mjs`). `dfed95a` removed unused `@atlaskit/tokens`. `98bd30b` the app Jira serves no longer ships the sample data (`localPreview.ts` loads on demand; main chunk 234 → 201 KB).
- `c498ba6` FD-014 and `887ce9d` FD-036 the missing must-pass tests. `f3431ca` FD-020 matcher benchmark ([docs/qa/MATCHER_BENCHMARK.md](docs/qa/MATCHER_BENCHMARK.md)). `bb30108` FD-015 named the reserved drill range.
- `96f1889` BLUEPRINT matches the code. `114cffb` README/DEVPOST counts and `docs/qa/UI_SMOKE.md`. `88b1369` smoke test no longer flaky after Clear demo.
- `bab9852` FD-006 `scripts/forge-lint-local.mjs` + [docs/SETUP_NOTES.md](docs/SETUP_NOTES.md) section 8.
- Reviewed Apoorv's audit/dependency commits (`1a8b31c`, `3bf9d7b`, `05984b3`): no problems; H1, H2, L1 are covered by `test/integration/judge-path.test.mjs`. Judge-facing docs checked for stale facts: none.
- Branch `claude/firedrill-admin-guard`: `a64c678` (Apoorv's patch, authored as Claude) + `0b0933a` counts.

## 4. In progress
- Nothing half done. All work is on `main` or the Admins only branch.
- Open from before: FD-059 production promotion (Rovo-free external MCP verified live 15 Dec), FD-025/FD-033 two-user check, FD-006/FD-007 Marketplace submission and clean-site test.

## 5. Next steps, in order
1. **Remaining from step 1 (`v3.8.0` deployed & clicked through on `pravardhan26`):** Confirm Issue Panel iframe height under `@forge/bridge` 7.5 (in one capture it appeared clipped at ~120px — check whether it auto-resizes or needs a bridge/CSS fix), test arrow-key tab navigation manually inside Jira, and retake `docs/listing/highlight-2-issue-panel*.png` with `node docs/listing/capture-live.mjs` (for the updated `(runbook RB-checkout step 4)` wording).
2. **Team, Wed 16 Dec review:** (a) Live Mode default threshold: 60 reaches about 40% of repeat outages, 50 about 90%, no wrong comments in either (BLUEPRINT section 10 says 60). (b) Admins only: if yes, open a PR from `claude/firedrill-admin-guard`, merge, deploy to `development`, test with one admin and one non-admin (non-admin sees the banner, Publish/Save/demo buttons disabled, server refuses). It changes a contract (`SettingsMap.adminOnly`, `canManage`). (c) The Marketplace lint finding (section 6), only if a `forge lint` or deploy ever blocks on it.
3. **Satwik (FD-025 / FD-033):** two-user check with [docs/qa/INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on Judge `development`. Record build, A/B results, keys and IDs in `docs/STATUS.md`.
4. ~~**Pravardhan or Apoorv (FD-059):** external MCP on Rovo-free `pravardhan26`~~ — **DONE 15 Dec (Pravardhan, `v3.8.0`):** 8/8 live calls passed (`5/5` `INC-204` at 86%, `RB-checkout step 4`, `2/5` drilled), recorded in `SETUP_NOTES.md` section 3 & `BLUEPRINT.md` V9.
5. **Production (after 1–3 pass and the team approves):** deploy Judge to `production`, `npm run deploy:marketplace`, then `npm run build:judge`. Pratun upgrades team sites and runs the FD-005 smoke test. Keep the Marketplace app off install links.
6. **Dates:** Wed 16 Dec review (cut order if needed: Confluence → Live Mode → Readiness). Fri 18 Dec FD-006 Marketplace submission + feature freeze. Sat 19 Dec FD-007 clean-site test. Sun 20 Dec FD-009 early Devpost. Mon 21–Tue 22 Dec FD-056 video, FD-008 final Devpost (internal deadline Tue 22 Dec 8 PM IST).

## 6. Decisions and facts learned
- **Marketplace lint finding:** `src/services/confluence.ts` calls Confluence search (needs `search:confluence`), a scope the Marketplace edition leaves out. The call never runs there (`isJudgeEdition()` returns first) and Marketplace `v2.0.0` shipped with it, but Forge's scope linter reports 1 error when it reads the file. Options if it ever blocks: a build step that stubs `confluence.ts` for Marketplace, or ask Atlassian. SETUP_NOTES section 8.
- **`@forge/lint`'s `lint()` skips our TypeScript files:** it keeps only files listed in tsconfig's `include`, and ours lists folders. `forge lint` may do the same, so run `scripts/forge-lint-local.mjs` too. The scope check works from a normal internet connection.
- **Matcher benchmark:** 19/19 top-1, 0 false matches at the defaults, ~35 ms over 1,000 incidents; the threshold is the only open question (step 2a).
- Audit: H1, H2, L1, L2, M2 fixed on `main`; M1 is the Admins only branch; M3 cleared with the npm overrides; L3 in `SECURITY.md` ([docs/AUDIT-2026-12-15.md](docs/AUDIT-2026-12-15.md)). Drop an override when a newer `@forge/*` release raises that package itself.
- From earlier sessions (still true): FD-059 removed the paid Rovo agent and skill (`v3.6.0` → `v3.7.0`); Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7; V1–V15 verified; `firedrill-privacy-report` is live on both environments. The repo's BLUEPRINT (14 Dec) replaces the v1.2 copy that still lists Rovo.

## 7. Waiting on a human
- **Aayush:** steps 2a–2c at the Wed 16 Dec review; Devpost `TODO`s in `docs/DEVPOST.md` (full names and Devpost accounts, prize split in writing, 4 swag names; install link, video and review ticket once they exist). Aayush's machine has no Forge login.
- **Pravardhan or Pratun:** remaining step 1 visual/screenshot check (`highlight-2-issue-panel*.png`) and step 5 (production after team go-ahead).
- **Satwik:** step 3 (two-user `FD-025`/`FD-033`). *(Step 4 external MCP without Rovo is DONE.)*

## 8. Environment notes
- **Public repo:** never write personal emails, tokens or passwords in this file or anywhere else.
- Judge app `f3be7939-4a5e-4b32-a692-a221f60ea409`: `development` **`v3.8.0`** on `one-atlas-lyot`, `firedrill-au`, `one-atlas-snol`, `pravardhan26` (Rovo-free; demo drills; external MCP enabled in Admin); `production` `v3.0.0` on `chowdharyapoorv26txg`. MCP URL `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`. Marketplace app `8fba85a1-...` `production` `v2.0.0`, 0 installs.
- Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash: it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Local UI checks: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>` and `node scripts/a11y-scan.mjs` (need Playwright 1.65 for Chromium 1255, and axe-core, where Node finds them). `node scripts/forge-lint-local.mjs` needs `@forge/lint` 6.4.2. Benchmark output: `npx vitest run test/shared/matcher-benchmark.test.ts --silent=false`.
- The handoff bot (`.github/workflows/handoff-bot.yml`) rewrites section 10 after every push to `main`; don't edit between its markers.

## 9. Usage at handoff
Aayush / Claude Code: 5-hour 72%, weekly 11%.

## 10. Commit log (auto-updated on every push to main; newest first)
Don't edit between the markers by hand; the handoff bot rewrites it. Last run: tests passed ().
<!-- HANDOFF-BOT:START -->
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
