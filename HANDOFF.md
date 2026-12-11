# HANDOFF

## 1. Status
- 11 Dec 2026, ~17:32 IST. Updated by: Pratun (deployed Apoorv's `FD-044` polish to dev `v2.2.0` + production `v2.0.0` and enabled Judge sharing install link).
- Last commit: see `git log -1` (pushed to `origin/main`).
- Tests & builds: **green** — `npm test` (**85/85** across 12 files), `npm run typecheck`, `npm run ui:build`, `node scripts/check-listing.mjs`, `forge lint` (**0 errors / 0 warnings** on both judge & marketplace), and `forge deploy` (**dev `v2.2.0` + production `v2.0.0`, both Runs on Atlassian eligible**).

## 2. Goal right now
**16 Dec "minimum winning version"** is now live and verified on `one-atlas-snol.atlassian.net` (Jira + Confluence + Rovo + Forge SQL): War Room (`DRILL-101` trap = **55**, replay = **100**), Blast Map, Debrief, Drill Library, Readiness, Settings, Onboarding, Issue Panel (`PLAT-33510`), Live Mode auto-comment (`INC-204` 89%), and Rovo Incident Coach (`INC-251` → valid draft `DRILL-104` on 1st try).
Remaining for 16 Dec: **External MCP (`FD-035`, V9)**, **Teamwork Graph live proof (`FD-004`/`FD-023`, V7 → `docs/GRAPH_NOTES.md`)**, **bring-your-own-incident no-demo test (`FD-034`)**, and **`FD-055` assets**, which the live site now unblocks.

## 3. Done this session (merged Pratun + Apoorv)
- **Apoorv (`2fe61f7`, `c3190e4`, `0400c30`):**
  - **FD-058** (`docs/IMPACT.md`): 3 cited sources (Uptime Institute 2026 — 57% of major outages cost >$100k; Google SRE ch. 28 Wheel of Misfortune, which gives **no** ramp-up figure; DORA docs quality, SRE lift 79% → 343%) + the video hook line.
  - **FD-055 (copy + privacy):** `docs/LISTING.md`, `docs/privacy.html`, `scripts/check-listing.mjs` (13 copy blocks within limits).
  - **FD-00A (V14):** Official Rules findings in `docs/BLUEPRINT.md` 2.1, 2.3, 30 (1 grand prize per category/place; Representative paid; edits allowed until deadline; Stage One gate; judging runs to 3 Feb 2027).
  - **FD-044 (done, `0400c30`):** War Room realism polish. Log lines are a timestamp column + per-outcome glyph + message, traps and the root fix tinted and bordered, newest line fades in, log auto-scrolls, and the duplicate clock is gone (lines printed the engine clock *and* the drill's own `[02:09]`). New `warroom/metrics.ts` + `warroom/Sparkline.tsx` show metric chips under a clue and draw a trend when a metric returns (`clients 812 → 130` on the fix line); 15 tests over the real DRILL-101/102/103 clue text. Trap hits jolt the shell, flare the alert and pulse the counter — all off under `prefers-reduced-motion`. Verified by playing `DRILL-101` end to end at 1280px in local preview (trap path = 55).
- **Pratun (`9a47cbe`):**
  - Created Developer Space `Auenchanters FireDrill` (`495789af-9191-4d59-add8-118f1a2c801f`) and registered both App IDs in `editions.json`:
    - Judge (`FireDrill`): `ari:cloud:ecosystem::app/f3be7939-4a5e-4b32-a692-a221f60ea409`
    - Marketplace (`FireDrill for Jira`): `ari:cloud:ecosystem::app/8fba85a1-e582-472c-b812-dff16819b19c`
  - Fixed `manifest.template.yml` (`sql: engine: mysql`, shortened function keys to `find-responders-fn` / `service-readiness-fn`), updated `skills/incident-to-drill/SKILL.md`, removed `"noEmit": true` from `tsconfig.json` for Forge `ts-loader`, fixed a `WarRoom.tsx` loading flash.
  - Deployed Judge `v2.2.0` (development, includes `FD-044` War Room polish on `one-atlas-snol.atlassian.net`) and `v2.0.0` (production), enabled **Sharing with anyone** in Developer Console (`Auenchanters`, privacy `https://auenchanters.github.io/FireDrill/privacy.html`, support `https://github.com/Auenchanters/FireDrill/issues`), and generated the shareable installation link for Apoorv (`chowdharyapoorv26txg.atlassian.net` / `My Software Team` `KAN`) and Codegeist judges (`FD-007`). Recorded **V1–V6, V10, V11** in `docs/BLUEPRINT.md`.

## 4. In progress
- **FD-055** `doing (Apoorv)`: only assets and one address are left, and the live site unblocks all of them — 3 highlight screenshots at 1840×900 plus 580×330 crops and up to 5 extras (specs and captions already written in `docs/LISTING.md`), 144×144 PNG logo, 1120×548 banner, support email, publish the privacy page.
- **FD-004 / FD-023 (V7)** Teamwork Graph query proof (`docs/GRAPH_NOTES.md`), **FD-024** Confluence live test, **FD-031/032/035 (V9)** External MCP, **FD-034** bring-your-own-incident Rovo test.

## 5. Next steps, in order
1. **Enable External MCP & verify V9 (`FD-035`, `FD-031`, `FD-032`):** on `one-atlas-snol.atlassian.net` (Atlassian Admin → Apps → Sites → Connected apps), turn on external MCP for `FireDrill`, connect Claude Code to `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`, verify all 4 tools.
2. **Teamwork Graph live proof (`FD-004`, `FD-023`, V7):** resolve a Jira incident assigned to a real user on `one-atlas-snol.atlassian.net`, verify `src/services/graph.ts` query via `forge logs`, record the working query in `docs/GRAPH_NOTES.md`.
3. **No-demo "bring your own incident" test (`FD-034`):** Clear demo data → create a Bug labelled `incident` using BLUEPRINT section 21 text → Library "+ New drill from an incident" → Rovo draft → Publish → Play → verify Live Mode on a follow-up issue.
4. **Confluence postmortem/runbook check (`FD-024`):** create space `OPS` with `Postmortem INC-204` / `Runbook RB-checkout` on `one-atlas-snol.atlassian.net` and verify `get-verified-runbook` & `get-incident-details`.
5. **Finish FD-055:** redeploy so the War Room polish is on the live site, then capture the screenshots to the specs in `docs/LISTING.md` (1280px, light mode, no personal data on screen), export the logo PNG and make the banner; enable GitHub Pages (`/docs` → `https://auenchanters.github.io/FireDrill/privacy.html`) and fill the support email in `docs/privacy.html` (marked `[TODO before submission: support email]`) and `docs/LISTING.md`.
6. **Marketplace edition (`FD-006`):** `npm run deploy:marketplace` to `production` and submit for listing by 18 Dec.

## 6. Decisions and facts learned
- **V1–V4:** `forge lint` requires `sql: engine: mysql`, function keys ≤ 23 chars (`find-responders-fn`, `service-readiness-fn`), and every `rovo:skill` `dependencies.tools` item mentioned in `SKILL.md`. `app.rovo` (`tag: fdrill`) passes cleanly.
- **Forge `ts-loader`:** root `tsconfig.json` must NOT set `"noEmit": true` (`npm run typecheck` passes `--noEmit` on the CLI instead).
- **V5/V6/V10/V11:** Rovo passes top-level inputs + ~3.5 KB `scenarioJson` cleanly (1st-try valid `DRILL-104`); `avi:jira:created:issue` fires on an `incident`-labelled Story without an `Incident` issue type; all 12 scopes install cleanly on a fresh site.
- **`@forge/bridge` cannot be imported at the top level of a Custom UI module.** It throws `BridgeAPIError` the moment it is evaluated outside a Forge iframe, which blanked the whole app in local preview so `lib/localPreview.ts` never ran. `lib/api.ts` now `import()`s it on demand, on the Forge path only. Keep it that way: it is what lets anyone QA the UI without a deploy.
- **V14 & Marketplace limits (Apoorv):** 1 grand prize per category/place; edits allowed until the deadline; keep the install link alive until **3 Feb 2027**; Forge uninstall **soft-deletes** storage, so `docs/privacy.html` and `docs/LISTING.md` say that rather than "deleted on uninstall". Both match the code strictly (the app has `clearDemo()` but no per-drill delete; stored personal data is Atlassian account IDs only) — verify copy with `node scripts/check-listing.mjs`.
- Marketplace field limits, verified 11 Dec: name ≤60, tagline ≤130, summary ≤250, More details ≤1000, highlight title ≤50, highlight summary ≤220, caption ≤220; logo 144×144, banner 1120×548, highlight shot 1840×900 + 580×330 crop; 3 highlights required.

## 7. Waiting on a human
- **Apoorv (site admin of `chowdharyapoorv26txg.atlassian.net`):** open the Judge production installation link (Developer Console → Distribution for `f3be7939-4a5e-4b32-a692-a221f60ea409`, shared in chat) as site admin to install FireDrill onto `chowdharyapoorv26txg.atlassian.net` (appears automatically in `My Software Team` / `KAN` once installed; no need to add Pratun to any team/group). Also enable Rovo on that site if using the Rovo coach there.
- **Whole team (before submitting):** pick the **Devpost Representative** — the rules pay the prize to that one person, who then allocates it — agree the split in writing, and pick **4 of 6** participation-swag names.
- **P1:** support email for `docs/privacy.html` & `docs/LISTING.md`; enable GitHub Pages; add teammates to Developer Space `Auenchanters FireDrill`; decide whether to wire `scripts/check-listing.mjs` into `package.json` (P1 owns that file).
- **P1 after 22 Dec:** keep the deployment and the install link alive until at least **3 Feb 2027** — judging runs 5 Jan to 3 Feb.
- **P4:** **FD-038** watch session recordings (V15).

## 8. Environment notes
- Live deployed dev site: `https://one-atlas-snol.atlassian.net/jira` (Judge App ID `f3be7939-4a5e-4b32-a692-a221f60ea409`, v2.1.0, Jira + Confluence installed, Rovo enabled). MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- **`static/main-ui` has its own `node_modules`.** A fresh clone needs `npm ci` there as well as at the root, or `npm run ui:build` falls back to the root TypeScript 7 and dies on `TS5102: Option 'baseUrl' has been removed`. The UI pins TypeScript ^5.8.2 on purpose.
- **Local UI preview works without Forge:** `npm --prefix static/main-ui run dev` → `http://localhost:5173` runs the whole app against `lib/localPreview.ts` with the demo drills. `.claude/launch.json` starts the same server from Claude Code's preview pane. QA at 1280px.
- Forge CLI `16.1.0` authenticated as `pratungamer@gmail.com` on Pratun's Mac. Apoorv's Windows 11 relay box (`C:\Users\Lenovo\FireDrill`, Node v26.13.1) has **no Forge CLI**; clone with a short path there, since a deep one fails with "Filename too long".
- `node scripts/check-listing.mjs` must stay green whenever `docs/LISTING.md` changes. `Pratun`'s `gh` token has no `workflow` scope, so do not touch `.github/workflows/*` without re-authing with `-s workflow`.

## 9. Usage at handoff
Pratun: Antigravity session · Apoorv: 5-hour ~20%, weekly ~5%, context ~35%.
