# HANDOFF

## 1. Status
- 12 Dec 2026, ~19:45 IST. Updated by: Apoorv (`FD-055` listing images: logo, banner, highlights 1 & 3, extras 1, 2, 5 in `docs/listing/`). Before that, ~01:15 IST: Pravardhan (added to Developer Space `Auenchanters FireDrill`; deployed `FD-054` to Judge dev `v2.3.0` and production `v2.1.0` and verified live on Apoorv's `chowdharyapoorv26txg.atlassian.net` / `My Software Team` `KAN`). Before that: 11 Dec ~21:30 IST Apoorv (Forge CLI on Windows box; privacy URL 404 found); ~17:32 IST Pratun (deployed dev `v2.2.0` + production `v2.0.0`, enabled shareable install link).
- ✅ **Privacy URL is live.** GitHub Pages enabled by the repo owner on 12 Dec 2026 (source `main`, folder `/docs`); `https://auenchanters.github.io/FireDrill/privacy.html` returns 200.
- Last commit: see `git log -1` (pushed to `origin/main`).
- Tests & builds: **green** — `npm test` (**89/89** across 13 files), `npm run typecheck`, `npm run ui:build`, `node scripts/check-listing.mjs` (13/13 blocks OK), `forge lint` (**0 errors / 0 warnings**), and `forge deploy` (**dev `v2.3.0` + production `v2.1.0`, both Runs on Atlassian eligible**).

## 2. Goal right now
**16 Dec "minimum winning version"** is live and verified on `one-atlas-snol.atlassian.net` (Jira + Confluence + Rovo + Forge SQL) and on Apoorv's `chowdharyapoorv26txg.atlassian.net` (`My Software Team` / `KAN`, production `v2.1.0`): War Room (`DRILL-101` trap = **55**, clean = **100**), Blast Map (zero overlap, emerald recovery), Debrief, Drill Library, Readiness, Settings, Onboarding, Issue Panel (`PLAT-33510`, `KAN-4`), Live Mode auto-comment (`INC-204` 89%), and Rovo Incident Coach (`INC-251` → valid draft `DRILL-104` on 1st try).
Remaining for 16 Dec: **External MCP (`FD-035`, V9)**, **Teamwork Graph live proof (`FD-004`/`FD-023`, V7 → `docs/GRAPH_NOTES.md`)**, **bring-your-own-incident no-demo test (`FD-034`)**, **Confluence live test (`FD-024`)**, and **`FD-055` assets**.

## 3. Done this session (Pravardhan + Apoorv + Pratun)
- **Apoorv, 12 Dec (`a7abefd`):** **FD-055** listing images in `docs/listing/` at exact Marketplace sizes — `logo-144.png`, `banner-1120x548.png`, `highlight-1-war-room` + crop, `highlight-3-readiness` + crop, `extra-1-debrief`, `extra-2-library`, `extra-5-first-run`. `docs/listing/capture.mjs` rebuilds them all by playing DRILL-101 through local preview in headless Chrome/Edge (DevTools protocol over Node's built-in WebSocket, no new dependencies) and fails if any PNG is the wrong size. Fixed the Highlight 1 caption (the trap spreads the outage from `primary-db`, not `checkout-api`) and the Library caption (no Rovo drafts on screen).
- **Pravardhan (`2a497f5`, `11c2e0a`, `9521b3a`):**
  - Inspected FireDrill live on Apoorv's `chowdharyapoorv26txg.atlassian.net` (`My Software Team` / `KAN`), installed Forge CLI `16.1.0`, caught 3 live UI issues (Blast Map 9px horizontal node overlap, light skeleton bars in dark War Room, Readiness button wrapping).
  - **FD-054 (done, `11c2e0a`, deployed dev `v2.3.0` + production `v2.1.0`):** Extracted pure `static/main-ui/src/warroom/blastLayout.ts` (≥16px horizontal node gap, 24 SVG units on `DRILL-101`, dynamic SVG width for 4+ node rows, `<title>` hover tooltips) + 4 tests in `test/warroom/blast-map.test.ts`; fixed dark-cockpit War Room skeletons, emerald `"All services recovered."`, dark-mode `<select>`/`<input>` + fallback tokens, `SettingsTab` error/Retry state, `WarRoom` Retry Debrief + stale-start guard, error-over-empty suppression, `demoBusy` propagation, `white-space: nowrap` buttons + scrollable table wrapper, focus rings, and `prefers-reduced-motion` on `.fd-skeleton`. Verified live on `chowdharyapoorv26txg.atlassian.net` (`v2.1.0`, 1280px: 24px SVG BlastMap gaps, `CLIENTS 130` sparkline, green recovery note, `100 · On-call ready` debrief, single-line Readiness buttons, clean Settings).
- **Apoorv (`2fe61f7`, `c3190e4`, `0400c30`):** `FD-058` (`docs/IMPACT.md`), `FD-055` copy/privacy (`docs/LISTING.md`, `docs/privacy.html`, `scripts/check-listing.mjs`), `FD-00A` Official Rules (V14), and `FD-044` War Room realism polish (log layout, metric chips + sparkline, trap jolt).
- **Pratun (`9a47cbe`, `57322f8`):** Created Developer Space `Auenchanters FireDrill` (`495789af-9191-4d59-add8-118f1a2c801f`), registered both App IDs in `editions.json`, deployed Judge dev `v2.2.0` + production `v2.0.0`, enabled **Sharing with anyone**, and recorded **V1–V6, V10, V11** in `docs/BLUEPRINT.md`.

## 4. In progress
- **FD-055** `doing (Apoorv)`: images done except the ones that only exist on a live site — **highlight 2** (FireDrill issue panel on an `incident`-labelled issue, e.g. text "RedisTimeoutError on checkout"; 1840×900 + 580×330 crop), **extra 3** (Rovo coach in Rovo chat) and **extra 4** (MCP in a coding agent, after FD-035). Also left: support email. Instructions are in `docs/LISTING.md` → Highlight 2 and Assets.
- **FD-007** `doing (Pratun)`: FireDrill is now installed and verified on `chowdharyapoorv26txg.atlassian.net` (`KAN`); still need clean-site `incident`-label / Live Mode / no-demo walkthrough after deploying `FD-054`.
- **FD-004 / FD-023 (V7)** Teamwork Graph query proof (`docs/GRAPH_NOTES.md`), **FD-024** Confluence live test, **FD-031/032/035 (V9)** External MCP, **FD-034** bring-your-own-incident Rovo test.

## 5. Next steps, in order
1. **Enable External MCP & verify V9 (`FD-035`, `FD-031`, `FD-032`):** on `one-atlas-snol.atlassian.net` (Atlassian Admin → Apps → Sites → Connected apps), turn on external MCP for `FireDrill`, connect Claude Code to `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`, verify all 4 tools.
2. **Teamwork Graph live proof (`FD-004`, `FD-023`, V7):** resolve a Jira incident assigned to a real user on `one-atlas-snol.atlassian.net`, verify `src/services/graph.ts` query via `forge logs`, record the working query in `docs/GRAPH_NOTES.md`.
3. **No-demo "bring your own incident" test (`FD-034`):** Clear demo data → create a Bug labelled `incident` using BLUEPRINT section 21 text → Library "+ New drill from an incident" → Rovo draft → Publish → Play → verify Live Mode on a follow-up issue.
4. **Confluence postmortem/runbook check (`FD-024`):** create space `OPS` with `Postmortem INC-204` / `Runbook RB-checkout` on `one-atlas-snol.atlassian.net` and verify `get-verified-runbook` & `get-incident-details`.
5. **Finish FD-055:** fill the support email in `docs/privacy.html` & `docs/LISTING.md`; capture **highlight 2** (issue panel) and extras 3–4 on the live site to the specs in `docs/LISTING.md` and save them into `docs/listing/`. Everything else is already in `docs/listing/`; after any UI change, re-run `node docs/listing/capture.mjs` with the local preview up instead of editing images.
6. **Marketplace edition (`FD-006`):** `npm run deploy:marketplace` to `production` and submit for listing by 18 Dec.

## 6. Decisions and facts learned
- **V1–V4:** `forge lint` requires `sql: engine: mysql`, function keys ≤ 23 chars (`find-responders-fn`, `service-readiness-fn`), and every `rovo:skill` `dependencies.tools` item mentioned in `SKILL.md`. `app.rovo` (`tag: fdrill`) passes cleanly.
- **Forge `ts-loader`:** root `tsconfig.json` must NOT set `"noEmit": true` (`npm run typecheck` passes `--noEmit` on the CLI instead). Also root `tsconfig.json` has no `@types/node`, so tests in `test/` should import JSON directly rather than `node:fs`.
- **V5/V6/V10/V11:** Rovo passes top-level inputs + ~3.5 KB `scenarioJson` cleanly (1st-try valid `DRILL-104`); `avi:jira:created:issue` fires on an `incident`-labelled Story without an `Incident` issue type; all 12 scopes install cleanly on a fresh site.
- **`@forge/bridge` lazy import:** `lib/api.ts` dynamically `import()`s `@forge/bridge` only inside a Forge iframe so local Vite preview works against `lib/localPreview.ts`.
- **Blast Map layout:** 3-node rows at `boxW = 124` overlapped by 9px under `svgWidth / (n + 1)`; `blastLayout.ts` now enforces `MIN_GAP = 16` and expands `svgWidth` dynamically for 4+ node rows.
- **V14 & Marketplace limits:** 1 grand prize per category/place; edits allowed until 22 Dec deadline; keep install link alive until **3 Feb 2027**; Forge uninstall soft-deletes storage; verify copy with `node scripts/check-listing.mjs`.

## 7. Waiting on a human
- **Pratun:** add Apoorv's Atlassian account to Developer Space `Auenchanters FireDrill` (`495789af-9191-4d59-add8-118f1a2c801f`) so `forge deploy`/`forge logs` work from Apoorv's box too (Pravardhan `pravardhan26@gmail.com` is now added and deployed successfully). **Confirmed 12 Dec ~20:30 IST:** Apoorv is logged in on the Windows box, but `forge lint -e development` returns `Permission denied` (requestId `5008830a37ef4464816ff68099f83ed9`) — Forge checks app access even for lint, so nothing Forge-side runs from that box until Apoorv is added.
- **Apoorv (site admin of `chowdharyapoorv26txg.atlassian.net`):** FireDrill is installed in `My Software Team` (`KAN`), demo drills are loaded, and Confluence is currently not enabled on that site; turn on Rovo if testing the Rovo coach there.
- **Whole team (before submitting):** pick the **Devpost Representative** (paid and allocates prize), agree split in writing, and pick **4 of 6** participation-swag names.
- **P1:** support email for `docs/privacy.html` & `docs/LISTING.md`; decide whether to wire `scripts/check-listing.mjs` into `package.json`; keep deployment + install link alive until at least **3 Feb 2027**.
- **P4:** **FD-038** watch session recordings (V15).

## 8. Environment notes
- Live deployed sites: `https://one-atlas-snol.atlassian.net/jira` (Pratun dev site: Judge `f3be7939-4a5e-4b32-a692-a221f60ea409`, dev `v2.3.0` + prod `v2.1.0`, Jira + Confluence + Rovo) and `https://chowdharyapoorv26txg.atlassian.net/jira/software/projects/KAN` (Apoorv site: Judge production `v2.1.0` verified live, demo drills loaded). MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- **`static/main-ui` has its own `node_modules`.** Run `npm ci` at both root and `static/main-ui` on a fresh clone (UI pins TypeScript ^5.8.2 while root uses TS 7).
- **Local UI preview works without Forge:** `npm --prefix static/main-ui run dev` → `http://localhost:5173`.
- **Windows PowerShell note:** if execution policy blocks `npm.ps1`, invoke `npm.cmd`.
- **Never run `forge` from Git Bash on Windows, not even through `powershell -Command` launched from it — it deletes your login.** Forge keeps credentials in `%LOCALAPPDATA%\Atlassian\Forge\credentials.json` and, whenever it reads them (even for `forge lint --help`), runs `whoami.exe /user` then `icacls` to re-lock the file. Anything started from Git Bash inherits a `PATH` where `whoami.exe` is Git's own, which rejects `/user`; Forge treats that as a security failure and **removes `credentials.json`**. Run `forge` only in a PowerShell or cmd window opened normally. This cost two logins on 11–12 Dec.
- Forge CLI `16.1.0` requires Node `^22.23.4 || ^24.22.1 || >=26.12.1` (Pravardhan's box has Node `v24.24.0`, `gh 2.106.1`, Forge CLI `16.1.0` authenticated as `pravardhan26@gmail.com`; Apoorv's box has Node `v26.15.0`, Forge CLI `16.1.0`; Pratun's Mac has Forge CLI `16.1.0`).
- `node scripts/check-listing.mjs` must stay green whenever `docs/LISTING.md` changes.
- **Rebuilding listing images:** start the preview (`npm --prefix static/main-ui run dev`), then `node docs/listing/capture.mjs` (`--only logo,banner,app` to pick). It finds Chrome or Edge on its own (`CHROME_PATH` to override) and shuts the browser down with `Browser.close`; killing headless Chrome instead leaves its temp profile locked under `%TEMP%\fd-capture-*`.

## 9. Usage at handoff
Pravardhan: Antigravity session (usage meter unavailable) · Pratun: Antigravity session · Apoorv: 5-hour 22%, weekly 32%, context 51%.
