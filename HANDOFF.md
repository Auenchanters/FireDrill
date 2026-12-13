# HANDOFF

## 1. Status
- 13 Dec 2026, ~22:10 IST · **Apoorv / Claude Code.** Cleared every pending item this machine can do: v3 upgrade of `chowdharyapoorv26txg` + raw MCP JSON check, FSRT and OpenGrep scans (clean, section 3), FD-055 closed (team dropped the Rovo screenshot, extra 3). Privacy-report log not yet due. 188/188 tests.
- 13 Dec 2026, ~21:35 IST · **Pravardhan.** Finished all remaining P1/Pravardhan pre-freeze verification & deployment prep: proved **`FD-024` Confluence postmortem body incorporation** (`PLAT-33512` → `DRILL-105`), **`FD-025`/`FD-033` Draft Visibility Check + service inference** (`PLAT-33514` → `DRILL-107`/`DRILL-108`), **Demo Live Mode** (`PLAT-33513`) & **Rovo `INC-251` draft** (`DRILL-106`), **V7 Teamwork Graph** (`5a89163`), **V11**, **V12** & **V13** (`docs/SETUP_NOTES.md`), exported **`docs/img/architecture.png`** (`1920×1160`), deployed **Judge `dev v3.5.0` & `prod v3.0.0`** (Sharing active on `v3.0.0`), and staged **Marketplace `FireDrill for Jira` `prod v2.0.0`** (`8fba85a1-...`, 7 scopes, Runs on Atlassian eligible, verified `Not sharing`).
- Last code commit: `5a89163`; CI & GitHub Pages green on `main`.
- Tests & builds: **green on both editions** — `npm test` (**188/188** across 23 files on both Judge and Marketplace), `npm run typecheck`, `npm run ui:build`, `node scripts/check-listing.mjs` (13/13 OK), `forge lint` (**0 errors / 0 warnings** on both editions), both apps **Runs on Atlassian eligible**.
- **Existing v2 sites needing admin v3 upgrade:** `firedrill-au.atlassian.net` and `one-atlas-snol.atlassian.net` (Pratun, `development`). `chowdharyapoorv26txg.atlassian.net` (Apoorv, `production`) **upgraded to v3 on 13 Dec** (`Up-to-date`). Fresh site `one-atlas-lyot.atlassian.net` (`development`, Jira + Confluence) is on `v3.5.0` (`Up-to-date`).

## 2. Goal right now
**16 Dec "minimum winning version"** is **100% live-verified** on `one-atlas-lyot.atlassian.net` (`development v3.5.0`), both production Forge apps are deployed and Runs-on-Atlassian eligible, and both `[V7]` and `[FD-024]` are cleared in `docs/DEVPOST.md`.
Remaining before the 18 Dec Marketplace submission & 20 Dec early Devpost submission: upgrade the 2 remaining v2 sites (Pratun), verify `firedrill-privacy-report` logs after the first 24h cycle (`[PRIVACY]`), run two-user visibility + simultaneous-save checks (`FD-025`/`FD-033`), submit Marketplace listing (`FD-006`), clean-site install-link test (`FD-007`), and record video (`FD-056`).

