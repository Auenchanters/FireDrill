# HANDOFF

## 1. Status
- 11 Dec 2026, ~13:26 IST. Handed off by: Pratun.
- Last commit: see `git log -1` (local `main` is ahead of `origin/main` because `PeelP50OP` has read-only access and `git push` returned 403).
- Tests: **green**, 60 passing across 8 test files (`npm test`); `npm run typecheck` clean; `npm run build:judge` clean.

## 2. Goal right now
**13 Dec milestone "contracts working" (pure TypeScript in `src/shared/` + `src/demo/`) is now green.**
Next up: scaffold `static/main-ui` (**FD-050**) so `npm run ui:build` works, and implement Forge backend services (**FD-015** `db.ts`, **FD-017** `demo.ts`, **FD-022..025**) + **FD-003** once app IDs exist.

## 3. Done this session
- **FD-012** (`56afc6f`): `src/shared/engine.ts` (`startState`, `applyChoice`, `servicesAfter`) + `test/shared/engine.test.ts` (6 tests).
- **FD-013** (`9ef747a`): `src/shared/score.ts` (`scoreAttempt`, `band`, `BAND_LABELS`) + `test/shared/score.test.ts` (6 tests including all 4 DRILL-101 must-pass paths).
- **FD-014** (`75804b7`): `src/shared/validate.ts` (`validateScenario`) + `test/shared/validate.test.ts` (29 tests: DRILL-101 + pass/fail for all 14 rules).
- **FD-020** (`2ea5dbd`): `src/shared/matcher.ts` (`normalise`, `matchIncidents`) + `test/shared/matcher.test.ts` (6 tests including all 4 must-pass queries).
- **FD-021** (`5ad831c`): `src/shared/readiness.ts` (`readiness`) + `test/shared/readiness.test.ts` (2 tests; alphabetical sort only).
- **FD-030** (`a98bbea`): `src/shared/format.ts` (action + live-mode text templates, fenced JSON wrapper) + `test/shared/format.test.ts` (5 tests).
- **FD-016** (`a889dfe`): `src/demo/drills/DRILL-102.json`, `src/demo/drills/DRILL-103.json`, `src/demo/attempts.json` + expanded `test/demo/demo-data.test.ts` (validates all 3 drills and checks `2 of 5`, `0 of 3`, `2 of 2` readiness).

## 4. In progress
Nothing half done.

## 5. Next steps, in order
1. **Push local commits to `origin/main`:** grant `PeelP50OP` write/push permission on `Auenchanters/FireDrill` (or push from a teammate account with write access).
2. **FD-050** `static/main-ui`: React 18 + Vite + TypeScript + Atlaskit shell, `App.tsx` routing (`firedrill-war-room` vs `firedrill-issue-panel`), `lib/api.ts`, and `static/icons/firedrill.svg` (**FD-055** asset needed by manifest).
3. **FD-015** `src/services/db.ts` (Forge SQL schema + helpers) & **FD-017** `src/services/demo.ts` (`loadDemo` / `clearDemo` using `DRILL-101..103`, `incidents.json`, `responders.json`, `attempts.json` with relative `daysAgo` dates). Confirm `@forge/sql` API with Forge MCP first (V2).
4. **FD-022..FD-025** `src/services/{jira,graph,confluence}.ts` (V7 Graph proof first).
5. **FD-031..FD-036** `src/actions/*`, `skills/incident-to-drill/SKILL.md` placeholders (**FD-034**), `src/triggers/liveMode.ts`.
6. **FD-003** + Day-1 checks V1/V4 once `editions.json` has both registered app IDs.

## 6. Decisions and facts learned
- `tsconfig.json` targets `ES2022` without `"DOM"`, so `structuredClone` is not in the TS lib (use `JSON.parse(JSON.stringify(...))` or object spreads in pure tests).
- `src/demo/attempts.json` stores `daysAgo` offsets so `FD-017` (`loadDemo`) can materialize `completedAt` timestamps relative to `new Date()`, keeping all seeded attempts inside the 90-day readiness window.
- `validateScenario` checks `node.nodeId === key` in `nodes` in addition to the 14 blueprint rules.

## 7. Waiting on a human
- **Repo admin / P1:** grant write access on `Auenchanters/FireDrill` to `PeelP50OP` so local commits can be pushed to `main`.
- **P1 (Utkarsh):** Forge CLI install, `forge login`, `forge register` ×2 → `editions.json` app IDs, team dev site + Rovo (V13) + demo Jira/Confluence content, **FD-00A** Official Rules.
- **P4:** **FD-038** watch the session recordings (fill section 2.7).

## 8. Environment notes
- `npm test`, `npm run typecheck`, `npm run build:judge`, `npm run build:marketplace` all run cleanly locally.
- `git push` currently fails with `403` (`Permission to Auenchanters/FireDrill.git denied to PeelP50OP`).
- `npm run ui:build` and `deploy:*` still fail until `static/main-ui` exists (**FD-050**).

## 9. Usage at handoff
N/A (Antigravity session).
