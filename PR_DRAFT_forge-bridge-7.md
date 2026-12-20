# FD-059: upgrade @forge/bridge to 7.5 and clear every npm audit warning

Base: `claude/firedrill-audit-2026-12-15` (or `main` once the audit PR merges). Draft.

Before:
The Custom UI used `@forge/bridge` 5.17.0. `npm audit` reported 12 findings in the UI (5 high) and 9 in the root, and `npm ci` and test runs printed warnings.

After:
The Custom UI uses `@forge/bridge` 7.5.0 and behaves the same. `npm audit` reports 0 in both trees, and `npm ci`, the tests and the UI build print no warnings.

How:
Bumped the bridge and cast `invoke`'s result back to `T` in `lib/api.ts` (the wrapped `{ body, metadata }` shape only comes back when a metadata argument is passed, which we never do). npm `overrides` pin patched versions of the flagged transitive packages; in the root they're only used by `@forge/manifest`'s validators, and in the UI none reach the bundle, which builds byte-for-byte the same. `vitest.config.mts` silences Node's `node:sqlite` experimental warning in test workers.

Checks: 276/276 tests and typecheck on both editions, UI build and listing check pass from a fresh clone. Forge CLI 16.1's client-side linters are clean on both editions. Still needs a login: full `forge lint` (scope check), a dev deploy and a click-through.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