## 3. Done this session (Pravardhan, 13 Dec)
- **Apoorv, 13 Dec (evening):** `forge install --upgrade -e production` on `chowdharyapoorv26txg.atlassian.net` (adds `report:personal-data`), `forge install list` shows v3 `Up-to-date`. Raw MCP `match-past-incident` JSON no longer lists INC-231. Issue panel on `KAN-14` renders the same on v3 as in `highlight-2-issue-panel.png` (`c9035d1`, taken on v2).
- **Apoorv, 13 Dec (night), scanners:** **OpenGrep v2.1.0** (official Windows build, SHA-256 checked) with `opengrep-rules` javascript, typescript, generic/secrets and json over `src`, `static/main-ui/src`, `scripts`, `docs/listing`, manifest and package.json: 100 results, none actionable. 84 are `jsx-not-internationalized` (no i18n); `detect-non-literal-regexp` in `confluence.ts:124` is safe because the key is checked against `^[A-Za-z][A-Za-z0-9_]*-\d+$` first; `unsafe-formatstring` only shapes our own `console.warn` text in `jira.ts`; `^` ranges are pinned by `package-lock.json`; template-string hits in the capture scripts are intentional. **FSRT v0.1.0** (Linux build, in WSL) with all scanners including `secret-logging`: 0 vulns. A canary app with an `asApp()` call from a resolver was flagged (in .js and .ts), so the clean result is real. By hand: every user-triggered `getRespondersForService` passes `allowGraph: true` (runs `asUser`); only the Live Mode trigger uses `asApp`, as `SECURITY.md` says. Downloads deleted afterwards.
- **Apoorv, 13 Dec (night):** FD-055 done (`1ab087e`): extra 3 (Rovo chat) dropped from `docs/LISTING.md`, so every listing image is ready for the Partner Portal. Privacy page rechecked against `privacyReport.ts` and `db.ts`: matches. `forge logs` 24h (prod and dev, 16:20 UTC): no `firedrill-privacy-report` line yet and no failure; dev shows the old Graph `jiraWorkItem` errors until 14:34 UTC, then only `responders: 1, errors: 0`.
- **Judge `dev v3.5.0` & `prod v3.0.0` deployed (`5a89163`, `c696fd1`):** Provisioned fresh demo site `one-atlas-lyot.atlassian.net` (Jira + Confluence + Rovo), verified 10-scope install (**V11**) & fresh-site isolation (**FD-015**), confirmed Sharing with anyone active on Judge `production v3.0.0` in Developer Console.
- **FD-004 / FD-023 (V7 proven live, `5a89163`):** Fixed `/graphql/twg` root query (`jiraWorkItem` undefined → static batch `objects(ids: [ID!]!)`), verified 5/5 live invocations logged `FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }` with scopes `read:graph:issue:jira` + `read:graph:user:atlassian`. Updated `docs/GRAPH_NOTES.md`, `docs/BLUEPRINT.md`, `docs/DEVPOST.md`.
- **FD-034 (no-demo walkthrough proven live):** Demo cleared → Bug `PLAT-33510` (`incident`, `Done`) → Rovo drafted `DRILL-104` (5/5 ticks) → Published → Played (`?` costs, `100 · On-call ready`) → follow-up `PLAT-33511` got 1 Live Mode comment (`PLAT-33510` 80%, `DRILL-104`) + Issue Panel match & `Who knows search-api (1/1)`.
- **FD-024 (Confluence runbook & linked postmortem body proven live):** `get-verified-runbook` returned `LEDGER_SYNC_PAUSE=true` / `ledger_offsets` from Confluence-only `Runbook payments-ledger` (`ENGS` `3375391`); terse Bug `PLAT-33512` linked to `Postmortem PLAT-33512` (`ENGS` `3506187`) generated Rovo draft `DRILL-105` incorporating Confluence-only services (`promo-service`, `promo-redis`, `promo-db`, `checkout-api`), metrics (`1,450 errors/min`, `98%`), trap (`Flush the promo-redis cache`), and fix (`PROMO_CACHE_STALE_WHILE_REVALIDATE=true`, `volatile-lru`). Cleared `[FD-024]` in `docs/DEVPOST.md` and marked `FD-024` done.
- **Section 25 demo smoke tests, Item #2 Step 4 & Draft Visibility Check (`FD-025`/`FD-033`):** `Load Demo Drills` × 2, `DRILL-101` `?` costs + `55` trap → `100` clean, Readiness 4/4, Rovo `INC-204` match (no `INC-231`), Rovo `Turn INC-251 into a FireDrill drill` → `DRILL-106`, Demo Live Mode (`PLAT-33513` → `INC-204`/`DRILL-101`). **Draft visibility check passed 100% live:** `PLAT-33514` (no fix/component) → draft `DRILL-107` (`INVENTORY_LOCK_ORDER=sku_asc`) absent on all 5 surfaces (`match-past-incident`, `get-incident-details`, `get-verified-runbook`, `PLAT-33515` Live Mode comment & Issue Panel); after publishing `DRILL-107`, `INVENTORY_LOCK_ORDER=sku_asc`, `DRILL-107`, & inferred service `inventory-sync` appeared on `PLAT-33516` + runbook; replacement draft `DRILL-108` (`INVENTORY_SHARD_REBALANCE=immediate`) did not leak on `PLAT-33517` + runbook (`DRILL-107` stayed paired).
- **FD-006 Marketplace staging & permissions audit:** Built & verified Marketplace edition (`FireDrill for Jira`, `8fba85a1-...`, 7 Jira-only scopes, 188/188 tests, `forge lint` 0 issues) and deployed to Forge **`production` `v2.0.0`** (Runs on Atlassian eligible; confirmed `Not sharing` / private in Developer Console). Confirmed `one-atlas-lyot.atlassian.net` has External MCP toggle (`Enable tools`) available in Atlassian Admin. Restored local `manifest.yml` to `judge`.
- **V12, V13 & Devpost assets:** Wrote `docs/SETUP_NOTES.md` (`V13`), recorded `V12` (`FD-037` skipped intentionally) & `V13` in `docs/BLUEPRINT.md`, exported `docs/img/architecture.png` (`1920×1160`) from `docs/img/architecture.svg`, verified all 13 approval items from `FireDrill-approvals.zip` are closed and CI is green.

