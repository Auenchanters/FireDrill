# HANDOFF

## 1. Status
- 11 Dec 2026, ~16:28 IST. Merged update: Pratun (Forge deploy + live E2E verify) & Apoorv (`FD-058`, `FD-055` copy, `FD-00A`, claimed `FD-044`).
- Last commit: see `git log -1` (pushed to `origin/main`).
- Tests & builds: **green** — `npm test` (**70/70** across 11 files), `npm run typecheck`, `npm run ui:build`, `node scripts/check-listing.mjs`, `forge lint` (**0 errors / 0 warnings** on both judge & marketplace), and `forge deploy` (**v2.1.0, Runs on Atlassian eligible**).

## 2. Goal right now
**16 Dec "minimum winning version"** is now live and verified on `one-atlas-snol.atlassian.net` (Jira + Confluence + Rovo + Forge SQL): War Room (`DRILL-101` trap = **55**, replay = **100**), Blast Map, Debrief, Drill Library, Readiness, Settings, Onboarding, Issue Panel (`PLAT-33510`), Live Mode auto-comment (`INC-204` 89%), and Rovo Incident Coach (`INC-251` → valid draft `DRILL-104` on 1st try).
Remaining for 16 Dec: **External MCP (`FD-035`, V9)**, **Teamwork Graph live proof (`FD-004`/`FD-023`, V7 → `docs/GRAPH_NOTES.md`)**, **bring-your-own-incident no-demo test (`FD-034`)**, and War Room polish (**FD-044** `doing (Apoorv)`).

## 3. Done this session (merged Pratun + Apoorv)
- **Apoorv (`2fe61f7`, `c3190e4`, `a08a7c1`):**
  - **FD-058** (`docs/IMPACT.md`): 3 cited sources (Uptime Institute 2026, Google SRE ch. 28, DORA docs quality) + video hook.
  - **FD-055 (copy + privacy):** `docs/LISTING.md`, `docs/privacy.html`, `scripts/check-listing.mjs` (13 copy blocks within limits).
  - **FD-00A (V14):** Official Rules findings in `docs/BLUEPRINT.md` 2.1, 2.3, 30 (1 grand prize per category/place; Representative paid; edits allowed until deadline; Stage One gate; judging runs to 3 Feb 2027). Claimed **FD-044**.
- **Pratun (this commit):**
  - Created Developer Space `Auenchanters FireDrill` (`495789af-9191-4d59-add8-118f1a2c801f`) and registered both App IDs in `editions.json`:
    - Judge (`FireDrill`): `ari:cloud:ecosystem::app/f3be7939-4a5e-4b32-a692-a221f60ea409`
    - Marketplace (`FireDrill for Jira`): `ari:cloud:ecosystem::app/8fba85a1-e582-472c-b812-dff16819b19c`
  - Fixed `manifest.template.yml` (`sql: engine: mysql`, shortened function keys to `find-responders-fn` / `service-readiness-fn`), updated `skills/incident-to-drill/SKILL.md`, removed `"noEmit": true` from `tsconfig.json` for Forge `ts-loader`, fixed `WarRoom.tsx` loading flash.
  - Deployed Judge `v2.1.0`, provisioned `one-atlas-snol.atlassian.net`, installed Jira + Confluence, verified War Room, Library, Readiness, Settings, Issue Panel + Live Mode (`PLAT-33510`), and Rovo draft (`DRILL-104`). Recorded **V1–V6, V10, V11** in `docs/BLUEPRINT.md`.

## 4. In progress
- **FD-044** `doing (Apoorv)`: War Room realism polish (log styling, sparkline for numeric clues, trap shake/pulse).
- **FD-055** `doing (Apoorv)`: screenshots (1840×900 + 580×330 crops, 5 extras — now unblocked on `one-atlas-snol.atlassian.net`), 144×144 PNG logo, 1120×548 banner, support email, publish privacy page.
- **FD-004 / FD-023 (V7)** Teamwork Graph query proof (`docs/GRAPH_NOTES.md`), **FD-024** Confluence live test, **FD-031/032/035 (V9)** External MCP, **FD-034** bring-your-own-incident Rovo test.

