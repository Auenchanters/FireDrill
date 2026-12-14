# HANDOFF

## 1. Status
- **14 Dec 2026, ~23:25 IST · Pravardhan (Antigravity)** · **FD-024 / FD-059 `PLAT-33512` live Confluence no-AI re-check verified on Judge `development` `v3.6.0`.**
- Local checks green on Judge edition: **238/238** tests in 24 files, `typecheck`, `ui:build`.
- **Deployed & upgraded (Pratun, `a253d1e`):** Judge `f3be7939-…` **`development` `v3.6.0`** (`Runs on Atlassian` eligible; minor version bump). All 3 dev sites (`one-atlas-lyot.atlassian.net`, `firedrill-au.atlassian.net`, `one-atlas-snol.atlassian.net`) are `Up-to-date` on v3 (`v3.6.0`). **Production** remains on Judge `v3.0.0` / Marketplace `v2.0.0` until remaining dev checks pass and production is approved.
- **Verified live (14 Dec):**
  - **Confluence linked-postmortem no-AI check (`FD-024` / `FD-059`, Pravardhan)** on `one-atlas-lyot.atlassian.net` (`v3.6.0`): **Turn into drill** from `PLAT-33512` issue panel created draft `DRILL-109` (5/5 green validator ticks, Preview played through, left unpublished) picking up `Postmortem PLAT-33512` (`ENGS` page `3506187`) symptoms (`HTTP 500 on POST /promo/validate`, `promo-redis eviction rate 98%`), trap (`Flushing promo-redis`), and verified fix (`Set PROMO_CACHE_STALE_WHILE_REVALIDATE=true and raise promo-redis maxmemory-policy to volatile-lru.`).
  - **No-AI Search walkthrough (`FD-059`, Pratun)** on `firedrill-au.atlassian.net` (`v3.6.0`, demo cleared): `KAN-3` → `DRILL-104` (100) → `KAN-4` Live Mode comment + issue panel, zero Forge log errors.
  - **Daily privacy report (`[PRIVACY]`, Pratun)** confirmed live on both `production` and `development` logs (`firedrill-privacy-report: 1 reported, 0 closed`).

## 2. Goal right now
Finish the remaining live checks on Judge `development` **`v3.6.0`** (two-user `FD-025`/`FD-033`, external MCP without Rovo entitlement, plus optional 2-line `src/shared/draft.ts` parser polish from the `PLAT-33512` check), then promote Judge & Marketplace to production ahead of the **Wed 16 Dec** minimum winning version review and **Fri 18 Dec** Marketplace submission + feature freeze.

## 3. Done this session
- `03eac55`: claimed `FD-059` `PLAT-33512` Confluence guidance re-check in `docs/STATUS.md`.
- Verified live on `one-atlas-lyot.atlassian.net` (`v3.6.0`): `PLAT-33512` → **Turn into drill** → draft `DRILL-109` (5/5 green ticks; Preview verified trap & verified fix from `Postmortem PLAT-33512`; left unpublished).
- Identified two minor `src/shared/draft.ts` parser edge cases exposed by `Postmortem PLAT-33512`:
  1. Slash-joined label `Wrong move / trap:` stops `NEXT_LABEL` at `trap:`, leaving trailing `Wrong move /` at the end of the `Symptoms:` alert string.
  2. Parenthesized `Service: promo-service (depends on promo-redis, promo-db).` doesn't match `parseServicesLine`'s `depends on` regex, so `primary` fell back to `checkout-api`.
- Updated `docs/DEVPOST.md`, `docs/STATUS.md`, and `HANDOFF.md`; ran `npm test` (238/238 green) and `npm run typecheck`.

## 4. In progress
- **FD-059**: offline + Judge dev `v3.6.0` deploy + Search walkthrough + `PLAT-33512` Confluence guidance re-check done. Remaining before closing: optional `src/shared/draft.ts` parser polish (compound `Wrong move / trap:` label + parenthesized `(depends on ...)` services), external MCP without-Rovo check, and production promotion (Judge + Marketplace).
- **FD-025 / FD-033**: unblocked on `v3.6.0`; Satwik to run the two-user live checklist ([INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md)).
- **FD-006 / FD-007**: Marketplace production redeploy (`FD-059` no-AI build) + Partner Portal submission (Pravardhan), and clean-site walkthrough on promoted Judge production (Sat 19 Dec).

