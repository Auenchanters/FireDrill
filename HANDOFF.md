# HANDOFF

## 1. Status
- 11 Dec 2026, ~15:08 IST. Handed off by: Pratun (Antigravity session).
- Last commit: see `git log -1` (fixed CI failure from `eb01143`).
- Tests & builds: **green** — `npm test` (**70/70** passing across 11 files), `npm run typecheck` clean (including fresh-clone checkout without pre-built `edition.generated.ts`), `npm run ui:build` clean, `npm run build:judge` & `build:marketplace` clean. `forge lint` not yet run (blocked on `forge login`).

## 2. Goal right now
Reach the **16 Dec "minimum winning version on team site"** milestone (BLUEPRINT section 1). All application code is now built and unit-tested locally (`src/shared/`, `src/demo/`, `static/main-ui/`, `src/services/`, `src/actions/`, `src/triggers/`, `src/resolvers/`). Next goal: authenticate Forge CLI, register the two app IDs, run `forge lint` + `forge deploy`, install on an admin-owned dev site with Rovo, and verify end-to-end.

## 3. Done this session
- **Pure shared contracts & demo data (13 Dec milestone):**
  - `56afc6f` **FD-012**: `src/shared/engine.ts` + `test/shared/engine.test.ts` (6 tests).
  - `9ef747a` **FD-013**: `src/shared/score.ts` + `test/shared/score.test.ts` (6 tests; all 4 DRILL-101 must-pass paths).
  - `75804b7` **FD-014**: `src/shared/validate.ts` + `test/shared/validate.test.ts` (29 tests; pass/fail for all 14 rules).
  - `2ea5dbd` **FD-020**: `src/shared/matcher.ts` + `test/shared/matcher.test.ts` (6 tests; all 4 must-pass queries).
  - `5ad831c` **FD-021**: `src/shared/readiness.ts` + `test/shared/readiness.test.ts` (2 tests; alphabetical sort only).
  - `a98bbea` **FD-030**: `src/shared/format.ts` + `test/shared/format.test.ts` (5 tests).
  - `a889dfe` **FD-016**: `src/demo/drills/DRILL-102.json`, `DRILL-103.json`, `src/demo/attempts.json` + `test/demo/demo-data.test.ts`.
- **Skill, icon & Custom UI:**
  - `84cd28d` **FD-034 (prep) & FD-055 (icon)**: filled schema + `DRILL-101` example in `skills/incident-to-drill/SKILL.md`; created `static/icons/firedrill.svg`.
  - `ecd7769` **FD-050, FD-040..FD-043**: `static/main-ui/` (React 18 + Vite + TS + `@forge/bridge` + `@atlaskit/tokens`), typed `lib/api.ts` (all 14 resolvers) + `localPreview.ts`, `WarRoom.tsx`, `BlastMap.tsx`, `DebriefPanel.tsx`, `DrillLibrary.tsx`, `ReadinessTab.tsx`, `SettingsTab.tsx`, `OnboardingBanner.tsx`, `IssuePanel.tsx`. Recorded **V8** in `docs/BLUEPRINT.md`.
- **Full Forge backend:**
  - `76c3461` **FD-015, FD-017**: installed `@forge/api`, `@forge/resolver`, `@forge/sql`; added `src/services/{db,demo,editionFlags}.ts`, `src/runtime.d.ts`. Recorded **V2** (`@forge/sql` API) in `docs/BLUEPRINT.md`.
  - `62ab4e5` **FD-022..FD-025**: `src/services/{jira,graph,confluence,incidents}.ts` + `test/services/jira-helpers.test.ts` (4 tests).
  - `f3cbb6d` **FD-031..FD-033, FD-036 + resolvers**: 6 handlers in `src/actions/*` + `test/actions/save-drill.test.ts` (3 tests); `src/triggers/liveMode.ts` + `test/triggers/live-mode.test.ts` (3 tests); all 14 resolvers in `src/resolvers/index.ts`.
- **CI fix (this commit):** added `scripts/ensure-edition.mjs` and wired it into `package.json` `test` and `typecheck` so fresh checkouts/CI generate `src/services/edition.generated.ts` if missing without overwriting an existing marketplace build.

## 4. In progress
- **FD-015, FD-017, FD-022..025, FD-031..033, FD-036** are all implemented & unit-tested locally, marked `doing (Pratun)` in `docs/STATUS.md` pending live `forge lint`, `forge deploy`, and click-through on Jira.
- Blocked on first deploy: `forge login` has not been run yet (user is on `https://id.atlassian.com/manage-profile/security/api-tokens` to create a Forge API token), and `editions.json` still holds `REPLACE-JUDGE-ID` / `REPLACE-MARKETPLACE-ID`.

