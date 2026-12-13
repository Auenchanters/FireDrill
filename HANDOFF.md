# HANDOFF

## 1. Status
- 13 Dec 2026, ~20:35 IST · **Pravardhan.** Deployed `main` to Judge **`development` `v3.5.0`** and promoted Judge **`production` `v3.0.0`**, provisioned fresh demo site `one-atlas-lyot.atlassian.net` (Jira + Confluence + Rovo), fixed the live Teamwork Graph `/graphql/twg` schema mismatch (`5a89163`), and proved **V7 (Teamwork Graph)**, **V11 (10-scope fresh install)**, **FD-015 (tenant isolation)**, **FD-034 (no-demo bring-your-own-incident walkthrough)**, **FD-024 (Confluence runbook + linked postmortem ref)**, and **Section 25 demo smoke tests** live.
- Last code commit: `5a89163` (`FD-004 / FD-023: use Teamwork Graph objects(ids) query and record V7/V11 live proof`).
- Tests & builds: **green** — `npm test` (**188/188** across 23 files), `npm run typecheck`, `npm run ui:build`, `node scripts/check-listing.mjs` (13/13 OK), `forge lint` (**0 errors / 0 warnings**), `forge deploy` (**dev `v3.5.0` + production `v3.0.0`, both Runs on Atlassian eligible**).
- **Existing v2 installations need admin upgrade approval** (`report:personal-data` added, 3 Graph scopes removed): `firedrill-au.atlassian.net` and `one-atlas-snol.atlassian.net` (Pratun, `development`), `chowdharyapoorv26txg.atlassian.net` (Apoorv, `production`). Fresh site `one-atlas-lyot.atlassian.net` (`development`, Jira + Confluence) is already on v3 (`Up-to-date`).

## 2. Goal right now
**16 Dec "minimum winning version"** is live and proven end-to-end on `one-atlas-lyot.atlassian.net` (`development` `v3.5.0`, also promoted to Judge `production` `v3.0.0`), including **V7 Teamwork Graph** (`issues: 1, responders: 1, errors: 0` × 5) and **FD-034 no-demo bring-your-own-incident**.
Remaining before the 16 Dec review & 18 Dec freeze: upgrade the existing v2 test sites, check `firedrill-privacy-report` logs after the 24h daily trigger cycle (`[PRIVACY]`), run the two-user visibility & concurrent-save live checks (`FD-025`/`FD-033`), verify raw MCP JSON weak-match filter (`062f26f`) on a v3 site, capture `FD-055` extra 3 (Rovo chat), and ship Marketplace edition (`FD-006`) by 18 Dec.

## 3. Done this session
- **Pravardhan, 13 Dec (`5a89163`, dev `v3.5.0`, prod `v3.0.0`):**
  - Provisioned fresh Forge demo site `one-atlas-lyot.atlassian.net` and installed Judge `v3.0.0` into both Jira and Confluence with all 10 scopes (**V11** re-verified; **FD-015** fresh-site isolation verified across all 4 tabs while `firedrill-au` and `one-atlas-snol` exist on `development`).
  - **FD-004 / FD-023 (V7 proven live):** Live logs caught `Field 'jiraWorkItem' in type 'Query' is undefined` on `/graphql/twg`. Introspected the live schema, switched `src/services/graph.ts` to static batch `objects(ids: [ID!]!) { id data { ... on JiraWorkItem { issueId assignee { ... on AtlassianUser { accountId name } } } } }` (scopes `read:graph:issue:jira` + `read:graph:user:atlassian`), updated `test/services/graph-responders.test.ts`, deployed `v3.5.0`, and verified **5/5** live invocations logged `FireDrill Graph responders { issues: 1, responders: 1, errors: 0 }`. Updated `docs/GRAPH_NOTES.md`, `docs/BLUEPRINT.md` (V7 & V11), and `docs/DEVPOST.md` (checked off V7 & own-incident items, removed `[V7]` markers).
  - **FD-034 (no-demo walkthrough proven live):** On empty `one-atlas-lyot.atlassian.net` (demo cleared), Bug `PLAT-33510` (`incident` label, `Done`, assigned to Pravardhan) → Drill Library `+ New drill from an incident` → Rovo `FireDrill Incident Coach` drafted **`DRILL-104`** (5/5 validation ticks) → Published → Played (`?` choice costs verified, score `100 · On-call ready`) → follow-up Bug **`PLAT-33511`** (`incident`) received **1 automatic Live Mode comment** citing `PLAT-33510 (80%)` and `DRILL-104`, and Issue Panel showed the match + `Who knows search-api (1 of 1 drilled)`.
  - **FD-024 (Confluence live check):** Published `Postmortem PLAT-33510` (`ENGS` page `3375381`, linked to `PLAT-33510`) and `Runbook payments-ledger` (`ENGS` page `3375391`). Rovo `get-verified-runbook` returned `LEDGER_SYNC_PAUSE=true` and `ledger_offsets` from the Confluence-only runbook; `DRILL-104` set `runbookRef: "Postmortem PLAT-33510"` (note: Rovo kept its 3 steps focused on the Jira description rather than quoting the Confluence-only flag `VALIDATE_DOC_FLOOR=95pct`).
  - **Section 25 demo smoke tests:** `Load Demo Drills` × 2 (idempotent, 4 total drills), `DRILL-101` `?` costs on all 3 steps, trap path = **`55`** (`primary-db`, `orders-api`, `billing-worker` red), clean replay = **`100`**, Readiness 4/4 services, Rovo `Match RedisTimeoutError checkout-api` cited `INC-204` without `INC-231`.
  - Promoted Judge edition (`5a89163`) to **`production` `v3.0.0`** (Runs on Atlassian eligible).