## 5. Next steps, in order
1. **Enable External MCP & verify V9 (`FD-035`, `FD-031`, `FD-032`):** on `one-atlas-snol.atlassian.net` (Atlassian Admin → Apps → Sites → Connected apps), turn on external MCP for `FireDrill`, connect Claude Code to `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`, verify all 4 tools.
2. **Teamwork Graph live proof (`FD-004`, `FD-023`, V7):** resolve a Jira incident assigned to a real user on `one-atlas-snol.atlassian.net`, verify `src/services/graph.ts` query via `forge logs`, record working query in `docs/GRAPH_NOTES.md`.
3. **No-demo "bring your own incident" test (`FD-034`):** Clear demo data → create Bug with label `incident` using Blueprint section 21 text → Library "+ New drill from an incident" → Rovo draft → Publish → Play → verify Live Mode on follow-up issue.
4. **Confluence postmortem/runbook check (`FD-024`):** create space `OPS` with `Postmortem INC-204` / `Runbook RB-checkout` on `one-atlas-snol.atlassian.net` and verify `get-verified-runbook` & `get-incident-details`.
5. **Finish FD-044 & FD-055:** realism polish + capture Marketplace screenshots & logo/banner; enable GitHub Pages (`/docs` → `https://auenchanters.github.io/FireDrill/privacy.html`) and fill support email.
6. **Marketplace edition (`FD-006`):** `npm run deploy:marketplace` to `production` and submit for listing by 18 Dec.

## 6. Decisions and facts learned
- **V1–V4:** `forge lint` requires `sql: engine: mysql`, function keys ≤ 23 chars (`find-responders-fn`, `service-readiness-fn`), and every `rovo:skill` `dependencies.tools` item mentioned in `SKILL.md`. `app.rovo` (`tag: fdrill`) passes cleanly.
- **Forge `ts-loader`:** root `tsconfig.json` must NOT set `"noEmit": true` (`npm run typecheck` passes `--noEmit` on CLI).
- **V5/V6/V10/V11:** Rovo passes top-level inputs + ~3.5 KB `scenarioJson` cleanly (1st-try valid `DRILL-104`); `avi:jira:created:issue` fires on `incident`-labeled Story without an `Incident` issue type; all 12 scopes install cleanly on a fresh site.
- **V14 & Marketplace limits (Apoorv):** 1 grand prize per category/place; edits allowed until deadline; keep install link alive until **3 Feb 2027**; Forge uninstall soft-deletes storage (`docs/privacy.html` & `docs/LISTING.md` match code strictly; verify with `node scripts/check-listing.mjs`).

## 7. Waiting on a human
- **Apoorv (admin of `chowdharyapoorv26txg.atlassian.net`):** promote `pratungamer@gmail.com` to admin + enable Rovo/Confluence if deploying to that site too (or install via `https://developer.atlassian.com/console/myapps/f3be7939-4a5e-4b32-a692-a221f60ea409/manage/distribution`).
- **Whole team (before submitting):** pick the **Devpost Representative** + agree prize split in writing + pick **4 of 6** participation swag names.
- **P1:** support email for `docs/privacy.html` & `docs/LISTING.md`; enable GitHub Pages; add teammates to Developer Space `Auenchanters FireDrill` if needed.
- **P4:** **FD-038** watch session recordings (V15).

## 8. Environment notes
- Live deployed dev site: `https://one-atlas-snol.atlassian.net/jira` (Judge App ID `f3be7939-4a5e-4b32-a692-a221f60ea409`, v2.1.0, Jira + Confluence installed, Rovo enabled). MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- Forge CLI `16.1.0` authenticated as `pratungamer@gmail.com` on Pratun's Mac; Apoorv's Windows 11 relay box (`C:\Users\Lenovo\FireDrill`, keep short paths) does not have Forge CLI installed yet.
- `node scripts/check-listing.mjs` must stay green whenever `docs/LISTING.md` changes. `Pratun`'s `gh` token has no `workflow` scope.

## 9. Usage at handoff
Pratun: Antigravity session · Apoorv (prior commit): 5-hour ~15%, weekly ~4%.
