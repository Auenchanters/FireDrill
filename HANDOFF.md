# HANDOFF

## 1. Status
- **14 Dec 2026, 18:55 IST · Satwik / Codex** · FD-038 session notes complete. Continuing the approved offline FD-005 / FD-059 checks on `main`. Baseline 227/227 on Judge. No deployment, login or submission.
- **14 Dec 2026, 18:40 IST · Utkarsh / Codex** · `main` includes Satwik’s `803055d`, app changes through `20f3370`, tests and docs through `3bad30c` and the verification summary in `f8f96a2`. No deployment, upgrade or submission.
- **227/227 tests in 24 files and typechecks passed in both editions.** All 20 integration cases also passed in shuffled order (seed 31415). UI build, 14/14 local Chromium smoke checks and 13/13 listing checks passed. Judge restored.
- Offline Forge client lint found no issues on either edition. Full CLI lint requires login on this machine. Apoorv verified authenticated lint at `403ab92`, before the latest changes.
- Last reported Forge versions still include Rovo (`5a89163`). Judge `f3be7939-…` dev v3.5.0 / prod v3.0.0, Marketplace `8fba85a1-…` prod v2.0.0. FD-059 needs a deployment and site upgrade.

## 2. Goal right now
Ship FD-059 on Judge development and verify the six items for the 16 Dec review. Load demo data, play DRILL-101, match via external MCP, draft from incident text without AI, check checkout-api readiness and run the no-demo walkthrough.