- **Earlier 13 Dec (Aayush, Pratun, Satwik, Apoorv, Utkarsh):** `c9035d1`/`762d4d2` `FD-055` live highlight 2 + extra 4 MCP shots (Apoorv); `05e9236` Confluence postmortem merge, `e001145` `docs/DEVPOST.md`, `7aa2bab` weekly personal-data reporting, `6342187` scope trim, `4d9ef0a` concurrent save/trigger race fixes, `808267e` judge-path integration tests, `d3348cd` `docs/VIDEO.md`, `eb00c56` tenant isolation, `062f26f` weak-match filter, `0b0c695`/`2cc5da6` component-less issue support, `01bdf5b` case-insensitive readiness, `45945cb` War Room submitMove retry (Aayush); Gate 0 6/6 Admins + `d10323e` hidden `?` costs (Pratun); visibility rules + V9 MCP 8/8 (Satwik); repo presentation & `SECURITY.md` (Utkarsh).

## 4. In progress
- **FD-025 / FD-033 (Satwik):** Single-user v3 flow proven live; still need two-user visibility check (one user who can open the issue and one who cannot) and simultaneous-save check (`4d9ef0a`).
- **Privacy scheduled trigger (`[PRIVACY]` in `DEVPOST.md`):** Deployed in `v3.0.0`+ (`interval: day`), 0 `failed` logs so far; check `forge logs -e development --since 24h` after the first daily run for `firedrill-privacy-report: N reported, M closed`.
- **FD-055 (Apoorv):** Only **extra 3 (Rovo chat)** screenshot remains (`one-atlas-lyot.atlassian.net` and `one-atlas-snol.atlassian.net` both have Rovo enabled; use `node docs/listing/capture-live.mjs`).
- **FD-007 (Pratun):** Judge `production` is now `v3.0.0`; Apoorv needs to approve v3 on `chowdharyapoorv26txg.atlassian.net`, and clean-site install-link test still needed by 19 Dec.
- **FD-024:** Confluence runbook and linked postmortem `runbookRef` proven live; optionally run one more Rovo draft on a terse Jira issue whose root cause lives only in the linked Confluence postmortem if we want body-incorporation proof before clearing `[FD-024]` in `DEVPOST.md`.

## 5. Next steps, in order
Dates and gates come from BLUEPRINT sections 24 and 26–28.

**Mon 14 – Tue 15 Dec: finish remaining v3 live checks**
1. **Upgrade existing sites to v3:** Pratun runs `forge install --upgrade` on `firedrill-au.atlassian.net` and `one-atlas-snol.atlassian.net` (`development`); Apoorv approves v3 on `chowdharyapoorv26txg.atlassian.net` (`production`).
2. **Check `[PRIVACY]` & raw MCP JSON on v3:** Run `forge logs -e development --since 24h` to confirm `firedrill-privacy-report: N reported, M closed` with no `failed`; run `match-past-incident` (`RedisTimeoutError checkout-api`) over MCP against a v3 site to confirm `INC-231` (score 1) is absent from raw JSON (`062f26f`).
3. **Two-user & concurrency checks (Satwik):** `FD-025`/`FD-033` visibility check with two users (can read vs cannot read) and simultaneous-save check (`4d9ef0a`).
4. **Confluence postmortem body check (optional):** If keeping the `[FD-024]` postmortem-reading claim in `DEVPOST.md`, verify one Rovo draft quotes a fact found only on the linked Confluence postmortem (e.g., on `one-atlas-lyot.atlassian.net`).

**Wed 16 Dec: minimum winning version review** *(whole team)*
5. Final review against BLUEPRINT section 1 (all 6 core items now live-verified on `one-atlas-lyot.atlassian.net`!).

**Thu 17 Dec: listing & security scanners**
6. **FD-055:** capture extra 3 (Rovo chat) on `one-atlas-lyot.atlassian.net` or `one-atlas-snol.atlassian.net` via `node docs/listing/capture-live.mjs`; re-run `node docs/listing/capture.mjs` after any UI change.
7. Run FSRT and OpenGrep scanners (`forge-security-review` / `forge-app-review`); manual checklist already passed 13 Dec.

