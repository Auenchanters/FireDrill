# Changelog

## Unreleased (Round 7 final gate, 21 Dec 2026)

### Fixed
- Repository was red on `c29e216`/upstream `caec315`: five source files did not parse (duplicate declarations, unclosed blocks) and 45 tests failed. Re-merged pentest rounds 1-8 onto `d0f7383` with every conflict resolved; root-level pentest artefacts moved under `pentest/`; generated `manifest.yml` and a git bundle removed from the tree.
- Detector bypasses (Round 7 probes): one shared `src/shared/detect.ts` now backs both the draft warning and the MCP capsule (quotes, backslashes, `/dev//null`, variable indirection, brace globs, Armenian confusables, prose hints, chmod/rm/usermod/pipe-to-shell variants).
- `serviceName` containing control, C1 or bidi characters is refused by all four MCP actions that take it, including `check-change-risk`.
- Every UI resolver (all 23) fails closed without a signed-in principal.

### Added
- Per-account rate limit (30 / 10 min) and retention (newest 50 per drill, best 90-day score, 365 days) for stored attempts; daily site-wide sweep.
- `npm run test:attack` (pentest suite, 90 tests).

### Changed
- War Room opens a drill from the deterministic local start state and shows a provisional score while the debrief loads; `finishAttempt` saves the attempt and looks up contacts in parallel.
