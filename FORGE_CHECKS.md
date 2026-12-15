# Forge checks (15 Dec 2026, branch claude/firedrill-forge-bridge-7)

## Done here, both editions (judge and marketplace)
- Forge CLI 16.1.0's own linters (`@forge/lint` 6.4.2), run directly because `forge lint` itself needs a login:
  15 of 16 ran with **0 errors, 0 warnings**: full manifest schema, handler exports, permissions,
  CSP and egress, storage modules, invoke endpoints, frame component, LLM module, function timeouts,
  Teamwork Graph, deprecated APIs and app-managed permissions.
  A test with a deliberately broken handler was caught, so the linters really ran.
- Not run: the scope linter (`PermissionLinter`). It downloads the scope list from developer.atlassian.com, which this environment can't reach.
- From a fresh clone: `npm ci` (both trees, no warnings), `npm audit` 0 in both, `build:judge` / `build:marketplace`,
  `typecheck`, 276/276 tests, UI `tsc` + `ui:build`, `check-listing.mjs` 13/13, and `vite preview` serving the built UI (index and assets return 200).
- The built UI is the same for both editions; only `manifest.yml` and `edition.generated.ts` differ (in `build/`).

## Needs your Atlassian login (run on your machine, inside the repo)
```
npm ci && npm --prefix static/main-ui ci
npm run build:judge          # or build:marketplace
npm run ui:build
forge lint                   # full lint, including the scope check
forge deploy -e development  # or: npm run deploy:judge
```
Then on the dev site: open the FireDrill project page and an issue panel, check the Library loads, play a drill to the end,
save Settings, and confirm the Jira theme applies with no errors in the browser console.