**Fri 18 Dec: Marketplace submission & feature freeze 11:59 PM IST** *(FD-006, Pravardhan + P6)*
8. `npm run deploy:marketplace` (App ID #2 `8fba85a1-...`, production), complete listing from `docs/LISTING.md` + `docs/listing/`, submit, **save the review-ticket link** (never share App ID #2 by install link).

**Sat 19 – Tue 22 Dec: install link, video, Devpost**
9. **FD-007 / FD-009 (19–20 Dec):** Clean-site QA of Judge `production` install link as site admin; early Devpost submission by **Aayush** (Representative) by 20 Dec; first video cut (`docs/VIDEO.md`).
10. **FD-056 / FD-008 (21–22 Dec):** Final public YouTube video (<5:00, 1080p, real issue for Rovo, V7 Teamwork Graph proven!), finish `docs/DEVPOST.md`, submit by **Tue 22 Dec 8:00 PM IST**. Keep both apps + install link alive until at least **3 Feb 2027**.

## 6. Decisions and facts learned
- **Teamwork Graph live schema (`5a89163`, V7):** `/graphql/twg` does **not** expose `Query.jiraWorkItem(id)`. Use static batch query `objects(ids: [ID!]!) { id data { ... on JiraWorkItem { issueId assignee { ... on AtlassianUser { accountId name } } } } }` with scopes `read:graph:issue:jira` and `read:graph:user:atlassian`.
- **Major-version deploys with scope changes:** `forge lint` exits 1 with `MAJOR_VERSION_RULE` approval; deploy non-interactively with `forge deploy -e <env> --approve MAJOR_VERSION_RULE --non-interactive`.
- **Forge `scheduledTrigger` (`interval: day`):** Does not necessarily fire within 5 minutes of install/deploy; verify logs over a 24h window.
- **V1–V11, V14:** All verified (`docs/BLUEPRINT.md` section 30). `FD-025`/`FD-033` visibility, `4d9ef0a` race guards, `eb00c56` tenant isolation, `7aa2bab` privacy report, `d10323e` `?` costs, and `062f26f` weak-match filtering are all live in dev `v3.5.0` and prod `v3.0.0`.
- **Previously settled (13 Dec):** All 13 approvals in `docs/APPROVALS.md` (history in `9e54b8e`) are closed; Aayush is captain & Devpost Representative; settings/publishing remain open to site users (disclosed in `SECURITY.md`); `npm audit` transitive Forge SDK warnings deferred until after hackathon.

## 7. Waiting on a human
- **Pratun:** Run `forge install --upgrade` on `firedrill-au.atlassian.net` and `one-atlas-snol.atlassian.net` (`development` v2 → v3); optionally capture `FD-055` extra 3 (Rovo chat) if not taken on `one-atlas-lyot.atlassian.net`.
- **Apoorv:** Approve v3 upgrade on `chowdharyapoorv26txg.atlassian.net` (`production` v2 → v3); re-verify MCP `match-past-incident` JSON drops `INC-231` once on v3.
- **Satwik:** Confirm `forge lint -e development` on your box; run two-user visibility & concurrent-save checks (`FD-025`/`FD-033`).
- **Whole team (before 20 Dec):** Agree prize split in writing, pick **4 of 6** participation-swag names, send full names & Devpost accounts for `docs/DEVPOST.md`.
- **P4:** **FD-038** watch session recordings (V15).

## 8. Environment notes
- **This repo is public.** Never commit personal email addresses, tokens or passwords; use names only.
- **Live deployed sites (Judge `f3be7939-4a5e-4b32-a692-a221f60ea409`, dev `v3.5.0`, prod `v3.0.0`):**
  - `https://one-atlas-lyot.atlassian.net` (Pravardhan fresh demo site: `development` `v3.5.0`, Jira + Confluence + Rovo, `Up-to-date`, `PLAT-33510`/`PLAT-33511`/`DRILL-104`, `ENGS` pages `3375381` & `3375391`).
  - `https://one-atlas-snol.atlassian.net` (Pratun dev site: `development`, needs admin upgrade v2 → v3).
  - `https://firedrill-au.atlassian.net` (Pratun fresh site: `development`, needs admin upgrade v2 → v3).
  - `https://chowdharyapoorv26txg.atlassian.net` (Apoorv site: `production`, needs admin upgrade v2 → v3).
  - MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- **`static/main-ui` has its own `node_modules`** (`npm ci` at both root and `static/main-ui`). Local preview: `npm --prefix static/main-ui run dev`.
- **Windows PowerShell:** use `npm.cmd` / `forge.cmd` if execution policy blocks `.ps1`. **Never run `forge` from Git Bash** (Git's `whoami` causes Forge to delete `credentials.json`).
- **Listing checks & captures:** `node scripts/check-listing.mjs`; `node docs/listing/capture.mjs` (local preview); `node docs/listing/capture-live.mjs` (live site). Note `test/tooling/deploy-editions.test.mjs` pins the exact `deploy:judge` and `deploy:marketplace` command chains in `package.json`.

## 9. Usage at handoff
Pravardhan / Antigravity: usage meter unavailable · Aayush / Claude Code: 5-hour 69%, weekly 80% · Apoorv / Claude Code: 5-hour 7%, weekly 44%, context 47%.
