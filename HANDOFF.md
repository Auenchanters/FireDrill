# HANDOFF

## 1. Status
- **14 Dec 2026, 19:25 IST · Satwik / Antigravity** (continuing the Codex session cut off by usage limits) · last code commit is the handoff commit after `13bc198` on `main`. No Forge login, deployment, upgrade or submission. FD-038 done. **All offline FD-059 / FD-005 work is done**; only login, deploy, live-site and human tasks remain.
- Both editions passed 238/238 tests in 24 files and typechecking. UI build, 27/27 local Chromium checks, 13/13 listing checks and the integration suite in 3 shuffled orders passed. Judge restored.
- Judge passed offline Forge client lint with default runtime data. Authenticated lint last reported at `403ab92`. Check both editions again before deployment.
- Last reported Forge versions still include Rovo (`5a89163`). Judge `f3be7939-…` dev v3.5.0 / prod v3.0.0, Marketplace `8fba85a1-…` prod v2.0.0. FD-059 needs a deployment and site upgrade.

## 2. Goal right now
Ship FD-059 on Judge development and verify the six items for the 16 Dec review. Load demo data, play DRILL-101, match via external MCP, draft from incident text without AI, check checkout-api readiness and run the no-demo walkthrough.

## 3. Done this session
- `5e47330` claimed FD-038 / FD-059. `b8a3236` recorded [V15](docs/BLUEPRINT.md#27-notes-from-the-session-videos) with links to all three sessions. The written Q&A confirms AI is optional. The admin MCP step belongs in the judge walkthrough.
- `d316653` covers both MCP manifests, older drafts and linked postmortems. `e8cc32c` fixes ambiguous action labels, byline-only fixes, alert text and duplicate service edges. A rejected draft leaves no new incident or drill behind.
- `13bc198` fixes stale draft previews and demo clearing in the UI. See [local browser checks](docs/qa/UI_SMOKE.md).
- Handoff commit: header logo uses `static/icons/firedrill.svg` instead of the 🔥 emoji (rendered as an empty box without an emoji font) with a smoke check; BLUEPRINT drops the old agent manifest, prompts and Rovo judge steps (dated live evidence kept); UI_SMOKE updated to 27 checks.
- Upstream protections remain in place for per-user Jira access, concurrent saves, published replacements, installation-specific issue types and per-issue Graph fallbacks. See [access tests](docs/qa/INCIDENT_ACCESS.md) and [Graph notes](docs/GRAPH_NOTES.md).

## 4. In progress
- Nothing half finished. Offline FD-005 / FD-059 work is closed; the rest needs Forge login or a live site.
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
- Aayush owns Devpost. Check the 238-test count against CI on the submitted revision. Confirm the prize split in writing, four swag names, full names and Devpost handles. Use [VIDEO.md](docs/VIDEO.md) for the no-AI scene.

## 8. Environment notes
- On Windows run Forge and deploy scripts in PowerShell or cmd. Git Bash can remove the login. Use `npm.cmd` if needed. Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone requires `npm ci` and `npm ci --prefix static/main-ui`. Generate `manifest.yml` from `manifest.template.yml`. Restore Judge after every Marketplace build.
- For just the integration cases, run `npm test -- test/integration/judge-path.test.mjs`. Node 22's experimental SQLite warning is expected.
- For the local UI, run `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <temporary-folder>` with Playwright and Chromium. Listing capture uses `node docs/listing/capture.mjs --only app`. Watch for font-only differences across operating systems. Satwik's WSL machine has no Playwright or Chromium installed now; the 27/27 run used a temporary install.
- Judge MCP endpoint is `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.

- Finish the Vite build before linting. Concurrent lint can see an empty `dist`. Node 22.23.4 ran the offline Forge client rules with default runtime metadata. Standalone schema validation had flagged existing `app.rovo` on the earlier build. Forge documents this metadata and both current manifests retain it for MCP.
- FSRT 0.1.1 reported no findings on either app build. OpenGrep 1.16.2 ran 46 rules on 53 matching files per edition with no file errors. Six flags concerned local scripts and one concerned the Jira cache now isolated by invocation, installation and mode. The later upstream merge only changed tests and docs.

## 9. Usage at handoff
Satwik · Codex hit its limit mid-handoff; Antigravity finished it. Usage figures unavailable.
