# HANDOFF

## 1. Status
- **14 Dec 2026, ~23:35 IST · Pravardhan (Antigravity)** · **FD-024 / FD-059 `PLAT-33512` live Confluence no-AI re-check verified + `draft.ts`/`jira.ts` parser fixes landed + docs synced.**
- Both editions (`marketplace` and `judge`) pass **240/240** tests in 24 files, `typecheck`, `ui:build`, and `check-listing.mjs` (13/13 blocks, 0 over limit; all 12 listing PNGs verified against exact pixel dimensions). Judge restored in local workspace.
- **Deployed & upgraded (Pratun, `a253d1e`):** Judge `f3be7939-…` **`development` `v3.6.0`** (`Runs on Atlassian` eligible; minor version bump). All 3 dev sites (`one-atlas-lyot.atlassian.net`, `firedrill-au.atlassian.net`, `one-atlas-snol.atlassian.net`) are `Up-to-date` on v3 (`v3.6.0`). **Production** remains on Judge `v3.0.0` / Marketplace `v2.0.0` until remaining dev checks pass and production is approved. *(Note: `2293969` parser polish is on `main` and will go out with the next dev/prod deploy.)*
- **Verified live (14 Dec):**
  - **Confluence linked-postmortem no-AI check (`FD-024` / `FD-059`, Pravardhan)** on `one-atlas-lyot.atlassian.net` (`v3.6.0`): **Turn into drill** from `PLAT-33512` issue panel created draft `DRILL-109` (5/5 green validator ticks, Preview played through, left unpublished) picking up `Postmortem PLAT-33512` (`ENGS` page `3506187`) symptoms, trap (`Flushing promo-redis`), and verified fix (`Set PROMO_CACHE_STALE_WHILE_REVALIDATE=true and raise promo-redis maxmemory-policy to volatile-lru.`).
  - **No-AI Search walkthrough (`FD-059`, Pratun)** on `firedrill-au.atlassian.net` (`v3.6.0`, demo cleared): `KAN-3` → `DRILL-104` (100) → `KAN-4` Live Mode comment + issue panel, zero Forge log errors.
  - **Daily privacy report (`[PRIVACY]`, Pratun)** confirmed live on both `production` and `development` logs (`firedrill-privacy-report: 1 reported, 0 closed`).

## 2. Goal right now
Finish the remaining live checks on Judge `development` (two-user `FD-025`/`FD-033`, external MCP without Rovo entitlement), then promote Judge & Marketplace (`2293969`+ no-AI build) to production ahead of the **Wed 16 Dec** minimum winning version review and **Fri 18 Dec** Marketplace submission + feature freeze.

## 3. Done this session
- `03eac55`: claimed `FD-059` `PLAT-33512` Confluence guidance re-check in `docs/STATUS.md`.
- `fbd78e8`: verified live on `one-atlas-lyot.atlassian.net` (`v3.6.0`): `PLAT-33512` → **Turn into drill** → draft `DRILL-109` (5/5 green ticks; Preview verified Confluence trap & verified fix; left unpublished); updated `docs/DEVPOST.md`, `docs/STATUS.md`, `HANDOFF.md`.
- `2293969`: fixed both parser edge cases surfaced live in `src/shared/draft.ts` and `src/services/jira.ts` (slash-joined labels like `Wrong move / trap:` no longer leave trailing text in alerts; parenthesized `Service: promo-service (depends on promo-redis, promo-db).` parses `promo-service` with dependencies instead of falling back to `checkout-api`) with regression tests in `test/shared/draft.test.ts` and `test/services/jira-helpers.test.ts` (**239/239** green on both editions).
- Synced stale `227` → `240` test counts and `27/27` UI smoke count in `README.md` and `docs/DEVPOST.md`, decoded Confluence storage HTML entities (`&quot;`, `&#39;`, `&apos;`, `&mdash;`, single-pass `&amp;`) in `src/services/confluence.ts` + regression test, and verified all 13 listing copy blocks + 12 PNG asset dimensions for `FD-006`.

## 4. In progress
- **FD-059**: offline + Judge dev `v3.6.0` deploy + Search walkthrough + `PLAT-33512` Confluence check + parser polish (`2293969`) done. Remaining before closing: external MCP without-Rovo check and production promotion (Judge + Marketplace).
- **FD-025 / FD-033**: unblocked on `v3.6.0`; Satwik to run the two-user live checklist ([INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md)).
- **FD-006 / FD-007**: Marketplace production redeploy (`FD-059` no-AI build) + Partner Portal submission (Pravardhan), and clean-site walkthrough on promoted Judge production (Sat 19 Dec).