## 4. In progress
- **FD-006 (Pravardhan + P6):** Marketplace `production v2.0.0` is deployed; remaining is filling Partner Portal listing from `docs/LISTING.md` + `docs/listing/` (all images ready), submitting by 18 Dec, and saving the review-ticket link.
- **FD-007 (Pratun, Pravardhan):** Judge `production v3.0.0` & install link are active; still need clean-site walkthrough via the install link by 19 Dec.
- **FD-025 / FD-033 (Satwik):** Two-user visibility check (can open vs cannot open) and simultaneous-save check (`4d9ef0a`).
- **Privacy scheduled trigger (`[PRIVACY]`):** Check `forge logs -e development --since 24h` after the first daily cycle for `firedrill-privacy-report: N reported, M closed`. Not run yet at 16:20 UTC 13 Dec (deploy ~14:30 UTC); check after ~15:00 UTC 14 Dec, both `-e development` and `-e production`.

## 5. Next steps, in order
**Mon 14 – Tue 15 Dec: finish remaining v3 checks**
1. Upgrade v2 sites to v3: Pratun on `firedrill-au.atlassian.net` & `one-atlas-snol.atlassian.net` (`development`). Apoorv's `chowdharyapoorv26txg.atlassian.net` (`production`) is done (13 Dec).
2. After ~15:00 UTC 14 Dec, check `[PRIVACY]` in `forge logs -e development --since 24h` and `-e production` (`firedrill-privacy-report: N reported, M closed`, no `failed`). Raw MCP JSON on v3 is done: 13 Dec, after Apoorv's upgrade, `match-past-incident` `RedisTimeoutError checkout-api` returned INC-204 (86) and INC-251 (47), no INC-231.
3. Satwik: two-user visibility & concurrent-save live checks (`FD-025`/`FD-033`).

**Wed 16 – Thu 17 Dec: review**
4. Team minimum winning version review (BLUEPRINT section 1 — all 6 items live-verified on `one-atlas-lyot.atlassian.net`).
5. ~~FD-055 extra 3~~ dropped 13 Dec (no Rovo screenshot); FD-055 done.
6. ~~FSRT & OpenGrep scanners~~ done 13 Dec, clean (section 3). Re-run only if code changes before the freeze.

**Fri 18 Dec: Marketplace submission & feature freeze 11:59 PM IST (`FD-006`)**
7. Re-deploy `npm run deploy:marketplace` only if code changed after `5a89163`, complete Marketplace listing in Partner Portal, submit, and paste the **review-ticket link** into `docs/DEVPOST.md`. Never share App ID #2 by install link.

