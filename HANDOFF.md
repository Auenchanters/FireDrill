# HANDOFF

## 1. Status
- 11 Dec 2026, ~12:45 IST. Handed off by: Utkarsh (P1), initial repo setup.
- Last commit: the initial setup commit on `main` (see `git log -1`).
- Tests: **green**, 5 passing (`npm test`); `npm run typecheck` clean.

## 2. Goal right now
Reach the **13 Dec milestone "contracts working"**: engine, score, validator and matcher pass their must-pass
tests (BLUEPRINT sections 7 to 10). These are pure TypeScript in `src/shared/`: no Forge account needed.
In parallel, humans finish the Forge setup so FD-003 ("Hello FireDrill" on the team site) can land.

## 3. Done this session
- Repo scaffold (FD-001), editions + build script + package scripts (FD-002), `src/shared/types.ts` (FD-010),
  `src/demo/drills/DRILL-101.json` + loading test (FD-011), `src/demo/incidents.json` + `responders.json` (part of FD-016).
- Team rules: `AGENTS.md` (blueprint section 31 + relay, Pickup and Handoff protocols), `CLAUDE.md` (imports
  AGENTS.md and this file), `docs/STATUS.md` ticket board, `README.md`.
- Claude Code tooling in `.claude/`: status line (`statusline.mjs`) records 5h/weekly usage to `.claude/usage.json`;
  hook `hooks/usage-guard.mjs` (UserPromptSubmit + PostToolBatch) tells Claude to hand off at 95%;
  skills `/pickup` and `/handoff`.
- `manifest.template.yml` (section 18), `skills/incident-to-drill/SKILL.md` (section 20 text, placeholders unfilled).
- CI: `.github/workflows/ci.yml` runs typecheck + tests on every push to `main` and on PRs.

## 4. In progress
Nothing half done.

## 5. Next steps, in order
1. **FD-012** `src/shared/engine.ts`: `startState`, `applyChoice`, `servicesAfter` (section 7) with tests in
   `test/shared/engine.test.ts`: state transitions, trap → services down, fix → all healthy, loops, both errors,
   input never mutated.
2. **FD-013** `src/shared/score.ts` (section 8) with the four DRILL-101 must-pass tests.
3. **FD-014** `src/shared/validate.ts` (section 9): one pass + one fail test per rule (14 rules).
4. **FD-020** `src/shared/matcher.ts` (section 10) with the must-pass tests on `src/demo/incidents.json`.
5. **FD-030** `src/shared/format.ts` (section 13 templates), then **FD-021** readiness, then **FD-016**
   (`DRILL-102.json`, `DRILL-103.json` from the section 21 tables; they must pass `validateScenario`).
6. As soon as app IDs exist: **FD-003** + Day-1 checks V1 and V4 (`forge lint` on the generated judge manifest).

## 6. Decisions and facts learned
- **Relay on `main`** replaces the branch-per-role plan (BLUEPRINT section 5 updated).
- `HANDOFF.md` lives at the repo root and **is committed**; it overrides anyone's personal `.claude/handoff.md` rule.
- `manifest.yml` and `src/services/edition.generated.ts` are **gitignored** (generated; committing them would
  flip editions between teammates). Run `npm run build:judge` after cloning.
- `scripts/build-manifest.mjs` gained one line, `mkdirSync('src/services', …)`: the blueprint version crashed
  on a fresh clone because that folder doesn't exist yet.
- Vitest config is `vitest.config.mts` (not `.ts`) to avoid Vite's "ESM in CommonJS" warning without setting
  `"type": "module"` in package.json (unverified how that would affect Forge bundling, so not done).
- Usage guard threshold: 95% of the 5-hour **or** weekly limit. Claude Code only exposes these numbers to the
  status line (`rate_limits.*.used_percentage`, claude.ai Pro/Max/Ultra only), never to hooks: hence the file.
- Installed versions: TypeScript 7.0.2, vitest 5.1.2.

## 7. Waiting on a human
- **P1 (Utkarsh):** install the Forge CLI (`npm install -g @forge/cli@latest`; not on this machine yet), create
  an API token, `forge login`, `forge register` **twice** → put both app IDs into `editions.json`.
- **P1:** team developer site at go.atlassian.com/cloud-dev with Jira + Confluence, all six as admins; turn on
  Rovo (V13); demo Jira content (section 21: project SHOP, Confluence space OPS).
- **P1:** FD-00A read the Official Rules; draw lots for the 4 swag names.
- **P4:** FD-038 watch the session recordings (fill section 2.7).
- **Everyone:** BLUEPRINT section 22 setup (Node 22/24, Forge CLI, own dev site, Forge MCP for your agent).

## 8. Environment notes
- The GitHub repo is **public**: never commit tokens, `.env` or site passwords.
- Usage guard works in the **terminal** Claude Code (needs a recent version: the hook uses `args` exec form).
  Desktop app: Claude uses its `get_usage` tool. Other agents: say "handoff" yourself near 95%.
- `npm run ui:build` and the `deploy:*` scripts fail until `static/main-ui` exists (FD-050).
- Windows: `.gitattributes` forces LF line endings; leave it.

## 9. Usage at handoff
5-hour 46% · weekly 40% (Pro plan).
