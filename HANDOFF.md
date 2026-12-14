# HANDOFF

## 1. Status
- **14 Dec 2026, ~13:30 IST · Apoorv / Claude Code (cloud session) → next teammate.** FD-059 done in code: **Rovo removed** (team decision: Rovo is paid). `npm test` **205/205**, `npm run typecheck` clean, `npm run ui:build` ok, `node scripts/check-listing.mjs` 13/13, UI smoke **14/14** (`docs/qa/UI_SMOKE.md`).
- **⚠ Not pushed to GitHub yet.** The cloud session got HTTP 403 on every push (GitHub access for `Auenchanters/FireDrill` not granted to Claude). The commits are on branch `main-3pqccv` in the cloud session only. Apoorv: fix access (see 7) so they can be pushed and a PR opened to `main`.
- **Not run (needs a Forge login, not available in the cloud):** `forge lint`, `forge deploy`, `forge install --upgrade`. The manifest changed, so run them on a laptop (step 1).
- **Deployed builds still have Rovo:** Judge `f3be7939-…` dev v3.5.0 / prod v3.0.0, Marketplace `8fba85a1-…` prod v2.0.0. They match `5a89163`, not this branch.

## 2. Goal right now
- FD-059: ship the no-Rovo build. Minimum winning version (BLUEPRINT section 1) is now: demo seeds; DRILL-101 plays; MCP `match-past-incident` from Claude Code; **Turn into drill builds a valid draft with no AI**; Readiness shows checkout-api; bring-your-own incident works with demo cleared.
- Then as before: privacy-report log check, two-user + simultaneous-save checks, 16 Dec review, Marketplace submission 18 Dec, clean-site test 19 Dec, early Devpost 20 Dec, video 21–22 Dec.

## 3. Done this session (Apoorv / Claude Code, 14 Dec, branch `main-3pqccv`)
- `b6710cc` Rovo out of the app: `manifest.template.yml` loses `rovo:agent`, `rovo:skill`, actions `get-incident-details` / `save-drill-scenario` and their functions. `skills/` and the two action files deleted. **MCP stays** (`rovo:mcp`, 4 read-only tools). New resolver `draftDrillFromIncident` (`src/resolvers/index.ts`) → `src/services/drafting.ts` (`loadIncidentDetails`, `saveDraftScenario`, `draftDrillFromIncident`, same permission and ID-race rules as the old actions) → `src/shared/draft.ts` `buildDraftScenario` (fixed rules, no AI). UI: issue panel and Drill Library **Turn into drill** call it directly; Rovo wording gone from onboarding, library, settings. `createdBy` gains `'template'` (`'rovo'` still valid for old rows) in `types.ts` + `validate.ts`. Tests moved to `test/services/drafting-save.test.ts` and `test/services/incident-details.test.ts`; `judge-path.test.mjs` now drafts with no AI and still scores 100 + Live Mode comment.
- `1cbfb84` `test/shared/draft.test.ts` (16 tests, 1,500-case fuzz). A one-off 20,000-case fuzz: 0 invalid drafts.
- `59d3b04` `scripts/ui-smoke.mjs` (Playwright, local preview) + `docs/qa/UI_SMOKE.md` + `docs/qa/shots/`.
- `1c23a10` Docs: README, DEVPOST (Best Agents bonus dropped; Rovo live checks unticked until re-run), LISTING, `privacy.html`, SECURITY, SETUP_NOTES, VIDEO, AGENTS, BLUEPRINT (FD-059 note at the top of section 0; older Rovo text is history). `docs/img/architecture.{svg,png}` and listing `extra-2-library.png`, `extra-5-first-run.png` redone; `capture.mjs --theme dark` (default).
- This commit: STATUS (FD-059 row, FD-033/034 notes), this file, test counts in README/DEVPOST.

## 4. In progress
- **FD-059 live check:** nothing deployed yet (needs a laptop with Forge login).
- **FD-006 (Pravardhan):** Partner Portal listing → submit → review-ticket link. Listing copy and 2 images changed in `1c23a10`; use the new ones.
- **FD-007 (Pratun, Pravardhan):** clean-site walkthrough via the Judge prod install link (after the redeploy).
- **FD-025 / FD-033 (Satwik):** two-user visibility and simultaneous-save live checks. The save path is now the resolver, same rules.
- **`[PRIVACY]`:** first daily `firedrill-privacy-report` run not yet confirmed.