**Sat 19 – Tue 22 Dec: install link QA, video, Devpost**
8. **FD-007 / FD-009 (19–20 Dec):** Clean-site test of the Judge `production v3.0.0` install link; early Devpost submission by **Aayush** (Representative) by 20 Dec; first video cut (`docs/VIDEO.md`).
9. **FD-056 / FD-008 (21–22 Dec):** Public YouTube video (<5:00, 1080p), final `docs/DEVPOST.md` paste, submit by **Tue 22 Dec 8:00 PM IST**. Keep both apps + install link alive until at least **3 Feb 2027**.

## 6. Decisions and facts learned
- **Teamwork Graph live schema (`5a89163`, V7):** `/graphql/twg` uses static batch `objects(ids: [ID!]!) { id data { ... on JiraWorkItem { issueId assignee { ... on AtlassianUser { accountId name } } } } }` (not `Query.jiraWorkItem`), requiring `read:graph:issue:jira` + `read:graph:user:atlassian`.
- **Assignable agents (V12):** Native Jira work-item assignment requires `rovo:agentConnector` (A2A 1.0 remote server), conflicting with zero-egress Runs-on-Atlassian architecture → `FD-037` skipped.
- **V1–V14:** All verified (`docs/BLUEPRINT.md` section 30; `docs/SETUP_NOTES.md` for V13). Only `V15` (session recordings, P4) remains open.
- **Major-version deploys:** `forge deploy -e <env> --approve MAJOR_VERSION_RULE --non-interactive` approves scope changes cleanly.

## 7. Waiting on a human
- **Pratun:** `forge install --upgrade` on `firedrill-au.atlassian.net` and `one-atlas-snol.atlassian.net` (`development` v2 → v3).
- **Apoorv:** nothing pending; available for the 16 Dec review and video help.
- **Satwik:** Confirm `forge lint -e development` on your box; run two-user visibility & concurrent-save checks (`FD-025`/`FD-033`).
- **Aayush (Representative) & whole team:** Agree prize split in writing, pick **4 of 6** participation-swag names, collect full names & Devpost handles for `docs/DEVPOST.md`, submit early by 20 Dec.
- **P4:** **FD-038** watch session recordings (V15).

## 8. Environment notes
- **Public repo:** Never commit personal email addresses (the support address in `docs/privacy.html` / `docs/LISTING.md` is deliberate, approvals item 9), tokens, passwords, or signed install-link secrets.
- **Live deployed apps:**
  - Judge (`f3be7939-4a5e-4b32-a692-a221f60ea409`): `development` **`v3.5.0`**, `production` **`v3.0.0`** (Sharing enabled, Runs on Atlassian eligible). Sites: `one-atlas-lyot.atlassian.net` (`dev v3.5.0`, Jira + Confluence + Rovo, `Up-to-date`), `one-atlas-snol.atlassian.net` & `firedrill-au.atlassian.net` (`dev`, need v3 upgrade), `chowdharyapoorv26txg.atlassian.net` (`prod v3`, `Up-to-date`, Jira only; Forge suggests a Confluence install there, not needed). MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
  - Marketplace (`8fba85a1-e582-472c-b812-dff16819b19c`, `FireDrill for Jira`): `production` **`v2.0.0`** (7 Jira-only scopes, Runs on Atlassian eligible; never share by install link).
- **Windows PowerShell:** Use `npm.cmd` / `forge.cmd` if `.ps1` is blocked; **never run `forge` from Git Bash** (deletes `credentials.json`). Keep local `manifest.yml` on `judge` (`npm run build:judge`) after any Marketplace build.
- **Tests:** `test/tooling/deploy-editions.test.mjs` pins exact `deploy:judge` and `deploy:marketplace` scripts in `package.json`; keep `node scripts/check-listing.mjs` green.

## 9. Usage at handoff
Pravardhan / Antigravity: usage meter unavailable · Aayush / Claude Code: 5-hour 69%, weekly 80% · Apoorv / Claude Code: 5-hour 17%, weekly 65%, context 31%.
