# HANDOFF

## 1. Status
- 11 Dec 2026, ~14:05 IST. Handed off by: Pratun.
- Last commit: see `git log -1` (pushed to `origin/main`).
- Tests & builds: **green** — `npm test` (60/60 passing across 8 files), `npm run typecheck` clean, `npm run ui:build` clean (`static/main-ui/dist`), `npm run build:judge` & `build:marketplace` clean.

## 2. Goal right now
**13 Dec milestone "contracts working" (pure `src/shared/`, `src/demo/`, and `static/main-ui` shell + War Room) is DONE.**
Next milestone: **16 Dec "minimum winning version on team site"** — build the Forge backend (`src/services/*`, `src/resolvers/index.ts`, `src/actions/*`, `src/triggers/liveMode.ts`), install Forge CLI, register both app IDs into `editions.json`, and run Day-1 proofs (**FD-003**, **FD-004**, V1–V15).

## 3. Done this session
- Pure shared contracts (`src/shared/` + `src/demo/`): **FD-012** (`56afc6f`), **FD-013** (`9ef747a`), **FD-014** (`75804b7`), **FD-020** (`2ea5dbd`), **FD-021** (`5ad831c`), **FD-030** (`a98bbea`), **FD-016** (`a889dfe`).
- **FD-034 (prep) & FD-055 (icon)** (`84cd28d`): filled schema + `DRILL-101` example in `skills/incident-to-drill/SKILL.md`; created `static/icons/firedrill.svg`.
- **FD-050 + FD-040..FD-043** (`ecd7769`): scaffolded `static/main-ui/` (React 18 + Vite + TypeScript + `@forge/bridge` + `@atlaskit/tokens`) with typed wrappers for all 14 resolvers, standalone local preview adapter, War Room dark cockpit, animated layered `BlastMap`, `DebriefPanel`, `DrillLibrary` (with live `validateScenario` ticks), `ReadinessTab`, `SettingsTab`, `OnboardingBanner`, and `IssuePanel`. Verified **V8** (`rovo.open`) in `docs/BLUEPRINT.md`.

## 4. In progress
- Waiting for user to finish signing into Atlassian (`pratungamer@gmail.com`) in the open browser pane to set up their free developer site (`go.atlassian.com/cloud-dev`) and Forge API token.

## 5. Next steps, in order
1. **Forge CLI & site setup (Section 22):** install `@forge/cli@latest`, create API token on `id.atlassian.com` as `pratungamer@gmail.com`, `forge login`, create dev site at `go.atlassian.com/cloud-dev`, and register App ID #1 (judge) + App ID #2 (marketplace) into `editions.json` (or pull P1's IDs once committed).
2. **Backend packages + FD-015 & FD-017:** install `@forge/api`, `@forge/resolver`, `@forge/sql` (verify V2 via Forge MCP / `forge module add` first), then build `src/services/db.ts`, `src/services/editionFlags.ts`, and `src/services/demo.ts` (`loadDemo` / `clearDemo`, idempotent).
3. **FD-022..FD-025:** `src/services/jira.ts` (`isIncident`, JQL, ADF→text, comments), `src/services/graph.ts` (V7 proof as user -> `docs/GRAPH_NOTES.md`), `src/services/confluence.ts` (judge-only).
4. **FD-031..FD-033 & FD-036:** implement all 6 handlers in `src/actions/*` + `src/triggers/liveMode.ts` (verify V5, V6, V10).
5. **Resolvers (`src/resolvers/index.ts`):** implement all 14 resolvers matching `static/main-ui/src/lib/api.ts`.
6. **FD-003 & FD-004:** `npm run build:judge && forge lint && forge deploy` (V1, V3, V4), install on dev site (V11), verify War Room + Rovo + MCP (V9) + Teamwork Graph (V7).

## 6. Decisions and facts learned
- **V8 verified** from `@forge/bridge` v5 declarations: `rovo.open({ type: 'forge', agentKey: 'firedrill-coach-agent', agentName: 'FireDrill Incident Coach', prompt })` and `rovo.isEnabled()`.
- `static/main-ui` uses `base: './'` in `vite.config.ts` for Forge Custom UI iframes, and `view.theme.enable()` for Jira light/dark `--ds-*` tokens.
- `static/main-ui/src/lib/localPreview.ts` runs outside Jira iframes (`window.self === window.top`) so the full UI can be tested via `npm --prefix static/main-ui run dev` before backend deploy; inside Jira it strictly calls `@forge/bridge` `invoke()`.

## 7. Waiting on a human
- **Pratun:** finish Atlassian sign-in (`pratungamer@gmail.com`) in the browser pane → get free dev site (`go.atlassian.com/cloud-dev`) + Forge API token.
- **P1 (Utkarsh):** `forge register` ×2 → `editions.json` app IDs, team dev site + Rovo (V13) + demo SHOP/OPS content, **FD-00A** Official Rules.
- **P4:** **FD-038** watch session recordings (fill section 2.7).

## 8. Environment notes
- Git & GitHub CLI authenticated as **Pratun** with push access to `Auenchanters/FireDrill`.
- Node on this laptop is `v26.13.1`; `@forge/cli` is not installed globally yet.
- `npm test`, `npm run typecheck`, `npm run ui:build`, `npm run build:judge`, `npm run build:marketplace` all pass.

## 9. Usage at handoff
N/A (Antigravity session).
