# Changelog

## Unreleased (Security Merge + Full-Stack Performance Pass, 21 Dec 2026)

### Performance
- **Forge Runtime (`manifest.template.yml`):** Enabled `architecture: arm64` and `memoryMB: 1024` (2× vCPU allocation + Graviton efficiency, verified 0 errors/warnings across all 16 Forge AST linters on both editions).
- **Forge Bridge & Single-Hop Bootstrap:** `App.tsx` now resolves `moduleKey`/`projectKey`/`issueKey` via `@forge/bridge` `view.getContext()` (~2 ms local IPC, eliminating the blocking `getContextInfo` FaaS call). Added auth-gated `getProjectBootstrap` and `getIssuePanelData` resolvers so Project Page and Issue Panel load in 1 FaaS hop instead of 3–4 sequential hops.
- **Forge SQL & In-Flight Coalescing (`src/services/db.ts`, `demo.ts`):** Added fast-path `__migrations` read on `/api/v1/execute` (skipping 3 sequential TiDB DDL RPCs on cold starts of already-migrated sites), multi-row parameterized batch upserts (`upsertDrillsBatch`, `upsertIncidentsBatch`, `insertAttemptsBatch`, `setSettingsBatch`), parallel `deleteDemoRows`/`deleteAttemptsByIds`, SQL `GROUP BY` aggregation in `listFeedbackSummaries`, and per-invocation (`installationKey + invocationId`) in-flight Promise caches with immediate write invalidation (`loadDemo()` **6.2× faster**, `clearDemo()` **4.4× faster**).
- **Parallel Jira/Confluence ACLs & Zero Over-Fetching (`jira.ts`, `confluence.ts`, `access.ts`, `incidents.ts`, `drafting.ts`):** Parallelized `visibleIssueKeys`, `visiblePageIds`, `visibleDrill`, `filterVisibleDrills`, `loadIncidentDetails`, `saveDraftScenario`, and `listMergedIncidents` SQL overlap; omitted `expand=body.storage,version` on Confluence ACL checks (`visiblePageIds` **3.3× faster**, zero discarded HTML bodies); added minimal field projections (`fields=key` / `issuetype,labels`) and overlapped MCP `formatActionOutput` CPU work with `logEvent` writes.
- **Pure TypeScript CPU Hot Paths (`matcher.ts`, `detect.ts`, `format.ts`, `draft.ts`, `sanitize.ts`):** Rewrote `matcher.ts` with zero-regex `charCodeAt` token filtering, dense integer term IDs, stamp-based TF-IDF, cached short-string error-token bitmasks, and deferred snippet construction (**4.7×–5.2× faster**, `1.4 ms` / 1,004 incidents with identical `100%` top-1 / `1.00` MRR). Added plain-ASCII fast path and shared `DetectionViews` across `detect.ts`/`format.ts`/`draft.ts` (`hasUnsafeFixAdvice` **4.5× faster**, `redactObjectStrings` **2.3× faster**).
- **Frontend Bundle & Assets (`static/main-ui/`):** Removed 264.9 KB `motion` dependency (replaced 4 entrance/tab transitions with pure CSS `@keyframes`) and unused `@fontsource/inter`, lazy-split `IssuePanel`, `DrillLibrary`, `ReadinessTab`, `SettingsTab`, `ScenarioStudio`, `ReadinessHeatmaps`, `MatcherLab`, and `DiagnosticsPanel` with tab hover prefetch (`ProjectApp` `116.3 KB → 13.1 KB`, **8.9× smaller**), switched to `.woff2`-only Geist fonts (`186.2 KB → 81.0 KB`), and re-encoded `fireflies.webm` with VP9 CRF 44 (`589.4 KB → 201.0 KB`). Total `dist/assets` dropped from `1,805.7 KB` (`1,115.0 KB` gzip) to `1,054.4 KB` (`534.8 KB` gzip, **52% smaller**).

### Fixed (Round 7–8 Security Merge)
- Repository was red on `c29e216`/upstream `caec315`: five source files did not parse (duplicate declarations, unclosed blocks) and 45 tests failed. Re-merged pentest rounds 1-8 onto `d0f7383` with every conflict resolved; root-level pentest artefacts moved under `pentest/`; generated `manifest.yml` and a git bundle removed from the tree.
- Detector bypasses (Round 7 probes): one shared `src/shared/detect.ts` now backs both the draft warning and the MCP capsule (quotes, backslashes, `/dev//null`, variable indirection, brace globs, Armenian confusables, prose hints, chmod/rm/usermod/pipe-to-shell variants), with CodeQL-verified linear ReDoS-safe patterns (`test/shared/detect-redos.test.ts`).
- `serviceName` containing control, C1 or bidi characters is refused by all four MCP actions that take it, including `check-change-risk`.
- Every UI resolver (all 25) fails closed without a signed-in principal; `npm run test:attack` (90 tests) now runs in CI on both Judge and Marketplace editions.

### Added
- Per-account rate limit (30 / 10 min) and retention (newest 50 per drill, best 90-day score, 365 days) for stored attempts; daily site-wide sweep.
- `npm run test:attack` (pentest suite, 90 tests) and `test/services/perf-optimizations.test.mjs`.

### Changed
- War Room opens a drill from the deterministic local start state and shows a provisional score while the debrief loads; `finishAttempt` saves the attempt and looks up contacts in parallel.
