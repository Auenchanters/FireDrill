# @forge/bridge upgrade and zero warnings (15 Dec 2026)

Branch `claude/firedrill-forge-bridge-7` = audit branch + 2 commits. Both also apply cleanly on `claude/firedrill-admin-guard`. (Commit hashes changed after the handoff commit was added to the audit branch; the code is the same.)

1. FD-059: upgrade @forge/bridge to 7.5 in the UI
   - `@forge/bridge` 5.17.0 → 7.5.0 in `static/main-ui`. One cast in `lib/api.ts`: since bridge 6 `invoke` is typed `T | { body, metadata }`,
     but the wrapped shape only comes back when a metadata argument is passed, which FireDrill never does. No runtime change.
2. FD-059: clear every npm audit warning with pinned patched versions
   - npm `overrides`. Root: `css-what` ^8.1.0, `glob` ^15.0.5, `minimatch` ^11.0.13, `encoding-sniffer` ^1.0.2.
     UI: the same plus `prosemirror-view` ^1.44.4, `linkify-it` ^6.1.2.
   - `npm audit`: 0 in both trees (was 9 moderate in the root, 12 incl. 5 high in the UI). `npm ci` prints no warnings.
   - `vitest.config.mts`: turns off Node's experimental warning for `node:sqlite` in test workers, so test runs are silent.

Why the overrides are safe
- Root: these packages are only used by `@forge/manifest`'s validators; `@forge/api` only imports its types at runtime.
  `cheerio`, `cheerio/slim` and `glob` were exercised on Node 22 and work.
- UI: none of them reach the bundle. The built files are byte-for-byte the same as before the overrides.
- Some overrides cross a major version the parent doesn't declare (`css-what` 8 under `css-select` 5, `linkify-it` 6 under `markdown-it` 14,
  `encoding-sniffer` 1 under `cheerio` 1.2). When a future `@forge/*` release raises these itself, drop the matching override.

Checks: see FORGE_CHECKS.md. Bundle: the lazily loaded bridge chunk grows from 68.6 kB to 70.2 kB (22.1 kB gzip).
