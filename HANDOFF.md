# HANDOFF

## 1. Status
- 11 Dec 2026, ~14:44 IST. Handed off by: Pratun.
- Last commit: see `git log -1` (pushed to `origin/main`).
- Tests & builds: **green** — `npm test` (**70/70** passing across 11 files), `npm run typecheck` clean, `npm run ui:build` clean, `npm run build:judge` & `build:marketplace` clean.

## 2. Goal right now
The **entire full-stack codebase** (pure `src/shared/`, `src/demo/`, `static/main-ui/`, Forge SQL `db.ts`, `demo.ts`, `jira.ts`, `graph.ts`, `confluence.ts`, `incidents.ts`, all 6 Rovo/MCP `src/actions/*`, `src/triggers/liveMode.ts`, and all 14 `src/resolvers/index.ts` resolvers) is now implemented, typechecked, and unit-tested locally.
**Immediate blocker to first deploy (FD-003, V1–V11):** `forge login` (needs an Atlassian Forge API token for `pratungamer@gmail.com`) and registering Judge + Marketplace App IDs into `editions.json`.

## 3. Done this session
- Pure contracts & demo data: **FD-012** (`56afc6f`), **FD-013** (`9ef747a`), **FD-014** (`75804b7`), **FD-020** (`2ea5dbd`), **FD-021** (`5ad831c`), **FD-030** (`a98bbea`), **FD-016** (`a889dfe`).
- Skill & icon: **FD-034** schema/example + `static/icons/firedrill.svg` (`84cd28d`).
- Custom UI: **FD-050** + **FD-040..FD-043** + UI screens for Library/Readiness/Settings/Onboarding/IssuePanel (`ecd7769`), **V8** verified.
- Installed `@forge/cli@16.1.0` globally and `@forge/api`, `@forge/resolver`, `@forge/sql` in root `package.json`.
- Data layer (**FD-015**, **FD-017**): `src/services/editionFlags.ts`, `src/services/db.ts` (5 MySQL tables + idempotent `migrationRunner` + 14 helpers), `src/services/demo.ts`. Verified **V2** `@forge/sql` SDK API.
- Context services (**FD-022..FD-025**): `src/services/jira.ts` (`adfToText`, `textToAdf`, `isIncident`, dynamic JQL via `/rest/api/3/search/jql`, `extractTrapAndFix`, comments) + `test/services/jira-helpers.test.ts`; `src/services/graph.ts` (asUser only, graceful `[]`); `src/services/confluence.ts` (`isJudgeEdition()` gated); `src/services/incidents.ts`.
- Backend handlers (**FD-031..FD-033**, **FD-036**, resolvers): all 6 `src/actions/*` + `test/actions/save-drill.test.ts`; `src/triggers/liveMode.ts` + `test/triggers/live-mode.test.ts`; all 14 resolvers in `src/resolvers/index.ts`.

## 4. In progress
- User signed into Atlassian (`pratungamer@gmail.com`) in the browser pane (`home.atlassian.com` shows Jira site `chowdharyapoorv26txg.atlassian.net`). Waiting for a Forge API token (`id.atlassian.com` → Security → API tokens → Create API token with scopes → Forge) to run `forge login`, `forge register` ×2 (or pull P1's IDs), `forge lint`, and `forge deploy`.

## 5. Next steps, in order
1. **Authenticate Forge CLI:** run `forge login` with `pratungamer@gmail.com` + Atlassian Forge API token.
2. **App IDs (`editions.json`):** confirm with P1 (Utkarsh) whether to register App IDs #1 (Judge) and #2 (Marketplace) now via `forge register` ×2 or pull P1's IDs.
3. **Manifest lint & deploy (FD-003, V1–V4):** `npm run build:judge && forge lint` (verify `sql:` syntax with `forge module add` if lint flags it, check `rovo:skill` + `app.rovo`), then `npm run deploy:judge`.
4. **Install & Day-1 proofs (FD-004, V5–V11):** install on a free developer site (`go.atlassian.com/cloud-dev`), verify War Room / Library / Readiness / Issue Panel click-through, Teamwork Graph query as user (**V7** → `docs/GRAPH_NOTES.md`), Rovo agent drill draft (**V5/V6**), External MCP in Claude Code (**V9**), and Live Mode trigger (**V10**).

## 6. Decisions and facts learned
- **V2 (`@forge/sql` API):** `sql.prepare<T>(q).bindParams(...).execute()` returns `{ rows }`; `migrationRunner.enqueue(name, ddl).run()` is idempotent and checkpoints in `__migrations`.
- Jira Cloud JQL search uses `POST /rest/api/3/search/jql` with `{ jql, maxResults, fields }` (replacing deprecated `/rest/api/3/search`).
- `src/runtime.d.ts` declares `console` for Node 22 so root `tsc --noEmit` stays strict with `"lib": ["ES2022"]` and zero extra `@types` deps.

## 7. Waiting on a human
- **Pratun:** generate an Atlassian Forge API token (`id.atlassian.com` → Security → API tokens → Create API token with scopes → Forge) and run `forge login` (or confirm whether to spin up a fresh `go.atlassian.com/cloud-dev` site vs using `chowdharyapoorv26txg.atlassian.net`).
- **P1 (Utkarsh):** confirm `editions.json` app IDs (`forge register` ×2) + **FD-00A** Official Rules.
- **P4:** **FD-038** watch session recordings (fill section 2.7).

## 8. Environment notes
- Forge CLI `16.1.0` installed globally (`forge settings set usage-analytics false` done). Note: Node on this laptop is `v26.13.1`, and Forge CLI prints a warning that it officially supports Node 22.x or 24.x (switch to Node 22/24 via nvm if `forge tunnel` hits compatibility issues).
- All local commands green: `npm test` (70/70), `npm run typecheck`, `npm run ui:build`, `npm run build:judge`, `npm run build:marketplace`.

## 9. Usage at handoff
N/A (Antigravity session).