## 3. Done this session
- `5e47330` claimed FD-038 / FD-059. `b8a3236` recorded [V15](docs/BLUEPRINT.md#27-notes-from-the-session-videos) with links to all three sessions. The written Q&A confirms AI is optional. The admin MCP step belongs in the judge walkthrough.
- Reviewed and incorporated the upstream Graph tests, FD-059 and Satwik’s access checks. The combined branch includes all upstream commits through `803055d`.
- `3655e9c`, `1be53b7` and `cdefe45` cover demo on/off visibility, concurrent saves, current published guidance and replacement runbooks in `src/actions/getVerifiedRunbook.ts` and `src/services/incidents.ts`.
- `8165dbe` fixes incorrect responder attribution in `src/services/graph.ts`. An unidentified row in a partial batch could displace the wrong Jira assignee. Missing or conflicting identities now fall back per issue. The query and scopes are unchanged.
- `94b2cd7` isolates permission-filtered Jira issue types by installation, invocation and auth mode. See [Graph notes](docs/GRAPH_NOTES.md) and `test/services/tenant-isolation.test.ts`.
- `20f3370` fixes five failing cases in the new builder and services. Replacement drafts use current source fields. A published service cannot override an updated Services line. Removed wrong moves and empty or adjacent postmortem fields no longer supply stale or combined guidance.
- `8e52157` and `3bad30c` integrate the updated README, Devpost draft, [replacement checks](docs/SETUP_NOTES.md#7-two-user-checks-on-a-developer-site-fd-025-and-fd-033) and Satwik’s permission fixture.

**Upstream evidence preserved from Satwik (14 Dec)**
- `91e6a59` claimed FD-025 / FD-033 in [STATUS](docs/STATUS.md).
- `018a00b` added separate Jira project permissions per caller in `test/integration/judge-path.test.mjs`. The same cached source is visible to one user and hidden from the other in the picker, incident details, panel and MCP matches. Readiness excludes the hidden source's assignee. Both users see the shared drill.
- `6a44cc1` added checks in the same suite for lost access during `draftDrillFromIncident` and overlapping saves by two users. The simulated SQL store saw a duplicate drill ID and the retry preserved both source keys, titles and fixes. All 13 integration tests passed in six shuffled orders.
- `0d661d6` added [the live checklist](docs/qa/INCIDENT_ACCESS.md). Both ticket rows remain blocked pending live proof.

## 4. In progress
- **FD-005 / FD-059 · Satwik** is verifying both editions with the new draft builder. Next check the generated manifests, compatibility with older drafts, local UI and release documentation. No site changes in this session.
- **FD-059** landed in `b6710cc`, `1cbfb84`, `59d3b04`, `1c23a10` and `403ab92`. The issue panel and Library call `draftDrillFromIncident` → `src/services/drafting.ts` → `src/shared/draft.ts`. Live verification on this build is outstanding.
- **FD-025 / FD-033** need two Jira users on the upgraded Judge development installation. No edits are half finished.
- **FD-006 / FD-007** need a Marketplace submission with the updated assets and a clean-site walkthrough on the promoted Judge build.
- **[PRIVACY]** awaits confirmation of the first daily `firedrill-privacy-report` run.

## 5. Next steps, in order
1. Apoorv pulls the latest `main` from PowerShell, runs `npm run build:judge`, checks authenticated Forge lint and deploys to the agreed development target. Module removal may require explicit major-version approval. Confirm the deployment version and upgrade the dev installation before testing.
2. Run the [README Search walkthrough](README.md#turn-your-own-incident-into-a-drill) on an isolated site without demo data. Check green ticks, Preview, Publish, Play (dashboards → ask who knows → fix, score 100), one same-project follow-up comment, and **Turn into drill** in the issue panel. Recheck the linked Confluence guidance on `PLAT-33512` on its original site. Update [DEVPOST](docs/DEVPOST.md) L12/L14 and remove `[FD-059]` only after proof.
3. Satwik runs [FD-025 / FD-033](docs/qa/INCIDENT_ACCESS.md) on the development build with two profiles and separate project permissions. Use fresh synthetic issues without competing matches. Record the build, A/B observations, keys and returned IDs in STATUS. Check the inferred service before and after replacement publication. Local tests alone cannot close either ticket.
4. Apoorv checks external MCP on a site without a Rovo entitlement. Try `match-past-incident` from Claude Code after the admin enables external MCP. Record the result in SETUP_NOTES section 3 and BLUEPRINT section 30. Tell the team if the site needs Rovo.
5. After the release checks and production approval, deploy Judge explicitly to production and run `npm run deploy:marketplace` for Marketplace production. Restore Judge with `npm run build:judge`. Pratun upgrades the team sites and runs FD-005. Keep the Marketplace app off install links.
6. After 20:30 IST on 14 Dec, check `forge logs -e production --since 24h` and development for `firedrill-privacy-report: N reported, M closed`. Update DEVPOST L15 and remove `[PRIVACY]` on confirmation.
7. Wed 16 Dec team review. If cuts are needed, start with Confluence, then Live Mode, then Readiness.
8. Fri 18 Dec FD-006 submission and feature freeze. Sat 19 Dec FD-007 fresh-site test. Sun 20 Dec FD-009 early Devpost. Mon 21–Tue 22 Dec FD-056 video and FD-008 final form. Internal deadline Tue 22 Dec 8 PM IST.

## 6. Decisions and facts learned
- FD-059 removed the paid Rovo agent and skill. The team dropped Best Agents. The four read-only tools still use `rovo:mcp`. External MCP without a Rovo entitlement remains unverified.
- The fixed-rule builder needs a wrong move and a fix from the incident or linked postmortem. Missing guidance produces a request for the missing line. It prefers a component, then the Services line, then a known service. Choice order is stable per incident. The clean path is `c1a → c2b → c3a`. Earlier `createdBy: 'rovo'` rows remain readable.
- The Library shares drafts and published drills site-wide, including their source keys. Jira access governs incident search and new draft requests. Preview records a play. Publication enables drill guidance and readiness. Use synthetic data only.
- The checklist distinguishes overlapping clicks from a proven SQL retry. Local Jira and SQLite tests verify the guard logic. Actual Jira permissions and Forge SQL still need live checks.
- Graph uses `objects(ids:)` as the user. Judge has 10 scopes, Marketplace 7. V1–V14 were verified on prior builds. V15 session notes are recorded in section 2.7.

## 7. Waiting on a human
- Apoorv owns the deployment, first live walkthrough, MCP entitlement check and production release.
- Pratun owns site upgrades and daily smoke testing. Satwik needs the upgraded dev build and two test users for FD-025 / FD-033.
- Pravardhan owns FD-006. Use the listing text and images from `1c23a10` and save the review-ticket link.
- Aayush owns Devpost. Check the 227-test count against CI on the submitted revision. Confirm the prize split in writing, four swag names, full names and Devpost handles. Use [VIDEO.md](docs/VIDEO.md) for the no-AI scene.

## 8. Environment notes
- On Windows run Forge and deploy scripts in PowerShell or cmd. Git Bash can remove the login. Use `npm.cmd` if needed. Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone requires `npm ci` and `npm ci --prefix static/main-ui`. Generate `manifest.yml` from `manifest.template.yml`. Restore Judge after every Marketplace build.
- For just the 20 integration cases, run `npm test -- test/integration/judge-path.test.mjs`. Node 22's experimental SQLite warning is expected.
- For the local UI, run `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <temporary-folder>` with Playwright and Chromium. Listing capture uses `node docs/listing/capture.mjs --only app`. Watch for font-only differences across operating systems.
- Judge MCP endpoint is `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.

- Finish the Vite build before linting. Concurrent lint can see an empty `dist`. Node 22.23.4 ran the offline Forge client rules with default runtime metadata. Standalone schema validation had flagged existing `app.rovo` on the earlier build. Forge documents this metadata and both current manifests retain it for MCP.
- FSRT 0.1.1 reported no findings on either app build. OpenGrep 1.16.2 ran 46 rules on 53 matching files per edition with no file errors. Six flags concerned local scripts and one concerned the Jira cache now isolated by invocation, installation and mode. The later upstream merge only changed tests and docs.

## 9. Usage at handoff
Utkarsh / Codex · five-hour window 75% used, weekly 32% used.
