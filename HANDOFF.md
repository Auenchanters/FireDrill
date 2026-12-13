# HANDOFF

## 1. Status
- **13 Dec 2026, ~22:50 IST · Apoorv / Claude Code → next teammate.** Full functional check passed today, then a 10-agent audit of code, docs and this file; all 18 confirmed findings fixed in the commit that carries this file (`handoff: full check...`).
- **Tests and builds, run 13 Dec on Apoorv's Windows box:** `npm test` **191/191** on both editions (188 + 3 new Graph tests), `npm run typecheck` both, `npm run ui:build`, `node scripts/check-listing.mjs` 13/13, **`forge lint` "No issues found" on both editions**, CI green on `main`.
- **Live check, 13 Dec, Judge production v3 on `chowdharyapoorv26txg`:** all 4 MCP tools answer. `match-past-incident` `RedisTimeoutError checkout-api` → INC-204 (86) + INC-251 (47), INC-231 dropped; weak symptom → "Possible match: INC-231 (36%)"; `get-verified-runbook checkout-api` → RB-checkout step 4; `get-service-readiness checkout-api` and `find-service-responders CHECKOUT-API` both 2 of 5 (case fix works). Issue panel on `KAN-14` shows the INC-204 match on v3.
- **Deployed:** Judge `f3be7939-…` **dev v3.5.0, prod v3.0.0** (sharing on, Runs on Atlassian eligible). Marketplace `8fba85a1-…` **prod v2.0.0** (private, never share by install link). Nothing in `src/`, `static/`, `skills/` or the manifest changed since `5a89163`, so the deployed builds match `main` and **no redeploy is needed**.
- **Sites:** `one-atlas-lyot` dev v3.5.0 (Jira + Confluence + Rovo, Pravardhan); `chowdharyapoorv26txg` prod v3 (Jira only, Apoorv); `firedrill-au` and `one-atlas-snol` still **v2** (Pratun to upgrade).

## 2. Goal right now
- Minimum winning version (BLUEPRINT section 1) is live-verified: five items on `one-atlas-lyot` (dev v3.5.0, Pravardhan), and `match-past-incident` from Claude Code over MCP on `chowdharyapoorv26txg` (prod v3, Apoorv). Run the 16 Dec team review on one site with external MCP enabled so all six are shown in one place.
- Left before submission: privacy-report log check, two-user + simultaneous-save checks, Marketplace submission (18 Dec), clean-site install-link test (19 Dec), Devpost TODOs and early submission (20 Dec), video (21–22 Dec).

## 3. Done this session
**Apoorv, 13 Dec**
- Approvals 7–9 (`e92b70c`, `6669d31`, `83a7687`): assignee names no longer stored; privacy wording approved; support email added.
- FD-055 done (`1ab087e`): extra 4 MCP shot (`762d4d2`), highlight 2 from the live issue panel (`c9035d1`, `docs/listing/capture-live.mjs`), Rovo shot (extra 3) dropped by the team. Every listing image is ready.
- Upgraded `chowdharyapoorv26txg` to Judge prod v3 (`forge install --upgrade`, adds `report:personal-data`).
- Scanners: OpenGrep v2.1.0 (100 results, none actionable: 84 i18n, the rest checked safe) and FSRT v0.1.0 (0 vulns; a canary app proved it scans .ts). Only the Live Mode trigger uses `asApp`.
- **This commit:** 3 Graph tests in `test/services/graph-responders.test.ts` (ARI fallback, positional fallback, unrequested rows; a mutation of `graph.ts:80` makes 2 fail). Doc fixes from the audit: README (draft preview wording, Graph in both editions, deploy scripts must not run from Git Bash), `docs/privacy.html` (Graph reads assignees only, not linked pages), `docs/SETUP_NOTES.md` (teammates `deploy:judge` before `forge install`), `docs/DEVPOST.md` (Preview opens the War Room), `docs/LISTING.md` intro, BLUEPRINT section 18 manifest copy (`engine: mysql`, short function keys, template is the source of truth), STATUS rows FD-006/031/034.

**Pravardhan, 13 Dec** (`5a89163`, `c696fd1`, `5d5c79c`, `fd40154`)
- V7 Teamwork Graph live: `objects(ids:)` query, 5/5 calls `responders: 1, errors: 0`. V11 10-scope install; V12 (FD-037 skipped); V13 `docs/SETUP_NOTES.md`; `docs/img/architecture.png`.
- FD-024: Confluence-only runbook (`Runbook payments-ledger`) and linked postmortem (`PLAT-33512` → `DRILL-105`) proven live.
- FD-034 no-demo walkthrough: `PLAT-33510` → Rovo `DRILL-104` → publish → play 100 → `PLAT-33511` Live Mode comment.
- FD-025 / FD-033 draft visibility: draft `DRILL-107` hidden on all 5 surfaces until published; replacement draft `DRILL-108` did not leak.
- Section 25 smoke tests on `one-atlas-lyot`. Marketplace prod v2.0.0 deployed, private.

## 4. In progress
- **FD-006 (Pravardhan):** Partner Portal listing from `docs/LISTING.md` + `docs/listing/`, submit, save the review-ticket link.
- **FD-007 (Pratun, Pravardhan):** clean-site walkthrough through the Judge prod v3.0.0 install link.
- **FD-025 / FD-033 (Satwik):** two-user visibility (one user can open the source issue, one cannot) and simultaneous-save checks (`4d9ef0a`).
- **FD-005 (Pratun, Satwik, Pravardhan):** section 25 smoke test on `one-atlas-lyot` after any deploy.
- **`[PRIVACY]`:** first daily run of `firedrill-privacy-report` not yet seen (checked 16:20 UTC 13 Dec, v3 deployed ~14:30 UTC).