## 5. Next steps, in order
1. **Authenticate Forge CLI:** create an Atlassian Forge API token at `id.atlassian.com` → Security → API tokens → Create API token with scopes → Forge, then run `forge login -u <email>`.
2. **Register App IDs (`editions.json`):** run `forge register` twice (Judge edition + Marketplace edition) and commit the two IDs into `editions.json` (coordinate with P1 so the team shares one pair of IDs).
3. **Verify manifest & deploy (`FD-003`, V1–V4):** run `npm run build:judge && forge lint`. If `sql:` or `rovo:skill` or `app.rovo` reports syntax issues, update `manifest.template.yml` (check `forge module add` for exact `sql:` syntax), record V1–V4 in `docs/BLUEPRINT.md` section 30, then run `npm run deploy:judge`.
4. **Install on an admin-owned dev site (V11, V13):** install onto a free developer site (`go.atlassian.com/cloud-dev` with Jira + Confluence + Rovo enabled) OR have Apoorv promote `pratungamer@gmail.com` to admin and enable Rovo + Confluence on `chowdharyapoorv26txg.atlassian.net`.
5. **Live verification & Day-1 proofs (`FD-004`, V5–V10, `FD-034`, `FD-035`, `FD-051..054`, `FD-057`):**
   - Click through Onboarding → Load Demo Drills → play `DRILL-101` (55 gap & 100 ready) → Drill Library → Readiness → Settings → Issue Panel.
   - Verify Teamwork Graph query as user (**V7** → `docs/GRAPH_NOTES.md`).
   - Test Rovo agent ("Turn INC-251 into a FireDrill drill", **V5/V6**) + External MCP in Claude Code (**V9**) + Live Mode trigger on a new `incident`-labeled issue (**V10**).

## 6. Decisions and facts learned
- **Why CI failed on `eb01143`:** `.github/workflows/ci.yml` runs `npm ci && npm run typecheck && npm test` on a fresh checkout where gitignored `src/services/edition.generated.ts` did not exist (`TS2307`). Fixed via `scripts/ensure-edition.mjs` invoked by `npm run typecheck` and `npm test` (generates judge edition only if missing; preserves existing marketplace edition).
- **V2 (`@forge/sql` SDK):** `sql.prepare<T>(q).bindParams(...).execute()` returns `{ rows }`; `migrationRunner.enqueue(name, ddl).run()` is idempotent via `__migrations`. Exact `sql:` manifest block still needs `forge lint`.
- **V8 (`@forge/bridge` v5):** `rovo.open({ type: 'forge', agentKey: 'firedrill-coach-agent', agentName: 'FireDrill Incident Coach', prompt })` and `rovo.isEnabled()`.
- **Jira Cloud JQL:** uses `POST /rest/api/3/search/jql` (`src/services/jira.ts`).
- **Site check (`chowdharyapoorv26txg.atlassian.net`):** `pratungamer@gmail.com` currently has regular Jira user access only (not site/org admin), no Confluence/Rovo enabled, and only spaces `SAM1`/`KAN` (no `SHOP`).

## 7. Waiting on a human
- **Pratun / P1 (Utkarsh):** run `forge login`, put Judge + Marketplace App IDs into `editions.json`, and ensure a dev site (`go.atlassian.com/cloud-dev` or `chowdharyapoorv26txg.atlassian.net`) has admin access + Rovo + Confluence + `SHOP`/`OPS` demo content.
- **P1:** **FD-00A** Official Rules check (V14).
- **P4:** **FD-038** watch session recordings (fill section 2.7, V15).

## 8. Environment notes
- Forge CLI `16.1.0` installed globally on this machine (`usage-analytics = false`). Local Node is `v26.13.1` (Forge CLI warns it officially supports Node 22.x or 24.x — switch to Node 22/24 if `forge deploy`/`forge tunnel` hits issues).
- GitHub CLI `Pratun` token has scopes `gist, read:org, repo` (no `workflow` scope, so do not modify `.github/workflows/*` without re-authing with `-s workflow`).
- All local commands green: `npm test` (70/70), `npm run typecheck`, `npm run ui:build`, `npm run build:judge`, `npm run build:marketplace`.

## 9. Usage at handoff
N/A (Antigravity session).
