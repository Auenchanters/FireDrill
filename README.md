<div align="center">

<img src="docs/listing/logo-144.png" alt="FireDrill logo" width="96" height="96">

# FireDrill

### Practise real outages inside Jira before 2 AM, and surface the verified fix the moment one returns.

[![Codegeist 2026](https://img.shields.io/badge/Codegeist_2026-Apps_for_Software_Teams-0052CC?logo=atlassian&logoColor=white)](https://codegeist2026.devpost.com/)
[![Atlassian Forge](https://img.shields.io/badge/Atlassian_Forge-Runs_on_Atlassian-0052CC?logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![MCP server](https://img.shields.io/badge/MCP-5_read--only_tools-111827)](docs/MCP.md)
[![Teamwork Graph](https://img.shields.io/badge/Teamwork_Graph-consumer-00875A)](docs/GRAPH_NOTES.md)
<br>
[![CI](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml/badge.svg)](https://github.com/Auenchanters/FireDrill/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Auenchanters/FireDrill/actions/workflows/codeql.yml/badge.svg)](https://github.com/Auenchanters/FireDrill/actions/workflows/codeql.yml)
[![tests](https://img.shields.io/badge/tests-512_core_%2B_90_pentest-3FB950)](test/)
[![WCAG 2.1 AA](https://img.shields.io/badge/a11y-24%2F24_axe_clean-3FB950)](scripts/a11y-scan.mjs)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](tsconfig.json)
[![React + Vite](https://img.shields.io/badge/React_%2B_Vite-UI-61DAFB?logo=react&logoColor=black)](static/main-ui/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**[Watch 3:24 Demo Video](https://www.youtube.com/watch?v=T8srFiB_VK0)** · **[Install Judge Edition on Jira Cloud](https://developer.atlassian.com/console/install/f3be7939-4a5e-4b32-a692-a221f60ea409?signature=AYABeOcO71L8XyoCwbvVZVSDEvwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnc6y96KCh%2FpKOiffbwBpPwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNzh%2Fo%2Foc4%2FFRm39OwIBEIA7a59f4n1UZfE9c5fzBGLp2B1V8YQkjXJxzx2Ix9BG%2BhJ4EA4LJUgMTDTC96iIin4hOqt3jqmxnZvahYYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTiqsO%2FtN83Fwlbm69DC3mAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDn635yXv4iDW8dWrAgEQgDuTkWhYH3n8BRa5UdnMS5nz7xfTo6ycVeFGM7qVdcr4yiA32vTtPOh2hOBrXMSKuarHrj2VEhVt7s0mGQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV7XuOBYDBxrP%2FgP4AmIIeAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy7A0Nt8US5vQ5%2FYGMCARCAO5iVApCR6WBCY3aZeietZ6Sb1nenOxJVHZD4FMMCv7K9iVx7ShhiafYGmnuRp%2FKz8YjiMFOUeBPsDIkHAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFHddfJQt0unrpGNmU3cGuz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJcYzU1asqU9qeGNs%2FpDWDSb9o1fBuZ5WbypasBtRx%2BxBn3BTju%2Bo2zqo5v5sDMXrRSiJyY2DNlgan2iZvUxY6zk%2Bs%3D&product=jira&product=confluence)** · **[Atlassian Marketplace Listing](https://marketplace.atlassian.com/apps/3864066550)** (`ECOHELP-200503`) · **[Privacy Policy](https://auenchanters.github.io/FireDrill/privacy.html)**

**FireDrill turns resolved Jira incidents into playable outage simulations—with zero external servers and zero paid AI.** On-call engineers practise response decisions on an interactive service-dependency graph, leads track blame-free readiness heatmaps, and coding agents query five read-only MCP tools before shipping risky changes.

<img src="docs/listing/banner-1120x548.png" alt="FireDrill: incident drills for Jira" width="820">

</div>

---

## Table of contents

- [The problem](#the-problem)
- [Judge evaluation map](#judge-evaluation-map)
- [What FireDrill does](#what-firedrill-does)
- [Screenshots](#screenshots)
- [Verified results](#verified-results)
- [Performance and efficiency](#performance-and-efficiency)
- [Architecture and how FireDrill works](#architecture-and-how-firedrill-works)
- [Codegeist 2026 bonus integrations](#codegeist-2026-bonus-integrations)
- [Judge walkthrough](#judge-walkthrough)
- [Quickstart for developers](#quickstart-for-developers)
- [Testing and quality](#testing-and-quality)
- [Security and privacy](#security-and-privacy)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Team](#team)

---

## The problem

Teams write postmortems and runbooks that nobody reads until production is down. At 2 AM an on-call engineer guesses—restart the database, flush the cache—and a five-minute glitch cascades into a two-hour outage. Last October's verified fix sits buried in a Jira ticket or Confluence page nobody remembers.

The cost is documented. In Uptime Institute's *Annual outage analysis 2026*, **57%** of operators reported that their most recent major outage cost more than **$100,000**, and **failure to follow established procedures is the leading driver of human-error outages** ([sourced research](docs/IMPACT.md)). Google SRE addresses this with *Disaster Role Playing* ("Wheel of Misfortune"), and DORA's documentation-quality research links findable runbooks with a **79% → 343%** lift in SRE organizational performance. FireDrill brings that practice directly into Jira—driven by your team's own incident history.

---

## Judge evaluation map

Every claim in this repository maps directly to verifiable source code, automated tests, CI checks, or live Atlassian Forge deployments.

| Judging dimension | How FireDrill satisfies it | Direct evidence in repo / live |
|---|---|---|
| **Problem fit & impact** | Converts resolved Jira incidents into repeatable drills, surfaces verified fixes in the Jira issue panel and coding agents, and measures service readiness without ranking individuals. | [`docs/IMPACT.md`](docs/IMPACT.md) · [`docs/DEVPOST.md`](docs/DEVPOST.md) · [3:24 Demo Video](https://www.youtube.com/watch?v=T8srFiB_VK0) |
| **Atlassian Forge depth** | Single-codebase Forge app (`Runs on Atlassian` eligible, `nodejs22.x` `arm64` / `1024 MB`) using `jira:projectPage`, `jira:issuePanel`, `avi:jira:created:issue` trigger, daily `scheduledTrigger` privacy reporter, Forge SQL (14 idempotent MySQL migrations with cold-start fast-path), `rovo:mcp` (5 `GET` tools), Teamwork Graph (`objects(ids)` as user), and optional Confluence in Judge edition. | [`manifest.template.yml`](manifest.template.yml) · [`src/services/db.ts`](src/services/db.ts) · [`src/services/graph.ts`](src/services/graph.ts) · [`src/services/confluence.ts`](src/services/confluence.ts) |
| **Code quality & architecture** | Strict TypeScript (`strict: true`), pure ES2022 domain core (`src/shared/*` has zero `@forge/*` or DOM imports), single template generating two editions (`editions.json`), zero-`motion` CSS animations, `.woff2`-only fonts, and lazy-split React 18 + Vite UI chunks verified clean of preview fixtures (`534.8 KB` total gzipped `dist/assets`). | [`tsconfig.json`](tsconfig.json) · [`src/shared/`](src/shared/) · [`scripts/verify-ui.mjs`](scripts/verify-ui.mjs) · [`test/tooling/resolver-keys.test.mjs`](test/tooling/resolver-keys.test.mjs) |
| **Security & privacy** | Zero external egress, least-privilege scopes (`10` Judge / `7` Marketplace), fail-closed signed-in principal gate across all 25 UI resolvers, `asUser` reads + source visibility checks, mandatory Jira Admin RBAC on management actions, 8-round adversarial pentest hardening (shared deobfuscator `src/shared/detect.ts`, ReDoS-free linear regexes, secret redaction, `<untrusted_firedrill_data>` MCP framing, null-prototype maps, per-account attempt rate limit & retention), **0 open CodeQL alerts** + `0` npm audit vulns, weekly Atlassian privacy reporting. | [`SECURITY.md`](SECURITY.md) · [`pentest/REPORT.md`](pentest/REPORT.md) · [`src/shared/detect.ts`](src/shared/detect.ts) · [`src/shared/sanitize.ts`](src/shared/sanitize.ts) · [`.github/workflows/codeql.yml`](.github/workflows/codeql.yml) · [Privacy Policy](https://auenchanters.github.io/FireDrill/privacy.html) |
| **Testing & verification** | **602 automated Vitest tests** (**512 core** across 41 files + **90 adversarial pentest** across 14 files, both editions), 1,500-case fuzz suite, 19-pos/16-neg matcher benchmark (`1.4 ms` / 1,004 incidents), 16 Forge AST linters (`0` errors/warnings), **104/104 Playwright smoke checks** (`0` console errors), and **24/24 axe-core WCAG 2.1 AA scans** (`0` violations) gated in CI. | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) · [`test/`](test/) · [`pentest/`](pentest/) · [`scripts/ui-smoke.mjs`](scripts/ui-smoke.mjs) · [`scripts/a11y-scan.mjs`](scripts/a11y-scan.mjs) |
| **UX & accessibility** | Dual-theme (Alabaster Light / Obsidian Matte Dark) UI with self-hosted Geist fonts, interactive `@xyflow/react` dependency graph with narrow-viewport accessible fallback, arrow-key roving-tabindex navigation, `prefers-reduced-motion` support, and full loading/empty/error/success states. | [`static/main-ui/src/`](static/main-ui/src/) · [`scripts/a11y-scan.mjs`](scripts/a11y-scan.mjs) · [Screenshots](#screenshots) |

---

## What FireDrill does

| Capability | What happens | Where |
|---|---|---|
| **Incident Simulation & Blast Map** | Play timed, branching outages on a live `@xyflow/react` dependency graph with shockwave/recovery feedback, metric deltas, sparklines, optional **Hard Mode** (chaos mutator + hypothesis box), **Visual Path-Diff** debriefs, Markdown export, and realistic/outdated feedback voting. | **Simulation** tab |
| **No-AI Authoring & Custom Scenario Studio** | Jira administrators turn any resolved Jira incident (and linked Confluence postmortem in Judge edition) into a validated draft using fixed deterministic rules—or craft scenarios without a ticket in **Custom Scenario Studio** with quick-paste parsing, live topology preview, and **Drills-as-Code** JSON import/export. | **Drill library** tab |
| **Incident Memory & Live Issue Panel** | Compares new incident symptoms against caller-visible resolved history (with strict sample/custom isolation), warns on known traps, displays verified fixes, and launches the related drill directly in context. | **Jira issue panel** |
| **5 Read-Only MCP Tools (`rovo:mcp`)** | Coding agents (Claude Code, Cursor, any MCP client over OAuth 2.1) match symptoms, run **pre-flight change-risk checks** (`check-change-risk`), read verified runbooks, find responders, and inspect service readiness—all strictly read-only (`GET`) and framed against prompt injection. | **Settings → Coding agent connection (MCP)** · [`docs/MCP.md`](docs/MCP.md) |
| **Blame-Free Readiness & Risk Heatmaps** | Tracks 90-day coverage (`85+` target) per service with Teamwork Graph responders, blame-free CSV export, and **3 Risk Heatmaps**: Coverage Decay Matrix, Incident Risk Quadrant, and Shared-Dependency Fragility & Runbook Footgun detector. Never ranks individuals. | **Readiness** tab |
| **Matcher Lab, Live Mode & Agent Radar** | Opt-in automatic Jira comments scoped by similarity threshold and optional **project-key allowlist**, paired with an in-app **Matcher Lab** (Score X-Ray waterfall + threshold sweep curve) and **Diagnostics & Agent Radar** (MCP hit rates, service blind spots, Live Mode trace, CSV audit log). | **Settings** tab |

---

## Screenshots

### Incident Simulation & Live Jira Issue Panel

**Incident simulation (Obsidian Dark).** Choosing *Restart the primary database* immediately cascades `DOWN` status to `orders-api` and `billing-worker` on the interactive dependency graph while tracking elapsed recovery time against the target.

![Incident simulation with interactive service dependency graph](docs/listing/highlight-1-war-room.png)

**Live Jira Cloud Issue Panel (`KAN-4` → `KAN-3`, Judge production).** Inside a real Jira issue, FireDrill matches symptoms against visible resolved history (`100/100`), warns what made it worse, surfaces the previous resolution, links `DRILL-104` in context, and lists service responders—while keeping sample data strictly isolated from real Jira guidance.

![Live Jira Cloud issue panel showing real incident match and related drill](docs/listing/highlight-2-issue-panel.png)

### Core Workflows: Debrief Path-Diff, Drill Library, Readiness & 5-Tool MCP

| | |
|:---:|:---:|
| ![Debrief with Visual Path-Diff, Hard Mode replay, and feedback voting](docs/listing/extra-1-debrief.png) **Debrief & Visual Path-Diff.** Score ring (`55/100`), exact divergence point vs. the fastest clean path (`+13 min, −45 pts`), Markdown debrief export, Hard Mode replay, and realistic/outdated feedback loop. | ![Drill Library with Custom Scenario Studio, multi-facet filters, and MiniTopology thumbnails](docs/listing/extra-2-library.png) **Drill Library.** Multi-facet filtering (`Published`, `Drafts`, `Jira`, `Custom`, `Sample`, `Flagged`), severity/sort controls, `MiniTopology` previews, **Create drill from incident**, **Build custom drill**, and **Export JSON**. |
| ![Service Readiness table with radial rings, responder chips, and Risk Heatmaps toggle](docs/listing/highlight-3-readiness.png) **Service Readiness.** 90-day coverage rings (`85+` threshold), blame-free CSV export, Teamwork Graph responder chips, and one-click toggle into Risk Heatmaps. | ![FireDrill 5-tool read-only MCP server with check-change-risk and untrusted-data framing](docs/listing/extra-4-mcp.png) **5 Read-Only MCP Tools.** Coding agents call `match-past-incident` and pre-flight `check-change-risk` over OAuth 2.1—all responses wrapped with `<untrusted_firedrill_data>` framing. |

### Reliability Heatmaps, Scenario Studio, Matcher Lab & Diagnostics

| | |
|:---:|:---:|
| ![Coverage Decay Heatmap](docs/img/shots/risk-heatmaps.png) **Coverage Decay Heatmap.** Unique listed responders bucketed by recency (`<30d`, `30–60d`, `60–90d`, `90d+/never`) with zero individual rankings. | ![Incident Risk Quadrant and Shared-Dependency Fragility](docs/img/shots/risk-quadrant-fragility.png) **Incident Risk Quadrant & Dependency Fragility.** Pinpoints high-incident/low-readiness services (`Drill now`) and shared infrastructure bottlenecks (`primary-db`, `orders-api`). |
| ![Custom Scenario Studio with live topology and validator](docs/img/shots/scenario-studio.png) **Custom Scenario Studio.** Build or quick-paste drills without a Jira ticket, edit services/decisions with live dependency preview and validation, or import/export Drills-as-Code JSON. | ![Matcher Lab dry-run with Score X-Ray waterfall and threshold sweep](docs/img/shots/matcher-lab.png) **Matcher Lab (Score X-Ray).** Dry-run any error log with no Jira writes: inspect the threshold impact curve, exact point waterfall (`Text`, `Clue`, `Service`, `Error token`), highlighted snippets, and the anti-false-positive 29-point cap. |

<details>
<summary>More screens: Diagnostics &amp; Agent Radar and First-Run Onboarding</summary>

| | |
|:---:|:---:|
| ![Diagnostics and Agent Radar console](docs/img/shots/diagnostics-radar.png) **Diagnostics & Agent Radar.** Aggregated MCP tool hit rates, zero-hit service blind-spot detector with one-click drill creation, Live Mode skip-reason trace, and CSV admin audit log (zero raw incident text stored). | ![First-run onboarding screen](docs/listing/extra-5-first-run.png) **First-run onboarding.** Load three branching sample drills in one click, configure real Jira incidents, or open Custom Scenario Studio immediately. |

</details>

---

## Verified results

Every metric below comes from an automated test, benchmark, or recorded live check on this codebase—zero projections.

| Check | Measured result | Evidence |
|---|---|---|
| **Unit, integration & tooling suite** | **512 passing** across **41 files** + **90 adversarial pentest tests** across **14 files** (**602 total**) on both Judge and Marketplace editions | [`test/`](test/) · [`pentest/`](pentest/) · [CI workflow](.github/workflows/ci.yml) |
| **Drill scoring (`DRILL-101`)** | Trap path → expert path: **55 → 100** (`−25` primary DB cascade, `−20` over-target MTTR) | [`test/shared/score.test.ts`](test/shared/score.test.ts) |
| **Security & adversarial hardening (Rounds 1–8)** | Fail-closed auth on all 25 UI resolvers, shared shell deobfuscation & confusable folding (`src/shared/detect.ts`), CodeQL-verified ReDoS-free linear regexes (`66` probes), secret redaction before SQL write, `<untrusted_firedrill_data>` MCP framing, per-account rate limit (`30/10 min`) & retention (`50/drill`, `365d`) | [`pentest/`](pentest/) · [`test/shared/detect-redos.test.ts`](test/shared/detect-redos.test.ts) · [`test/shared/security-hardening.test.ts`](test/shared/security-hardening.test.ts) |
| **No-AI draft fuzzing** | Every demo incident + judge walkthrough drafts cleanly (`100` clean / `<70` trap); **1,500-case fuzz** yields zero invalid playable drills | [`test/shared/draft.test.ts`](test/shared/draft.test.ts) |
| **Matcher benchmark** | **19/19** right incident ranked #1 (also amid 100 unrelated noise incidents, MRR `1.00`); **0/16** false matches on unrelated & same-service lookalikes; **`1.4 ms/query`** over 1,004 incidents (**5.2× faster** than baseline `7.3 ms`) | [`test/shared/matcher-benchmark.test.ts`](test/shared/matcher-benchmark.test.ts) · [`docs/qa/MATCHER_BENCHMARK.md`](docs/qa/MATCHER_BENCHMARK.md) |
| **MCP surface & live OAuth checks** | Exactly **5 read-only (`GET`) tools** in manifest (`test/actions/mcp.test.ts`); 12 Dec live 4-tool baseline returned `INC-204` at `86%` **5/5** times; 20 Dec live OAuth 2.1 passed **10/10** calls (`v3.12.0`); 5th tool `check-change-risk` verified in automated tests | [`test/actions/mcp.test.ts`](test/actions/mcp.test.ts) · [`docs/evidence/fd-004-mcp.png`](docs/evidence/fd-004-mcp.png) · [`docs/MCP.md`](docs/MCP.md) |
| **Teamwork Graph (live)** | `api.asUser().requestTeamworkGraph(objects(ids))` returned real Jira responders with `errors: 0` across **5/5** live calls (Judge `v3.5.0`, `v3.11.0`, `v3.6.0` prod) | [`docs/GRAPH_NOTES.md`](docs/GRAPH_NOTES.md) · [`HANDOFF.md`](HANDOFF.md) |
| **UI smoke & accessibility** | **104/104** Playwright browser checks (`0` console errors) · **24/24** `axe-core` WCAG 2.1 AA scans across light & dark modes (`0` violations) · **16/16** Forge AST linters (`0` errors/warnings) · **0** npm audit vulnerabilities (root & UI) | [`scripts/ui-smoke.mjs`](scripts/ui-smoke.mjs) · [`scripts/a11y-scan.mjs`](scripts/a11y-scan.mjs) · [`scripts/forge-lint-local.mjs`](scripts/forge-lint-local.mjs) |
| **Live Forge deployments (20 Dec 2026)** | Judge `production` **`v3.6.0`** (`Runs on Atlassian`, clean-site Distribution install verified on `firedrill-au` & `chowdharyapoorv26txg`, `0` prod log errors) · Marketplace `production` **`v2.7.0`** submitted via Partner Portal (`ECOHELP-200503`) | [`HANDOFF.md`](HANDOFF.md) · [`docs/DEVPOST.md`](docs/DEVPOST.md) |

---

## Performance and efficiency

Every layer—from the Forge serverless runtime and Bridge IPC down to TiDB SQL batching, Jira/Confluence network parallelism, pure-TypeScript hot loops, and the browser asset payload—has been profiled and benchmarked.

| Layer & workload | Before | After | Measured improvement | Implementation |
|---|---|---|---|---|
| **Forge Runtime (`manifest.template.yml`)** | `x86_64`, `512 MB` default | **`arm64`, `1024 MB`** | **2× vCPU** + Graviton cold-start/compute uplift | [`manifest.template.yml`](manifest.template.yml) |
| **Cold-start SQL migrations** | 3 sequential TiDB DDL RPCs on every cold container | **1 fast `/api/v1/execute` read** on `__migrations` (skips DDL when schema current) | Eliminates cold-start DDL queue stalls | [`src/services/db.ts`](src/services/db.ts) |
| **Project Page to interactive** | 3 sequential FaaS hops (`getContextInfo` → `getSettings` → `listDrills`) | **`view.getContext()` (~2 ms local IPC) + 1 `getProjectBootstrap` hop** (`~756 ms` simulated vs `~2,297 ms` waterfall) | **3× fewer FaaS hops**, zero blocking context call | [`static/main-ui/src/lib/api.ts`](static/main-ui/src/lib/api.ts) · [`src/resolvers/index.ts`](src/resolvers/index.ts) |
| **Issue Panel to first match** | 4 FaaS hops (`getContextInfo`, `getIssueMatch`, `getSettings`, `getDrill`) | **`view.getContext()` + 1 `getIssuePanelData` hop** (`~1,235 ms` vs `~3,204 ms` waterfall) | **4× fewer FaaS hops**, linked postmortems bundled | [`static/main-ui/src/panel/IssuePanel.tsx`](static/main-ui/src/panel/IssuePanel.tsx) · [`src/resolvers/index.ts`](src/resolvers/index.ts) |
| **Demo load / clear (`loadDemo` / `clearDemo`)** | 12 sequential SQL writes (`~1,184 ms`) / 4 sequential deletes (`~612 ms`) | **4 batched multi-row SQL writes (`~192 ms`)** / parallel deletes (`~140 ms`) | **6.2× faster load**, **4.4× faster clear** | [`src/services/db.ts`](src/services/db.ts) · [`src/services/demo.ts`](src/services/demo.ts) |
| **Jira & Confluence ACL batching** | Serial 50-key / 25-page loops + full `expand=body.storage` HTML bodies | **Concurrent batches + in-flight per-invocation cache + zero body expansion** (`~726 → ~216 ms`, `~670 → ~203 ms`) | **3.3×–3.4× faster** + eliminates MB of discarded HTML | [`src/services/jira.ts`](src/services/jira.ts) · [`src/services/confluence.ts`](src/services/confluence.ts) |
| **Outage matcher (`1,004` incidents)** | `5.87 ms/op` (`7.3 ms` in suite) | **`1.24 ms/op`** (`1.4 ms` in suite) via dense integer term IDs, stamp arrays & `charCodeAt` tokenization | **4.7×–5.2× faster CPU**, identical `100%` top-1 / `1.00` MRR | [`src/shared/matcher.ts`](src/shared/matcher.ts) |
| **Safety & redaction (`detect` / `draft` / `sanitize`)** | 22 redundant NFKC/homoglyph passes on clean MCP output | **Plain-ASCII fast path + shared `DetectionViews` + substring guards** (`hasUnsafeFixAdvice`: `0.035 → 0.0078 ms`; `redactObjectStrings`: `0.147 → 0.064 ms`) | **2.3×–4.5× faster CPU**, 90/90 pentest tests green | [`src/shared/detect.ts`](src/shared/detect.ts) · [`src/shared/format.ts`](src/shared/format.ts) · [`src/shared/sanitize.ts`](src/shared/sanitize.ts) |
| **Frontend assets (`static/main-ui/dist`)** | `1,805.7 KB` raw (`1,115.0 KB` gzip); `motion-vendor` `264.9 KB`; `ProjectApp` `116.3 KB`; `.woff`+`.woff2` `186.2 KB`; video `589.4 KB` | **`1,054.4 KB` raw (`534.8 KB` gzip)**; **`0 KB` motion** (CSS animations); **`ProjectApp` `13.1 KB`** (lazy tabs + hover prefetch); **`.woff2`-only `81.0 KB`**; VP9 video **`201.0 KB`** | **52% smaller gzip payload**, **8.9× smaller initial `ProjectApp` chunk** | [`static/main-ui/src/`](static/main-ui/src/) |

*Note on language/runtime choice:* Forge executes inside a managed `nodejs22.x` sandbox (*Runs on Atlassian* forbids native N-API addons or external compute). Porting our 16 KB text matcher to Rust/WASM would add binary cold-start compilation and UTF-16→UTF-8 marshaling overhead while pure V8 `charCodeAt` loops already execute in `~1.2 ms`. Eliminating network/SQL/FaaS waterfalls, cutting Confluence HTML over-fetching, upgrading Forge compute to `arm64`/`1024 MB`, and stripping 580 KB of gzipped UI assets yields the true end-to-end speedup with zero external dependencies.

---

## Architecture and how FireDrill works

Jira screens invoke permission-checked Forge resolvers. Coding agents connect over OAuth 2.1 to five read-only `rovo:mcp` actions. The Live Mode trigger runs the same deterministic matcher on `avi:jira:created:issue` and leaves source details inside the permission-checked issue panel.

![FireDrill architecture: Jira screens, no-AI authoring, five read-only MCP actions, Live Mode trigger, pure TypeScript core, and Atlassian Forge platform](docs/img/architecture.svg)

```mermaid
flowchart TB
  subgraph Surfaces["Entry Surfaces (Jira Cloud & MCP)"]
    UI["Jira Project Page & Issue Panel\nSimulation · Library · Studio · Heatmaps · Matcher Lab · Diagnostics"]
    AUTH["No-AI Authoring & Scenario Studio\nFixed-rule draft builder · Drills-as-Code JSON"]
    MCP["MCP Server (rovo:mcp · OAuth 2.1)\n5 strictly read-only GET tools · untrusted-framed"]
    TRIG["Live Mode Trigger\navi:jira:created:issue · opt-in · project allowlist"]
  end

  subgraph Handlers["Forge Runtime (Node 22 · Zero External Egress)"]
    RES["Permission-Checked Resolvers\nsrc/resolvers/index.ts · admin RBAC · source access checks"]
    ACT["5 Read-Only MCP Actions\nmatch · check-change-risk · runbook · responders · readiness"]
  end

  subgraph Core["Pure TypeScript Core (src/shared/* · Zero @forge/* Imports)"]
    ENG["Engine, Score, Mutator & Path-Diff"]
    VAL["Draft Builder, Custom Studio & Validator"]
    MAT["Linear O(n) Matcher, Change Risk & Sanitizer"]
    ANA["Blame-Free Readiness, Heatmaps & Diagnostics"]
  end

  subgraph Atlassian["Atlassian Platform (Runs on Atlassian)"]
    SQL[("Forge SQL (MySQL)\ndrills · attempts · incidents · settings · telemetry · feedback")]
    JIRA["Jira REST API\nasUser reads · opt-in panel prompt"]
    CONF["Confluence REST API\nJudge edition only · postmortems & runbooks"]
    TWG["Teamwork Graph\nobjects(ids) · asUser only"]
  end

  UI --> RES
  AUTH --> RES
  MCP --> ACT
  RES --> Core
  ACT --> Core
  TRIG --> MAT
  Core --> SQL
  RES --> JIRA
  RES --> CONF
  RES --> TWG
  ACT --> JIRA
  ACT --> CONF
  ACT --> TWG
  TRIG --> JIRA
```

### Core design principles

- **Fixed rules draft, code validates, a human publishes.** `buildDraftScenario` extracts symptoms, wrong moves, dependencies, and verified fixes directly from incident prose without an LLM; `validateScenario` verifies graph reachability, escape paths, and identifier hygiene; only a Jira administrator can publish.
- **Agents read, never write.** `rovo:mcp` exposes only five `actionVerb: GET` tools (`match-past-incident`, `check-change-risk`, `get-verified-runbook`, `find-service-responders`, `get-service-readiness`). Every response is framed inside `<untrusted_firedrill_data>` boundaries with prompt-injection warnings.
- **Runs on Atlassian, zero external egress, zero paid AI.** No third-party servers, no external `fetch()`, no Forge LLM calls, no Rovo license required; all persistence lives in Forge SQL.
- **Strict sample & permission isolation.** Interactive reads run `asUser`. Sample drills and Custom Studio drills never leak into real Jira incident matching, Live Mode comments, or production MCP advice when real history exists.
- **Two editions, one codebase.** `npm run build:judge` (Jira + Teamwork Graph + Confluence, 10 scopes) and `npm run build:marketplace` (free Jira + Teamwork Graph, 7 scopes, zero Confluence calls) compile cleanly from [`manifest.template.yml`](manifest.template.yml).

---

## Codegeist 2026 bonus integrations

| Bonus category | FireDrill implementation | Proof |
|---|---|---|
| **Best app with Atlassian MCP** | `rovo:mcp` exposing **5 read-only (`GET`) tools**: `match-past-incident`, `check-change-risk` (pre-flight code-review risk briefing), `get-verified-runbook`, `find-service-responders`, and `get-service-readiness`, with EXP-03 untrusted-data framing. | [`docs/MCP.md`](docs/MCP.md) · [`src/actions/`](src/actions/) · [`docs/evidence/fd-004-mcp.png`](docs/evidence/fd-004-mcp.png) |
| **Best Teamwork Graph integration** | Batched `objects(ids: [ID!]!)` GraphQL lookup (`api.asUser().requestTeamworkGraph`) resolving assignees per service for Readiness and MCP, with automatic Jira REST fallback and zero background/trigger Graph calls. | [`docs/GRAPH_NOTES.md`](docs/GRAPH_NOTES.md) · [`src/services/graph.ts`](src/services/graph.ts) |
| **Best Marketplace published app** | Free, Jira-only Marketplace edition (`com.auenchanters.firedrill`, Forge `production` `v2.7.0`, `Runs on Atlassian` eligible) submitted on 20 Dec 2026 under review ticket [`ECOHELP-200503`](https://ecosystem.atlassian.net/browse/ECOHELP-200503). | [Marketplace listing](https://marketplace.atlassian.com/apps/3864066550) · [`docs/LISTING.md`](docs/LISTING.md) · [Privacy Policy](https://auenchanters.github.io/FireDrill/privacy.html) |

---

## Judge walkthrough

Use a Jira administrator (or organization administrator, if required by your site for Teamwork Graph scopes) account on a free developer site with synthetic data and the [Judge edition install link](https://developer.atlassian.com/console/install/f3be7939-4a5e-4b32-a692-a221f60ea409?signature=AYABeOcO71L8XyoCwbvVZVSDEvwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBnc6y96KCh%2FpKOiffbwBpPwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDNzh%2Fo%2Foc4%2FFRm39OwIBEIA7a59f4n1UZfE9c5fzBGLp2B1V8YQkjXJxzx2Ix9BG%2BhJ4EA4LJUgMTDTC96iIin4hOqt3jqmxnZvahYYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHTiqsO%2FtN83Fwlbm69DC3mAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMDn635yXv4iDW8dWrAgEQgDuTkWhYH3n8BRa5UdnMS5nz7xfTo6ycVeFGM7qVdcr4yiA32vTtPOh2hOBrXMSKuarHrj2VEhVt7s0mGQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAV7XuOBYDBxrP%2FgP4AmIIeAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy7A0Nt8US5vQ5%2FYGMCARCAO5iVApCR6WBCY3aZeietZ6Sb1nenOxJVHZD4FMMCv7K9iVx7ShhiafYGmnuRp%2FKz8YjiMFOUeBPsDIkHAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFHddfJQt0unrpGNmU3cGuz%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJcYzU1asqU9qeGNs%2FpDWDSb9o1fBuZ5WbypasBtRx%2BxBn3BTju%2Bo2zqo5v5sDMXrRSiJyY2DNlgan2iZvUxY6zk%2Bs%3D&product=jira&product=confluence) installed. Open **FireDrill** in any project. Automatic comments start **off** on fresh installations. Create each test issue as a Bug (or a Task, if the project has no Bug type) with the label `incident` **before clicking Create** so the issue-created trigger fires.

### 1. Play the sample drills & inspect Path-Diff (2 minutes)

Choose **Load samples and start** to open **Checkout latency +400%** (`DRILL-101`).

1. Choose **Restart the primary database**. Watch `orders-api` and `billing-worker` turn red on **Service dependencies**. Inspect the Redis connection pool, then set `RETRY_JITTER=true`. Expect **55/100** plus the **Visual Path-Diff** (`Diverged at Decision 1: +13 min, −45 pts`).
2. Choose **Repeat drill** (or try **Replay hard mode** for shuffled options + hypothesis prompt), check the `checkout-api` dashboards, consult previous responders, then set `RETRY_JITTER=true`. Expect **100/100**.
3. Create a labelled issue with this summary and an empty description:

**Checkout summary** `RedisTimeoutError on checkout-api`

Open its FireDrill panel: on a site with only samples, FireDrill reports **no match** (sample data never leaks into real Jira guidance or comments).

### Turn your own incident into a drill

This path needs no AI and no demo data. To verify real incident authoring, create a labelled issue with these fields:

**Search summary** `Search results empty after index rebuild`

**Search description**

```text
What happened: After the nightly rebuild, search-api returned 0 results for 35 minutes. The indexer logged EmptyIndexError. Error rate stayed 0% because empty results are valid responses.
Wrong move: On-call restarted search-api twice; the index was still empty and the restart dropped the query cache.
Verified fix: Point the search alias back to the previous index (products_v41), then re-run the rebuild with validation on.
Services: search-api depends on search-index and product-db.
```

1. Move this issue to **Done**.
2. Open **Drill library → Create drill from incident**, choose **Create draft** (or enter its key and choose **Draft by key**).
3. Inspect the 5 green validator checks, click **Preview**, then **Review for publication → Publish drill → Start drill**.
4. In **Settings**, enable **Post automatic Jira comments** (threshold `60/100`, optional project-key allowlist) and save.
5. In the same project, create a second `incident`-labelled issue with this summary and an empty description:

**Search follow-up** `search-api: Search results empty after index rebuild (EmptyIndexError)`

Verify the single privacy-safe Jira comment directing readers to the panel, then open the **FireDrill issue panel** to confirm the real match, trap warning, verified fix (`products_v41`), and in-context **Start related drill**.

### 3. Explore Heatmaps, Scenario Studio, Matcher Lab & 5-Tool MCP

- **Readiness → Risk heatmaps:** Switch from Coverage table to inspect the Coverage Decay Heatmap, Incident Risk Quadrant, and Shared-Dependency Fragility & Runbook Footguns.
- **Drill library → Build custom drill:** Paste raw outage notes or edit services/decisions with live topology preview, validation, and Drills-as-Code JSON export/import.
- **Settings → Matcher lab & Diagnostics:** Paste any error log to see the Score X-Ray waterfall and threshold sweep without writing to Jira, then expand **Diagnostics & agent radar** for MCP tool health, blind spots, Live Mode trace, and CSV audit export.
- **Connect a coding agent (MCP):** Follow [`docs/MCP.md`](docs/MCP.md) to connect Claude Code or Cursor and verify all **five** read-only tools (`match-past-incident`, `check-change-risk`, `get-verified-runbook`, `find-service-responders`, `get-service-readiness`).

---

## Quickstart for developers

Requires **Node.js 22 or 24 LTS**.

```bash
git clone https://github.com/Auenchanters/FireDrill.git
cd FireDrill
npm ci && npm ci --prefix static/main-ui

npm run build:judge                   # generate manifest.yml + edition flag
npm run typecheck                     # strict TypeScript, zero emitted files
npm test                              # 512 core tests across 41 files (Forge APIs mocked, offline)
npm run test:attack                   # 90 adversarial pentest tests across 14 files (Rounds 1–8)
npm run ui:build                      # production Vite bundle + fixture-leak verification
npm --prefix static/main-ui run dev   # interactive local preview on http://localhost:5173
```

Deploy to a free Atlassian developer site ([go.atlassian.com/cloud-dev](https://go.atlassian.com/cloud-dev)) with the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/):

| Command | Does |
|---|---|
| `npm run build:judge` | Generates `manifest.yml` and the edition flag for the Judge edition (Jira + Teamwork Graph + Confluence) |
| `npm run build:marketplace` | Generates the free Marketplace edition (Jira + Teamwork Graph, zero Confluence scopes or code paths) |
| `npm run lint:forge` | Runs all 16 Forge AST linters locally across every shipped source file |
| `npm run deploy:judge` | Build → test → typecheck → UI build → `forge lint` → `forge deploy`; stops on first failure |
| `npm run deploy:marketplace` | Same verification chain, then deploys the Marketplace edition to production |

> `manifest.yml` is generated and gitignored—always edit [`manifest.template.yml`](manifest.template.yml). On Windows, run `forge` and `npm run deploy:*` from PowerShell or cmd (not Git Bash, which clears Forge CLI credentials).

---

## Testing and quality

- **602 automated tests across 55 files** (**512 core** across 41 files + **90 adversarial pentest** across 14 files), enforced by [CI](.github/workflows/ci.yml) on **both** `judge` and `marketplace` editions alongside strict `tsc --noEmit`, `npm audit --audit-level=high`, `ui:build` (`verify-ui.mjs`), 16 Forge AST linters, and Marketplace copy-limit checks (`scripts/check-listing.mjs`).
- **Pure core isolation:** `src/shared/*` (engine, score, validator, draft, customDrill, mutator, optimalPath, matcher, changeRisk, analytics, diagnostics, readiness, detect, attemptPolicy, sanitize, format, lifecycle) contains zero `@forge/*` or DOM imports.
- **Contract, security & performance guards:** [`test/tooling/resolver-keys.test.mjs`](test/tooling/resolver-keys.test.mjs) asserts parity across `api.ts`, `src/resolvers/index.ts`, and `localPreview.ts`; [`test/services/perf-optimizations.test.mjs`](test/services/perf-optimizations.test.mjs) verifies per-invocation cache coalescing, batched SQL writes, SQL feedback aggregation, and zero Confluence body expansion on ACL checks; [`pentest/`](pentest/) and [`test/shared/detect-redos.test.ts`](test/shared/detect-redos.test.ts) verify 8 rounds of adversarial security probes; [`test/integration/judge-path.test.mjs`](test/integration/judge-path.test.mjs) replays the entire multi-user judge walkthrough against simulated Jira, Confluence, and SQLite.
- **Browser & accessibility gates in CI:** [`scripts/ui-smoke.mjs`](scripts/ui-smoke.mjs) executes **104 browser checks** with zero console errors; [`scripts/a11y-scan.mjs`](scripts/a11y-scan.mjs) runs **24 axe-core WCAG 2.1 AA scans** across every tab, dialog, Studio, Heatmaps, Matcher Lab, Diagnostics, and Issue Panel in both light and dark themes (`0` violations).

---

## Security and privacy

- **Runs on Atlassian (zero egress):** Forge compute and Forge SQL only—no external servers, no third-party analytics/tracking, no Forge LLM calls.
- **Least privilege:** `10` scopes in Judge edition, `7` in Marketplace edition (all Confluence scopes and transports stripped at build time).
- **Adversarial hardening (`EXP-01/03/04/07`):**
  - Linear O(n) tokenization and 16 KB symptom caps prevent ReDoS CPU exhaustion (`src/shared/matcher.ts`).
  - Secret patterns (API tokens, AWS keys, PEM keys, inline credentials) are redacted before SQL persistence (`src/shared/sanitize.ts`).
  - All 5 MCP outputs wrap user-authored Jira/Confluence text inside `<untrusted_firedrill_data>` boundaries, escape tag breakouts, flag prompt-injection directives (TLS disable, secret exfiltration), and strip control/BiDi characters (`src/shared/format.ts`).
  - Reserved JS keys (`__proto__`, `constructor`, `prototype`, etc.) are rejected at validation time, and `engine.ts` uses null-prototype maps.
- **Caller-scoped access & admin RBAC:** Reads run `asUser`; drills and feedback summaries re-verify source visibility per caller; management operations require Jira Administrator permission and write an audit event (`telemetry_events`).
- **Attempt limits:** 30 stored attempts per account per 10 minutes, newest 50 per account and drill (plus the best 90-day score), 365-day retention. See [SECURITY.md](SECURITY.md).
- **Account privacy:** Weekly `scheduledTrigger` reports stored player account IDs to Atlassian's privacy API and deletes closed accounts' attempts. Local non-PII diagnostics prune automatically after 90 days / 5,000 rows.
- **Continuous scanning:** GitHub Actions runs **CodeQL** (`javascript-typescript`, **0 open alerts**) and `npm audit --audit-level=high` (`0` vulnerabilities in both root and UI dependency trees).
- Read more: [Privacy Policy](https://auenchanters.github.io/FireDrill/privacy.html) · [Security Policy](SECURITY.md)

---

## Project structure

```text
src/
  shared/        pure TypeScript core (0 @forge/* imports): types, engine, score, validate, draft,
                 customDrill, mutator, optimalPath, matcher, changeRisk, analytics, diagnostics,
                 readiness, lifecycle, provenance, sanitize, format
  actions/       5 strictly read-only MCP actions (match, check-change-risk, runbook, responders, readiness)
  resolvers/     permission-checked Forge resolvers for Project Page, Issue Panel, Studio, Heatmaps, Lab & Diagnostics
  services/      Atlassian platform adapters: Forge SQL (14 migrations, batched writes, invocation caches), Jira, Confluence (Judge), Teamwork Graph, logger
  triggers/      Live Mode (avi:jira:created:issue) + daily retention & weekly privacy reporter (scheduledTrigger)
  demo/          synthetic demo drills, incidents, attempts and responders (isolated from real Jira guidance)
static/main-ui/  React 18 + Vite UI (0 motion JS, woff2-only fonts, lazy-split tabs): Simulation (Blender @xyflow/react BlastMap, Path-Diff, Hard Mode),
                 Drill Library & Scenario Studio, Readiness & Risk Heatmaps, Settings (Matcher Lab & Diagnostics), Issue Panel
scripts/         manifest/edition compiler, UI fixture verifier, Forge AST linter, listing checker, 104-check smoke & 24-scan a11y
test/            41 Vitest suites (512 tests) mirroring src/, plus integration, security hardening, performance & tooling checks
pentest/         14 adversarial security test suites (90 tests) + Round 1–8 red-team verification reports
docs/            blueprint, MCP guide, Graph notes, impact research, Devpost worksheet, QA reviews, listing & UI screenshots
manifest.template.yml · editions.json   single template compiling both Judge and Marketplace editions
```

---

## Documentation

| Document | What it covers |
|---|---|
| [docs/BLUEPRINT.md](docs/BLUEPRINT.md) | Master design: frozen contracts, engine/scoring/validator specs, data model, verification log |
| [docs/MCP.md](docs/MCP.md) | Connecting Claude Code / Cursor over OAuth 2.1 and verifying all 5 read-only MCP tools |
| [docs/GRAPH_NOTES.md](docs/GRAPH_NOTES.md) | Teamwork Graph `objects(ids)` query, scopes, and live verification evidence |
| [docs/IMPACT.md](docs/IMPACT.md) | Sourced industry research behind every statistic (Uptime Institute 2026, Google SRE, DORA) |
| [docs/DEVPOST.md](docs/DEVPOST.md) | Codegeist 2026 submission worksheet, live install link, demo video, and testing script |
| [docs/LISTING.md](docs/LISTING.md) | Atlassian Marketplace listing copy, length checks, and image specs |
| [SECURITY.md](SECURITY.md) · [pentest/REPORT.md](pentest/REPORT.md) | Threat model, permissions, EXP-01/03/04/07 hardening, Round 1–8 red-team verification reports, and vulnerability reporting |
| [CONTRIBUTING.md](CONTRIBUTING.md) · [AGENTS.md](AGENTS.md) | Team setup, relay handoffs, and coding-agent invariants |

---

## Team

Built for **[Codegeist 2026](https://codegeist2026.devpost.com/)** (*Apps for Software Teams*) by **Auenchanters** — Aayush Singh, Apoorv, Prateek N (`@N_Prateek`), Pravardhan N (`@pravardhan26`), Satwik Kumar, and Utkarsh Singh Yadav — working in relay with AI coding agents. Live baton: [`HANDOFF.md`](HANDOFF.md) · Ticket board: [`docs/STATUS.md`](docs/STATUS.md).
