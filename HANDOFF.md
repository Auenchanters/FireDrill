# HANDOFF

## 1. Status
- **14 Dec 2026, ~19:55 IST · Pratun (Antigravity)** · **FD-059 deployed to Judge `development` `v3.6.0` + live Search walkthrough & `[PRIVACY]` verified.**
- Both editions (`marketplace` and `judge`) passed **238/238** tests in 24 files, `typecheck`, `ui:build`, 13/13 listing checks, and authenticated `forge lint -e development` (0 issues). Judge restored in local workspace.
- **Deployed & upgraded:** Judge `f3be7939-…` **`development` `v3.6.0`** (`Runs on Atlassian` eligible; minor version bump — no breaking major-version prompt). Upgraded `firedrill-au.atlassian.net` and `one-atlas-snol.atlassian.net` from v2 → v3 (`Up-to-date`), alongside `one-atlas-lyot.atlassian.net` (`Up-to-date` on v3). **Production** remains on Judge `v3.0.0` / Marketplace `v2.0.0` (old Rovo builds) until remaining dev checks pass and production is approved.
- **Verified live (14 Dec):**
  - **No-AI Search walkthrough (FD-059)** on `firedrill-au.atlassian.net` (`v3.6.0`, demo data cleared): `KAN-3` (`Bug`, `incident`, `Done`) → **Turn into drill** → `DRILL-104` (green validator ticks, Preview, Publish, Play clean path score `100`) → same-project follow-up `KAN-4` received 1 automatic Live Mode comment (`KAN-3` 93%, `DRILL-104`) + FireDrill issue panel match; **Turn into drill** on `KAN-3`'s issue panel also verified, zero errors in `forge logs`.
  - **Daily privacy report (`[PRIVACY]`)** confirmed in `forge logs`: `production` (`2026-12-14T09:02:43.455Z`, `044b83d3-65dd-4407-9f1b-55d542e3e522`) and `development` (`2026-12-13T19:43:11.626Z`, `99fd6e2d-a671-4bda-b72a-61e5dadc855d`) both logged `firedrill-privacy-report: 1 reported, 0 closed`.
- Prior session (`1aaef14`, 14 Dec, Satwik): all offline FD-059 / FD-005 / FD-038 work complete (238/238 tests, 27/27 local Chromium checks, SVG header logo, Rovo-free BLUEPRINT).

## 2. Goal right now
Finish the remaining live checks on upgraded Judge `development` **`v3.6.0`** (two-user `FD-025`/`FD-033`, `PLAT-33512` Confluence guidance re-check on `one-atlas-lyot.atlassian.net`, external MCP without Rovo entitlement), then promote Judge & Marketplace to production ahead of the **Wed 16 Dec** minimum winning version review and **Fri 18 Dec** Marketplace submission + feature freeze.

## 3. Done this session
- `d1de0b7`: claimed FD-059 dev deploy and live verification in `docs/STATUS.md`.
- Ran authenticated `forge lint -e development` (0 issues) + 238/238 tests + typecheck on both Marketplace (`8fba85a1-…`) and Judge (`f3be7939-…`), plus `ui:build` and 13/13 listing checks.
- Deployed Judge `development` **`v3.6.0`** (`Runs on Atlassian` eligible) and upgraded `firedrill-au.atlassian.net` and `one-atlas-snol.atlassian.net` from v2 → v3 (`report:personal-data` added; all 3 dev sites now `Up-to-date` on `v3.6.0`).
- Verified README no-demo Search walkthrough end to end on `firedrill-au.atlassian.net` (`KAN-3` → `DRILL-104` → `100` → `KAN-4` 1 Live Mode comment + issue panel + issue-panel **Turn into drill**).
- Confirmed `firedrill-privacy-report: 1 reported, 0 closed` live on both `production` and `development` logs; checked off `[FD-059]` and `[PRIVACY]` in `docs/DEVPOST.md` and updated `docs/STATUS.md`.
- Prior Satwik session (`5e47330`..`1aaef14`): FD-038 V15 notes, MCP/legacy-draft/builder hardening, UI smoke 27/27, SVG header logo, Rovo-free BLUEPRINT.

