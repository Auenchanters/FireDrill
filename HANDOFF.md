# HANDOFF

## 1. Status
- **15 Dec 2026, ~00:15 IST · Pravardhan (Antigravity)** · **Judge `development` `v3.7.0` deployed (`64d5e41`) + `PLAT-33512` Confluence no-AI re-verified live (`DRILL-110`, `promo-service`).**
- Both editions (`marketplace` and `judge`) pass **240/240** tests in 24 files, `typecheck`, `ui:build`, `check-listing.mjs` (13/13 blocks, 0 over limit; all 12 listing PNGs verified), and authenticated `forge lint` (0 issues on both Judge `development` and Marketplace `production`; Marketplace has 0 installations). Judge restored in local workspace.
- **Deployed & up-to-date:** Judge `f3be7939-…` **`development` `v3.7.0`** (`Runs on Atlassian` eligible; minor version bump). All 3 dev sites (`one-atlas-lyot.atlassian.net`, `firedrill-au.atlassian.net`, `one-atlas-snol.atlassian.net`) are `Version 3 · Up-to-date`. **Production** remains on Judge `v3.0.0` / Marketplace `v2.0.0` until remaining dev checks pass and production is approved.
- **Verified live (14–15 Dec):**
  - **Confluence linked-postmortem no-AI check (`FD-024` / `FD-059`, Pravardhan)** on `one-atlas-lyot.atlassian.net` (`v3.7.0`): **Turn into drill** on `PLAT-33512` created draft `DRILL-110` for **`promo-service`** (5/5 green validator ticks, Preview verified, left unpublished) with clean alert `HTTP 500 on POST /promo/validate (1,450 errors/min, promo-redis eviction rate 98%).`, Blast Map `promo-service` / `promo-redis` / `promo-db` / `checkout-api`, trap `Flushing promo-redis`, verified fix `Set PROMO_CACHE_STALE_WHILE_REVALIDATE=true and raise promo-redis maxmemory-policy to volatile-lru.`, zero `forge logs` errors, and Teamwork Graph `issues: 1, responders: 1, errors: 0`.
  - **Full 4-tab `FD-005` smoke check (`v3.7.0`, Pravardhan)** on `one-atlas-snol.atlassian.net` (`PLAT`): `War Room` (`DRILL-101..103`), `Drill Library` (no-AI helper text, zero Rovo mentions, `DRILL-104` 5/5 green ticks), `Readiness` (`auth-service 0/3`, `checkout-api 2/5`, `webhook-worker 2/2`), and `Settings` (MCP URL + no-AI privacy) all verified with 0 UI/console errors.
  - **No-AI Search walkthrough (`FD-059`, Pratun)** on `firedrill-au.atlassian.net` (`v3.6.0`, demo cleared): `KAN-3` → `DRILL-104` (100) → `KAN-4` Live Mode comment + issue panel, zero Forge log errors.
  - **Daily privacy report (`[PRIVACY]`, Pratun)** confirmed live on both `production` and `development` logs (`firedrill-privacy-report: 1 reported, 0 closed`).

## 2. Goal right now
Finish the remaining live checks on Judge `development` **`v3.7.0`** (two-user `FD-025`/`FD-033`, external MCP without Rovo entitlement), then promote Judge & Marketplace (`v3.7.0` no-AI build) to production ahead of the **Wed 16 Dec** minimum winning version review and **Fri 18 Dec** Marketplace submission + feature freeze.

## 3. Done this session
- `03eac55` / `fbd78e8`: claimed and ran initial `PLAT-33512` live Confluence check on `v3.6.0` (`DRILL-109`), surfacing two parser edge cases.
- `2293969`: fixed slash-joined labels (`Wrong move / trap:`) and parenthesized service dependencies (`Service: promo-service (depends on promo-redis, promo-db).`) in `src/shared/draft.ts` + `src/services/jira.ts`, with regression tests.
- `130e959` / `64d5e41`: fixed Confluence storage HTML entity decoding (`&quot;`, `&#39;`, `&apos;`, `&mdash;`, single-pass `&amp;`) in `src/services/confluence.ts` + regression test, synced README/Devpost to **240** tests and `27/27` UI smoke checks, and verified all 13 listing copy blocks + 12 PNG assets for `FD-006`.
- Deployed Judge `development` **`v3.7.0`** (`Runs on Atlassian` eligible, `forge lint` 0 issues on both Judge & Marketplace), re-verified `PLAT-33512` → `DRILL-110` (`promo-service`) live on `one-atlas-lyot.atlassian.net`, ran 4-tab `FD-005` smoke check on `one-atlas-snol.atlassian.net` (0 errors), confirmed `one-atlas-lyot` has Rovo entitled (and FireDrill MCP tools currently disabled in Admin), and verified zero errors + Teamwork Graph `issues: 1, responders: 1, errors: 0` in `forge logs -e development`.