## 5. Next steps, in order
1. **Optional quick polish (`src/shared/draft.ts` + `test/shared/draft.test.ts`):** Handle slash-joined labels (`Wrong move / trap:`) in `NEXT_LABEL`/`firstLabeled` and parenthesized `(depends on ...)` in `parseServicesLine` so `PLAT-33512` alerts have no trailing `Wrong move /` and primary service resolves to `promo-service` with `promo-redis` + `promo-db` dependencies.
2. **Satwik (`FD-025` / `FD-033`):** Run [INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on upgraded Judge `development` `v3.6.0` with two Jira accounts and separate project permissions. Record build (`v3.6.0`), A/B observations, keys, and returned IDs in `docs/STATUS.md`.
3. **Apoorv (MCP entitlement):** Check external MCP (`match-past-incident` from Claude Code) on a site without a Rovo entitlement after admin enables external MCP. Record in `SETUP_NOTES` section 3 and `BLUEPRINT` section 30.
4. **Production release (after steps 1–3 pass & team approves):** Deploy Judge explicitly to `production` (`v3.6.0` → prod), run `npm run deploy:marketplace` for Marketplace `production`, restore Judge with `npm run build:judge`. Pratun upgrades team sites and runs `FD-005` smoke tests. Keep Marketplace app off install links.
5. **Wed 16 Dec** team review (if cuts needed: Confluence → Live Mode → Readiness). **Fri 18 Dec** `FD-006` Marketplace submission (save review-ticket link) & feature freeze. **Sat 19 Dec** `FD-007` clean-site install-link test. **Sun 20 Dec** `FD-009` early Devpost. **Mon 21–Tue 22 Dec** `FD-056` video (`docs/VIDEO.md`) & `FD-008` final Devpost (internal deadline Tue 22 Dec 8 PM IST).

## 6. Decisions and facts learned
- FD-059 removed the paid Rovo agent and skill; removing `rovo:agent`, `rovo:skill`, and the 2 write actions deployed as minor version **`v3.6.0`** cleanly without forcing a major-version bump on v3 installations. External MCP without a Rovo entitlement remains unverified.
- Fixed-rule builder (`src/shared/draft.ts`) verified live with a Confluence-backed postmortem (`PLAT-33512` → `DRILL-109`): reads Confluence body even when Jira description is terse, produces 5/5 valid draft, and surfaces the exact wrong move and verified fix in Preview.
- Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7. V1–V15 all verified (`V7`/`V11` on `v3.5.0`, `V15` in BLUEPRINT 2.7).
- `firedrill-privacy-report` daily trigger is live and verified on both `production` and `development` (`1 reported, 0 closed`, 0 errors).

## 7. Waiting on a human
- **Satwik:** two-user `FD-025`/`FD-033` live check on upgraded Judge `development` `v3.6.0`.
- **Apoorv / Pravardhan:** external MCP without-Rovo check, approval for optional `draft.ts` parser polish + production release, and `FD-006` Marketplace Partner Portal submission (save review-ticket link).
- **Pratun:** production site upgrades and daily `FD-005` smoke checks after production promotion.
- **Aayush:** Devpost (`docs/DEVPOST.md` remaining `TODO`s: install link after prod promote, video link, Marketplace review ticket, full team names/Devpost handles, CI test count 238, prize split in writing, 4 swag names).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens, or passwords in `HANDOFF.md` or anywhere else.
- Active Judge installations (`f3be7939-4a5e-4b32-a692-a221f60ea409`): `development` **`v3.6.0`** (`Up-to-date` on `one-atlas-lyot.atlassian.net`, `firedrill-au.atlassian.net`, `one-atlas-snol.atlassian.net`); `production` `v3.0.0` (`Up-to-date` on `chowdharyapoorv26txg.atlassian.net`). Judge MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash — it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone requires `npm ci` and `npm ci --prefix static/main-ui`. Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- Local UI smoke: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>`. Listing capture: `node docs/listing/capture.mjs --only app`.

## 9. Usage at handoff
Pravardhan / Antigravity: usage figures unavailable.
