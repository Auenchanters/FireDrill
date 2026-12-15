# FireDrill audit, 15 Dec 2026

Pulled `main` at `167b86f` on 15 Dec 2026, 06:53 UTC (12:23 PM IST). See `PULLED_AT.md`.
Branch: `claude/firedrill-audit-2026-12-15`.

**Verification (15 Dec, 2:15 to 2:30 PM IST):** on both editions, `npm run typecheck` is clean and `npm test` passes **276/276** (240 before, plus 36 new). `npm run ui:build` (with the UI's own `tsc`) and `scripts/check-listing.mjs` (13/13) pass. The three regression tests for H1, H2 and L1 were checked to fail on the old code. `main` was re-pulled at 2:14 PM IST and was still `167b86f`. Not deployed and `forge lint` not run, because the manifest is unchanged.

Ranked most to least important.

| # | Severity | Finding | State |
|---|----------|---------|-------|
| H1 | High | Server publishes any drill without validating it | Fixed, test added |
| H2 | High | Draft previews are stored as practice and count once the drill is published | Fixed, test added |
| M1 | Medium | Any Jira user can change settings, publish drills and load or clear demo data | Optional fix on a separate branch, team decision |
| M2 | Medium | CI only checks the judge edition and never builds the UI | Fixed |
| M3 | Low (was Medium) | Known advisories in dependencies (5 high in the UI tree) | Cleared on branch `claude/firedrill-forge-bridge-7`: npm `overrides` pin patched versions, `npm audit` reports 0 in both trees |
| L1 | Low | One unreadable drill row breaks the whole Library | Fixed, test added |
| L2 | Low | Drill IDs past DRILL-9999 would never validate | Fixed, test added |
| T1 | Low | Settings, context, not-found paths and most validator shape rules had no tests | 33 tests added |
| L3 | Low | Live Mode and drafts visibility (already in SECURITY.md) | Documented |

## H1: server publishes any drill without validating it

`publishDrill` in `src/resolvers/index.ts` set a drill to `published` for any `drillId`. Only the Library UI disabled the Publish button for drills that fail `validateScenario`. Anyone calling the resolver directly (or a future UI path) could publish a broken scenario, and published drills feed Live Mode comments and the Rovo MCP answers.

Fix: the resolver loads the drill, runs `validateScenario`, and returns `{ ok: false, errors }` when it fails or when the drill does not exist. The Library shows the errors. `localPreview.ts` does the same so local preview behaves like Forge.

## H2: draft previews count as practice after publish

`finishAttempt` stored every attempt. A reviewer playing a draft to check it wrote an attempt under that `drillId`. Publishing keeps the same `drillId`, so Readiness then showed the service as drilled, with `lastDrillAt` set to the preview time, before anyone had practised.

Fix: attempts are stored only when the drill is `published` (resolver and local preview). The player still gets the full debrief for a preview.

## M1: no admin role (team decision)

`saveSettings`, `publishDrill`, `loadDemoDrills` and `clearDemo` are open to every user who can open the project page. SECURITY.md already says this. An optional guard would check Jira `ADMINISTER_PROJECTS` (or `ADMINISTER`) via `/rest/api/3/mypermissions` as the user before those four calls. Not on this branch, because AGENTS.md asks for team agreement before changing a contract.

It is built and tested on a separate branch, `claude/firedrill-admin-guard` (one commit on top of this one; `0001-admin-guard.patch` in the delivery folder):
- an **Admins only** switch in Settings, **off by default**, so nothing changes for judges or current sites;
- when on, only users with Jira's global Administer Jira permission can publish, change settings or load/clear demo data; drafting, playing and dismissing the welcome banner stay open; turning the switch on or off also takes an admin;
- the check calls `GET /rest/api/3/mypermissions?permissions=ADMINISTER` as the user, which needs `read:jira-work` (already in the manifest, per Atlassian's REST docs), and treats any failure as "not an admin";
- adds `SettingsMap.adminOnly` and `canManage` on `getSettings` / `getContextInfo`; 4 integration tests; 280/280 on both editions.
It still needs one live check on a dev site with an admin and a non-admin account.

## M2: CI coverage

`.github/workflows/ci.yml` ran typecheck and tests for the judge edition only. Now:
- a `test` job runs for both `judge` and `marketplace` editions;
- a `ui` job installs both lockfiles, builds the Custom UI and runs `scripts/check-listing.mjs`.

## M3: dependency advisories

From `npm audit` on 15 Dec (read-only):
- `static/main-ui`: 12 findings, 5 high, all transitive through `@forge/bridge` 5.17.0 → `@atlaskit/adf-schema` (`prosemirror-view` below 1.42.3, XSS; `linkify-it`, ReDoS).
- root: 9 moderate, through `@forge/api` 8.6.0 → `@forge/manifest` (`cheerio`/`css-what`, `glob`/`minimatch`). These are build-time only.

Checked on 15 Dec:
- `npm audit fix` without `--force` fixes none of them; it only rewrites lockfile metadata, so that change was dropped.
- The built UI bundle contains no `prosemirror` or `linkify` code (the UI only uses `@forge/bridge` for `invoke`), so the UI findings do not reach users. The root findings are in build tooling.
- The upgrade `@forge/bridge` 5 → 7 looked like the fix, so it was tried on branch `claude/firedrill-forge-bridge-7` (see below).

Upgrade result, 15 Dec (branch `claude/firedrill-forge-bridge-7`, on top of the audit branch):
- `@forge/bridge` 5.17.0 → 7.5.0 in `static/main-ui`. It does **not** clear the advisories: `npm audit` still reports 12 (7 moderate, 5 high), because 7.5.0 still depends on `@atlaskit/adf-schema` 56.x, which still pulls a vulnerable `prosemirror-view` through `@atlaskit/editor-prosemirror`. npm's only suggested fix is going back to 5.8.0. The root findings are unchanged (they come through `@forge/api`, not the bridge).
- One code change: since bridge 6, `invoke` is typed as `T | { body: T; metadata }`. The wrapped shape is only returned when a metadata argument is passed, and FireDrill passes none, so `callResolver` in `lib/api.ts` casts the result back to `T`. No runtime change.
- 276/276 tests and `typecheck` on both editions, UI `tsc` + `ui:build`, `check-listing.mjs` (13/13) all pass. The lazily loaded bridge chunk grows from 68.6 kB to 70.2 kB (22.1 kB gzip); still no `prosemirror` or `linkify` code in the bundle.
- Needs a live Forge check before merging: deploy to a dev site, open the project page and issue panel, and confirm resolver calls, the Jira theme and Rovo still work inside the iframe; run `forge lint`.
- On its own the upgrade is not a security fix; the overrides below are what clear the warnings.

Warnings cleared, 15 Dec (second commit on the same branch):
- npm `overrides` pin patched versions of the flagged transitive packages. Root: `css-what` ^8.1.0, `glob` ^15.0.5, `minimatch` ^11.0.13. UI: the same three plus `prosemirror-view` ^1.44.4 and `linkify-it` ^6.1.2. Both trees also pin `encoding-sniffer` ^1.0.2, which drops the deprecated `whatwg-encoding`, so `npm ci` prints no warnings either.
- `npm audit` now reports **0 vulnerabilities** in both the root and `static/main-ui`.
- Why this is safe: in the root these packages are only used by `@forge/manifest`'s validators (`cheerio` for HTML resources, `glob` for package checks); `@forge/api` only imports its types at runtime. A check that `cheerio` and `cheerio/slim` still load, decode buffers and run selectors, and that `glob` still matches files, passes on Node 22. In the UI, none of them reach the built bundle: the built files are byte-for-byte the same as before the overrides.
- Some overrides cross a major version that the parent package does not declare (`css-what` 8 under `css-select` 5, `linkify-it` 6 under `markdown-it` 14). If a future `@forge/*` release raises these itself, drop the matching override.
- Tests no longer print Node's experimental warning for `node:sqlite` (used by the Forge SQL mock); `vitest.config.mts` turns that one warning class off for test workers only.
- Forge lint: `forge lint` (CLI 16.1.0) needs an Atlassian login, so the CLI's own `@forge/lint` client-side linters were run directly on both editions: 15 of 16 ran with **0 errors and 0 warnings** (handler exports, full manifest schema, permissions, CSP/egress, storage, invoke endpoints, frame, LLM, timeouts, Teamwork Graph, deprecated APIs). The scope linter (`PermissionLinter`) could not run because it downloads the scope list from developer.atlassian.com, which this environment can't reach. A deliberately broken handler was caught, so the run is live.
- Still needs Apoorv's login: `forge lint` (full, includes the scope linter), `forge deploy -e development`, and a click-through on the dev site.

## L1: one bad row breaks the Library

`listDrills` and `getDrill` in `src/services/db.ts` ran `JSON.parse` on every row. One corrupt row threw and the Library and Readiness stopped loading. Now unreadable rows are logged and skipped.

## L2: drill ID ceiling

`DRILL_ID_RE` allowed 3 or 4 digits, but `nextDrillId` keeps counting, so from `DRILL-10000` on every new draft would have failed validation. It now allows up to 10 digits, which the `VARCHAR(16)` column holds.

## T1: test gaps

A coverage run showed `src/resolvers/index.ts` at 76% of statements and `src/shared/validate.ts` at 75%. Added integration tests for `saveSettings` limits (clamping, blank and wrong-type values), `getContextInfo`, missing drills and unfinished attempts, and the demo incident fallback, plus one test per validator shape message, since the validator now gates publishing.

## L3: already documented

Live Mode can name a matching incident hidden by issue-level security, and drafts are readable by every FireDrill user. Both are in SECURITY.md.

## Checked and fine

- Git history has no secrets or tokens.
- `privacy.reportPersonalData` batching: the Forge API handles more than 90 accounts itself.
- The support email in `docs/privacy.html` and `docs/LISTING.md` is intentional.

## Contract note

`publishDrill` now returns `{ ok: boolean; errors?: string[] }` instead of `{ ok: boolean }`. This is additive, and the Library and local preview are updated.

## How to check

```
npm ci && npm ci --prefix static/main-ui
npm run build:judge && npm run typecheck && npm test
npm run build:marketplace && npm run typecheck && npm test
npm run build:judge && npm run ui:build && node scripts/check-listing.mjs
```
