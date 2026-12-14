# HANDOFF

## 1. Status
- 14 Dec 2026, 18:33 IST · Satwik / Codex · `main` through `0d661d6` before this handoff. FD-025 and FD-033 have three new local integration tests. Live verification remains open.
- **208/208 tests across 24 files on both editions**, typechecks green, UI build passed, 13/13 listing checks. Node 22.24.0 on Linux. Judge restored. No runtime, manifest, deployment or access changes this session.
- Forge CLI 16.1.0 could not lint here because it was signed out. Apoorv verified `forge lint -e development` on both editions on Windows at `403ab92` and recorded 14/14 local UI checks in [UI_SMOKE.md](docs/qa/UI_SMOKE.md).
- Last reported Forge versions still include Rovo (`5a89163`). Judge `f3be7939-…` dev v3.5.0 / prod v3.0.0, Marketplace `8fba85a1-…` prod v2.0.0. FD-059 needs a deployment and site upgrade.

## 2. Goal right now
Ship FD-059 on Judge development and verify the six items for the 16 Dec review. Load demo data, play DRILL-101, match via external MCP, draft from incident text without AI, check checkout-api readiness and run the no-demo walkthrough.

## 3. Done this session
- `91e6a59` claimed FD-025 / FD-033 in [STATUS](docs/STATUS.md).
- `018a00b` added separate Jira project permissions per caller in `test/integration/judge-path.test.mjs`. The same cached source is visible to one user and hidden from the other in the picker, incident details, panel and MCP matches. Readiness excludes the hidden source's assignee. Both users see the shared drill.
- `6a44cc1` added checks in the same suite for lost access during `draftDrillFromIncident` and overlapping saves by two users. The simulated SQL store saw a duplicate drill ID and the retry preserved both source keys, titles and fixes. All 13 integration tests passed in six shuffled orders.
- `0d661d6` added [the live checklist](docs/qa/INCIDENT_ACCESS.md). This handoff returns both ticket rows to blocked pending live proof.

## 4. In progress
- **FD-059** landed in `b6710cc`, `1cbfb84`, `59d3b04`, `1c23a10` and `403ab92`. The issue panel and Library call `draftDrillFromIncident` → `src/services/drafting.ts` → `src/shared/draft.ts`. Live verification on this build is outstanding.
- **FD-025 / FD-033** need two Jira users on the upgraded Judge development installation. No edits are half finished.
- **FD-006 / FD-007** need a Marketplace submission with the updated assets and a clean-site walkthrough on the promoted Judge build.
- **[PRIVACY]** awaits confirmation of the first daily `firedrill-privacy-report` run.

## 5. Next steps, in order
1. Apoorv pulls `main` and runs `npm run build:judge` and `npm run deploy:judge` on the authorized development target from PowerShell. Module removal may require explicit major-version approval. Confirm the deployment version and upgrade the dev installation before testing.
2. Run the [README Search walkthrough](README.md#turn-your-own-incident-into-a-drill) on an isolated site without demo data. Check green ticks, Preview, Publish, Play (dashboards → ask who knows → fix, score 100), one same-project follow-up comment, and **Turn into drill** in the issue panel. Recheck the linked Confluence guidance on `PLAT-33512` on its original site. Update [DEVPOST](docs/DEVPOST.md) L12/L14 and remove `[FD-059]` only after proof.
3. Satwik runs [FD-025 / FD-033](docs/qa/INCIDENT_ACCESS.md) on the development build with two profiles and separate project permissions. Use fresh synthetic issues without competing matches. Record the build, A/B observations, keys and returned IDs in STATUS. Local tests alone cannot close either ticket.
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
- Graph uses `objects(ids:)` as the user. Judge has 10 scopes, Marketplace 7. V1–V14 were verified on prior builds. V15 remains open.

## 7. Waiting on a human
- Apoorv owns the deployment, first live walkthrough, MCP entitlement check and production release.
- Pratun owns site upgrades and daily smoke testing. Satwik needs the upgraded dev build and two test users for FD-025 / FD-033.
- Pravardhan owns FD-006. Use the listing text and images from `1c23a10` and save the review-ticket link.
- Aayush owns Devpost. Reconcile the 205-test counts in README and DEVPOST with CI (208 locally), confirm the prize split in writing, four swag names, full names and Devpost handles. Use [VIDEO.md](docs/VIDEO.md) for the no-AI scene.

## 8. Environment notes
- On Windows run Forge and deploy scripts in PowerShell or cmd. Git Bash can remove the login. Use `npm.cmd` if needed. Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone requires `npm ci` and `npm ci --prefix static/main-ui`. Generate `manifest.yml` from `manifest.template.yml`. Restore Judge after every Marketplace build.
- For just the 13 integration cases, run `npm test -- test/integration/judge-path.test.mjs`. Node 22's experimental SQLite warning is expected.
- For the local UI, run `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots docs/qa/shots` with Playwright and Chromium. Listing capture uses `node docs/listing/capture.mjs --only app`. Watch for font-only differences across operating systems.
- Judge MCP endpoint is `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.

## 9. Usage at handoff
Satwik / Codex · 5-hour and weekly percentages unavailable.