## 5. Next steps, in order
1. **Satwik (`FD-025` / `FD-033`):** Run [INCIDENT_ACCESS.md](docs/qa/INCIDENT_ACCESS.md) on upgraded Judge `development` `v3.6.0` with two Jira accounts and separate project permissions. Record build (`v3.6.0`), A/B observations, keys, and returned IDs in `docs/STATUS.md`.
2. **Apoorv (MCP entitlement):** Check external MCP (`match-past-incident` from Claude Code) on a site without a Rovo entitlement after admin enables external MCP. Record in `SETUP_NOTES` section 3 and `BLUEPRINT` section 30.
3. **Production release (after steps 1–2 pass & team approves):** Deploy Judge (`2293969`+) explicitly to `production`, run `npm run deploy:marketplace` for Marketplace `production`, restore Judge with `npm run build:judge`. Pratun upgrades team sites and runs `FD-005` smoke tests. Keep Marketplace app off install links.
4. **Wed 16 Dec** team review (if cuts needed: Confluence → Live Mode → Readiness). **Fri 18 Dec** `FD-006` Marketplace submission (save review-ticket link) & feature freeze. **Sat 19 Dec** `FD-007` clean-site install-link test. **Sun 20 Dec** `FD-009` early Devpost. **Mon 21–Tue 22 Dec** `FD-056` video (`docs/VIDEO.md`) & `FD-008` final Devpost (internal deadline Tue 22 Dec 8 PM IST).

## 6. Decisions and facts learned
- FD-059 removed the paid Rovo agent and skill; removing `rovo:agent`, `rovo:skill`, and the 2 write actions deployed as minor version **`v3.6.0`** cleanly without forcing a major-version bump on v3 installations. External MCP without a Rovo entitlement remains unverified.
- Fixed-rule builder (`src/shared/draft.ts`) verified live with a Confluence-backed postmortem (`PLAT-33512` → `DRILL-109`) and hardened in `2293969` for slash-joined labels (`Wrong move / trap:`) and parenthesized `(depends on ...)` service lines.
- Graph uses `objects(ids:)` as the user; Judge has 10 scopes, Marketplace 7. V1–V15 all verified (`V7`/`V11` on `v3.5.0`, `V15` in BLUEPRINT 2.7).
- `firedrill-privacy-report` daily trigger is live and verified on both `production` and `development` (`1 reported, 0 closed`, 0 errors).

## 7. Waiting on a human
- **Satwik:** two-user `FD-025`/`FD-033` live check on upgraded Judge `development` `v3.6.0`.
- **Apoorv / Pravardhan:** external MCP without-Rovo check, production release approval (after `forge login` if deploying from this laptop), and `FD-006` Marketplace Partner Portal submission (save review-ticket link).
- **Pratun:** production site upgrades and daily `FD-005` smoke checks after production promotion.
- **Aayush:** Devpost (`docs/DEVPOST.md` remaining `TODO`s: install link after prod promote, video link, Marketplace review ticket, full team names/Devpost handles, CI test count 240, prize split in writing, 4 swag names).

## 8. Environment notes
- **Public repo:** never write personal emails, tokens, or passwords in `HANDOFF.md` or anywhere else.
- Active Judge installations (`f3be7939-4a5e-4b32-a692-a221f60ea409`): `development` **`v3.6.0`** (`Up-to-date` on `one-atlas-lyot.atlassian.net`, `firedrill-au.atlassian.net`, `one-atlas-snol.atlassian.net`); `production` `v3.0.0` (`Up-to-date` on `chowdharyapoorv26txg.atlassian.net`). Judge MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- On Windows run Forge and deploy scripts in PowerShell or cmd (never Git Bash — it deletes credentials). Forge CLI 16.1.0 needs Node `^22.23.4 || ^24.22.1 || >=26.12.1`.
- Fresh clone requires `npm ci` and `npm ci --prefix static/main-ui`. Finish `npm run ui:build` before `forge lint`. Restore Judge (`npm run build:judge`) after any Marketplace build.
- Local UI smoke: `npm --prefix static/main-ui run dev`, then `node scripts/ui-smoke.mjs --shots <tmp>`. Listing capture: `node docs/listing/capture.mjs --only app`.

## 9. Usage at handoff
Pravardhan / Antigravity: usage figures unavailable.