## 5. Next steps, in order
1. **Apoorv, PowerShell (not Git Bash):** `git fetch origin main-3pqccv` once pushed, review the PR, merge to `main`, `git pull`. Then `npm ci`, `npm run build:judge`, `forge lint` (expect "No issues"; if it says `app.rovo` is not allowed without an agent, remove the `rovo:` block under `app:` in the template and rebuild). Then `npm run deploy:judge` (dev). Removing modules may need `forge deploy -e development --approve MAJOR_VERSION_RULE --non-interactive`. Scopes are unchanged, so `forge install --upgrade` should not ask for new consent.
2. **Live check on one site (dev):** clear demo data → create a Bug with label `incident` and the README "Search" sample → Done → Drill Library → New drill from an incident → **Turn into drill** → draft appears with green ticks → Preview → Publish → Play `c1a/c2b/c3a` path (dashboards, ask who knows, fix) = 100 → follow-up Bug gets 1 Live Mode comment. Also **Turn into drill** on the issue panel. Then tick DEVPOST L12 and remove the `[FD-059]` markers. Confluence: Turn into drill on `PLAT-33512` should pick up the page's `Wrong move:` / `Verified fix:` (DEVPOST L14).
3. **Check MCP without Rovo:** on a site **without** a Rovo entitlement, enable external MCP and call `match-past-incident` from Claude Code. If MCP needs Rovo on the site, tell the team: the MCP bonus may need a Rovo-enabled site for judges. Record the result in `docs/SETUP_NOTES.md` section 3 and BLUEPRINT section 30.
4. Production: `npm run deploy:judge` with `-e production` for the Judge app, and `npm run deploy:marketplace` (then `npm run build:judge` again). Upgrade the team sites (`forge install --upgrade`).
5. **After ~15:00 UTC 14 Dec:** `forge logs -e production --since 24h` and `-e development`: expect `firedrill-privacy-report: N reported, M closed`. Tick DEVPOST L15, remove `[PRIVACY]`.
6. Satwik: two-user + simultaneous-save live checks → STATUS FD-025 / FD-033.
7. **Wed 16 Dec team review** on one site: the six items above. Cut order if needed: Confluence reading, Live Mode, Readiness tab.
8. **Fri 18 Dec** FD-006 Marketplace submission + feature freeze. **Sat 19** FD-007 clean-site test. **Sun 20** FD-009 early Devpost (Aayush). **Mon 21–Tue 22** FD-056 video (`docs/VIDEO.md`, scene 4 rewritten for no AI), FD-008 final form; internal deadline Tue 22 Dec 8:00 PM IST.

## 6. Decisions and facts learned
- **14 Dec: no Rovo (FD-059).** Rovo is paid, so the agent, skill and agent-only actions are gone and **Best Agents** is no longer entered. One submission wins at most one bonus anyway; MCP, Teamwork Graph and Marketplace remain.
- **MCP kept.** It is declared with Forge's `rovo:mcp` module and uses no Rovo AI in our code. Whether the site needs Rovo for external MCP is **unverified** (step 3).
- **Draft builder rules** (`src/shared/draft.ts`): needs a wrong move and a fix (from `Wrong move:` / `Trap:` / `Do not:` and `Verified fix:` / `Fix:` / `Resolution:` lines, at line start or inside running text, because Confluence bodies arrive flattened). Without them it refuses with a message saying which line to add; it never guesses. Primary service: Jira component, else the `Services:` line, else a known service named in the text. Three steps; clean path `c1a → c2b → c3a` = 100; the incident's wrong move is the trap in steps 1 and 3; choice order is a stable shuffle per incident.
- **Drafts are still human-published;** a draft can be previewed (play is recorded) but joins lists/readiness/advice only after publish.
- Earlier facts still true: Graph `objects(ids:)` as the user; Judge 10 scopes, Marketplace 7; upgrade with `forge install --upgrade -e <env> -s <site> -p Jira --confirm-scopes --non-interactive`; V1–V14 verified, V15 open.

## 7. Waiting on a human
- **Apoorv:** give Claude GitHub access so the branch can be pushed: connect GitHub at claude.ai (Settings → Connectors → GitHub), and make sure the Claude GitHub App is installed on `Auenchanters/FireDrill` (an org owner may need to do it). Then steps 1–4 on a laptop.
- **Pratun:** site upgrades after the redeploy; FD-005 smoke test.
- **Satwik:** FD-025 / FD-033 live checks.
- **Pravardhan:** FD-006 submission with the updated listing text and images.
- **Aayush + team:** prize split in writing, 4 swag names, full names and Devpost handles, early submission 20 Dec. Team should know Best Agents is dropped.

## 8. Environment notes
- **Windows: never run `forge` from Git Bash** (that includes `npm run deploy:*` and an agent's bash tool): it deletes the Forge login. Use PowerShell or cmd; `npm.cmd` if `npm.ps1` is blocked.
- Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone: `npm ci` at the root **and** `npm ci --prefix static/main-ui`.
- `manifest.yml` is generated: edit `manifest.template.yml`; after any Marketplace build, `npm run build:judge` again.
- UI smoke test: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots docs/qa/shots` (needs Playwright + Chromium).
- Listing images: `node docs/listing/capture.mjs --only app` (dark theme by default) with the local preview running; keep only the files whose content changed (fonts differ between Windows and Linux).
- Cloud sessions can't run `forge lint`/`deploy` (no Forge login) and, today, can't push (403).
- MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409` (a site admin enables external MCP first).

## 9. Usage at handoff
Apoorv / Claude Code (cloud): usage not visible in this session. Pravardhan / Antigravity: unavailable. Aayush / Claude Code: 5-hour 69%, weekly 80% (12 Dec).