## 5. Next steps, in order
**Sun 14 – Tue 15 Dec**
1. **After ~15:00 UTC 14 Dec**, in PowerShell: `forge logs -e production --since 24h` and `forge logs -e development --since 24h`. Expect `firedrill-privacy-report: N reported, M closed`, no `failed`. Then tick DEVPOST.md L15 and remove the `[PRIVACY]` marker (L100).
2. Pratun: `forge install --upgrade` on `firedrill-au` and `one-atlas-snol` (development).
3. Satwik: two-user and simultaneous-save live checks; record results in STATUS FD-025 / FD-033.

**Wed 16 Dec: team review** of the six BLUEPRINT section 1 items on one site. Ask "does it feel like a quiz?". If anything fails, cut in this order: Confluence reading, Live Mode, Readiness tab.

**Fri 18 Dec: Marketplace submission and feature freeze 11:59 PM IST (FD-006)**
4. Redeploy `npm run deploy:marketplace` only if `src/` or `static/` changed after `5a89163`. Complete the listing, submit, paste the review-ticket link into DEVPOST.md L33 and L131. No ticket by 18 Dec → drop the Marketplace bonus from DEVPOST.md L28.

**Sat 19 – Sun 20 Dec**
5. FD-007: install the Judge prod link on a **clean** site as site admin and walk the README judge walkthrough. A broken link outranks every feature.
6. FD-009: fill DEVPOST.md TODOs (install link L30, video L31, team names L37) and submit early (Aayush, Representative).

**Mon 21 – Tue 22 Dec**
7. FD-056 video from `docs/VIDEO.md` (real scores, 1080p, under 5:00, public YouTube). FD-008 final form. Internal deadline **Tue 22 Dec 8:00 PM IST** (official 1:30 AM IST 23 Dec). Keep both apps and the link alive until **3 Feb 2027**.

## 6. Decisions and facts learned
- **Teamwork Graph (V7):** `objects(ids: [ID!]!)` with `... on JiraWorkItem { issueId assignee { ... on AtlassianUser { accountId name } } }`; `Query.jiraWorkItem` does not exist. Scopes `read:graph:issue:jira` + `read:graph:user:atlassian`, in **both** editions.
- **Editions:** Judge 10 scopes; Marketplace 7 (drops the 3 Confluence scopes; keeps Graph and `report:personal-data`, so not all 7 are Jira scopes).
- **Rovo screenshot dropped (13 Dec):** the listing uses no Rovo image. Rovo stays in the app.
- **Draft preview:** a draft can be played in preview (and that play is recorded), but joins the drill list, readiness and advice only after a person publishes it.
- **Scope changes on upgrade:** `forge install --upgrade -e <env> -s <site> -p Jira --confirm-scopes --non-interactive`; major deploys: `forge deploy -e <env> --approve MAJOR_VERSION_RULE --non-interactive`.
- **V1–V14 verified** (BLUEPRINT section 30). V15 (session recordings) open.
- **Known limits, accepted:** Live Mode reads as the app (only same-project or demo incidents); no admin role for settings/publishing (approvals item 11); npm audit warnings from `@forge/*` (item 12).

## 7. Waiting on a human
- **Pratun:** upgrade `firedrill-au` + `one-atlas-snol` to v3; FD-005 smoke test after any deploy (with Satwik, Pravardhan).
- **Satwik:** confirm `forge lint -e development` on your box; FD-025 / FD-033 live checks.
- **Pravardhan:** FD-006 submission and review-ticket link by 18 Dec.
- **Aayush (Representative) + team:** prize split in writing, 4 of 6 swag names, full names and Devpost handles, early submission by 20 Dec.
- **Anyone, after 15:00 UTC 14 Dec:** the `[PRIVACY]` log check (step 1).
- **P4:** FD-038 session recordings (V15).
- **Apoorv:** nothing pending; free for the review and video.

## 8. Environment notes
- **Windows: never run `forge` from Git Bash**, and that includes `npm run deploy:judge` / `deploy:marketplace` (they call forge) and an agent's bash tool. Forge runs `whoami /user`, Git's `whoami` fails, and Forge deletes `%LOCALAPPDATA%\Atlassian\Forge\credentials.json`. Use a normally opened PowerShell or cmd. Use `npm.cmd` if `npm.ps1` is blocked.
- Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`. On Node 26 it prints an "unsupported" warning but works.
- Fresh clone: `npm ci` at the root **and** `npm ci --prefix static/main-ui` (the UI pins TypeScript 5.x).
- `manifest.yml` is generated: edit `manifest.template.yml`. After any Marketplace build, run `npm run build:judge` again.
- Local UI without Forge: `npm --prefix static/main-ui run dev` → `http://localhost:5173`.
- Listing images: `node docs/listing/capture.mjs` (local preview) and `node docs/listing/capture-live.mjs` (live site; you sign in, the script never does; profile in `~/.firedrill-capture-profile`, delete it when done).
- MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409` (a site admin enables external MCP first).
- Public repo: no tokens, passwords or personal emails; the support address in `docs/privacy.html` / `docs/LISTING.md` is deliberate (approvals item 9).

## 9. Usage at handoff
Apoorv / Claude Code: 5-hour 57%, weekly 70%, context 38%. Pravardhan / Antigravity: unavailable. Aayush / Claude Code: 5-hour 69%, weekly 80% (12 Dec).