## 4. In progress
- **FD-059**: offline + Judge dev `v3.6.0` deploy + isolated no-demo Search walkthrough done. Remaining before closing: `PLAT-33512` Confluence linked-postmortem re-check on `one-atlas-lyot.atlassian.net`, external MCP without-Rovo check, and production promotion (Judge + Marketplace).
- **FD-025 / FD-033**: unblocked now that all dev sites are on `v3.6.0`; Satwik to run the two-user live checklist ([INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md)).
- **FD-006 / FD-007**: Marketplace production redeploy (`FD-059` no-AI build) + Partner Portal submission (Pravardhan), and clean-site walkthrough on promoted Judge production (Sat 19 Dec).

## 5. Next steps, in order
1. **Satwik (`FD-025` / `FD-033`):** Run [INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on upgraded Judge `development` `v3.6.0` with two Jira accounts and separate project permissions. Record build (`v3.6.0`), A/B observations, keys, and returned IDs in `docs/STATUS.md`.
2. **Pravardhan / Apoorv (`FD-024` / `FD-059`):** On `one-atlas-lyot.atlassian.net` (already `Up-to-date` on `v3.6.0`), click **Turn into drill** on `PLAT-33512` and confirm the no-AI builder picks up the linked Confluence postmortem's `Wrong move:` / `Verified fix:` lines (`docs/DEVPOST.md` L14).
3. **Apoorv (MCP entitlement):** Check external MCP (`match-past-incident` from Claude Code) on a site without a Rovo entitlement after admin enables external MCP. Record in `SETUP_NOTES` section 3 and `BLUEPRINT` section 30.
4. **Production release (after steps 1–3 pass & team approves):** Deploy Judge explicitly to `production` (`v3.6.0` → prod), run `npm run deploy:marketplace` for Marketplace `production`, restore Judge with `npm run build:judge`. Pratun upgrades team sites and runs `FD-005` smoke tests. Keep Marketplace app off install links.
5. **Wed 16 Dec** team review (if cuts needed: Confluence → Live Mode → Readiness). **Fri 18 Dec** `FD-006` Marketplace submission (save review-ticket link) & feature freeze. **Sat 19 Dec** `FD-007` clean-site install-link test. **Sun 20 Dec** `FD-009` early Devpost. **Mon 21–Tue 22 Dec** `FD-056` video (`docs/VIDEO.md`) & `FD-008` final Devpost (internal deadline Tue 22 Dec 8 PM IST).

## 6. Decisions and facts learned
- FD-059 removed the paid Rovo agent and skill; removing `rovo:agent`, `rovo:skill`, and the 2 write actions deployed as minor version **`v3.6.0`** cleanly without forcing a major-version bump on v3 installations. The four read-only tools still use `rovo:mcp`. External MCP without a Rovo entitlement remains unverified.
- Fixed-rule builder (`src/shared/draft.ts`) needs a wrong move and a fix from the incident or linked postmortem; clean path is `c1a → c2b → c3a`; earlier `createdBy: 'rovo'` rows remain readable.
- Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7. V1–V15 all verified (`V7`/`V11` on `v3.5.0`, `V15` in BLUEPRINT 2.7).
- `firedrill-privacy-report` daily trigger is live and verified on both `production` and `development` (`1 reported, 0 closed`, 0 errors).

## 7. Waiting on a human
- **Satwik:** two-user `FD-025`/`FD-033` live check on upgraded Judge `development` `v3.6.0`.
- **Apoorv / Pravardhan:** `PLAT-33512` Confluence re-check on `one-atlas-lyot.atlassian.net`, external MCP without-Rovo check, production release approval, and `FD-006` Marketplace Partner Portal submission (save review-ticket link).
- **Pratun:** production site upgrades and daily `FD-005` smoke checks after production promotion.
- **Aayush:** Devpost (`docs/DEVPOST.md` remaining `TODO`s: install link after prod promote, video link, Marketplace review ticket, full team names/Devpost handles, CI test count 238, prize split in writing, 4 swag names).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens, or passwords in `HANDOFF.md` or anywhere else.
- Active Judge installations (`f3be7939-4a5e-4b32-a692-a221f60ea409`): `development` **`v3.6.0`** (`Up-to-date` on `one-atlas-lyot.atlassian.net`, `firedrill-au.atlassian.net`, `one-atlas-snol.atlassian.net`); `production` `v3.0.0` (`Up-to-date` on `chowdharyapoorv26txg.atlassian.net`). Judge MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash — it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone requires `npm ci` and `npm ci --prefix static/main-ui`. Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- Local UI smoke: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>`. Listing capture: `node docs/listing/capture.mjs --only app`.

## 9. Usage at handoff
Pratun / Antigravity: usage figures unavailable.