## 4. In progress
- **FD-059**: offline + Judge dev `v3.7.0` deploy + Search walkthrough + `PLAT-33512` Confluence check + parser/Confluence fixes all done and verified live. Remaining before closing: external MCP without-Rovo check and production promotion (Judge + Marketplace).
- **FD-025 / FD-033**: unblocked on `v3.7.0`; Satwik to run the two-user live checklist ([INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md)).
- **FD-006 / FD-007**: Marketplace production redeploy (`FD-059` no-AI build) + Partner Portal submission (Pravardhan), and clean-site walkthrough on promoted Judge production (Sat 19 Dec).

## 5. Next steps, in order
1. **Satwik (`FD-025` / `FD-033`):** Run [INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on upgraded Judge `development` **`v3.7.0`** with two Jira accounts and separate project permissions. Record build (`v3.7.0`), A/B observations, keys, and returned IDs in `docs/STATUS.md`.
2. **Apoorv (MCP entitlement):** Check external MCP (`match-past-incident` from Claude Code) on a site without a Rovo entitlement after admin enables external MCP. Record in `SETUP_NOTES` section 3 and `BLUEPRINT` section 30.
3. **Production release (after steps 1–2 pass & team approves):** Deploy Judge (`v3.7.0`+) explicitly to `production`, run `npm run deploy:marketplace` for Marketplace `production`, restore Judge with `npm run build:judge`. Pratun upgrades team sites and runs `FD-005` smoke tests. Keep Marketplace app off install links.
4. **Wed 16 Dec** team review (if cuts needed: Confluence → Live Mode → Readiness). **Fri 18 Dec** `FD-006` Marketplace submission (save review-ticket link) & feature freeze. **Sat 19 Dec** `FD-007` clean-site install-link test. **Sun 20 Dec** `FD-009` early Devpost. **Mon 21–Tue 22 Dec** `FD-056` video (`docs/VIDEO.md`) & `FD-008` final Devpost (internal deadline Tue 22 Dec 8 PM IST).

## 6. Decisions and facts learned
- FD-059 removed the paid Rovo agent and skill; removing `rovo:agent`, `rovo:skill`, and the 2 write actions deployed as minor versions (`v3.6.0` → **`v3.7.0`**) cleanly without forcing a major-version bump on v3 installations. External MCP without a Rovo entitlement remains unverified.
- Fixed-rule builder (`src/shared/draft.ts`) + Confluence HTML entity decoder (`src/services/confluence.ts`) verified live on `v3.7.0` (`PLAT-33512` → `DRILL-110`): resolves `promo-service` with `promo-redis` + `promo-db` dependencies and `checkout-api` caller, clean alert text, 5/5 valid draft, zero Forge log errors.
- Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7. V1–V15 all verified (`V7` re-confirmed live on `v3.7.0` 14 Dec; `V15` in BLUEPRINT 2.7).
- `firedrill-privacy-report` daily trigger is live and verified on both `production` and `development` (`1 reported, 0 closed`, 0 errors).

## 7. Waiting on a human
- **Satwik:** two-user `FD-025`/`FD-033` live check on upgraded Judge `development` **`v3.7.0`**.
- **Apoorv / Pravardhan:** external MCP without-Rovo check, production release approval, and `FD-006` Marketplace Partner Portal submission (save review-ticket link).
- **Pratun:** production site upgrades and daily `FD-005` smoke checks after production promotion.
- **Aayush:** Devpost (`docs/DEVPOST.md` remaining `TODO`s: install link after prod promote, video link, Marketplace review ticket, full team names/Devpost handles, CI test count 240, prize split in writing, 4 swag names).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens, or passwords in `HANDOFF.md` or anywhere else.
- Active Judge installations (`f3be7939-4a5e-4b32-a692-a221f60ea409`): `development` **`v3.7.0`** (`Up-to-date` on `one-atlas-lyot.atlassian.net`, `firedrill-au.atlassian.net`, `one-atlas-snol.atlassian.net`); `production` `v3.0.0` (`Up-to-date` on `chowdharyapoorv26txg.atlassian.net`). Judge MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash — it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone requires `npm ci` and `npm ci --prefix static/main-ui`. Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- Local UI smoke: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>`. Listing capture: `node docs/listing/capture.mjs --only app`.

## 9. Usage at handoff
Pravardhan / Antigravity: usage figures unavailable.
