# HANDOFF

## 1. Status
- 11 Dec 2026, ~16:25 IST. Handed off by: Apoorv (Claude Code, desktop app).
- Last commit: this one. Work commits this session: `2fe61f7` (FD-058, FD-055), `c3190e4` (FD-00A).
- Tests & builds: **green** — `npm test` (**70/70** across 11 files), `npm run typecheck` clean.
  `npm run ui:build`, `build:judge`, `build:marketplace` last verified green by Pratun at `afe00fa`; untouched since.
  `forge lint` still not run (blocked on `forge login`).

## 2. Goal right now
Still the **16 Dec "minimum winning version on team site"** milestone (BLUEPRINT section 1). All application
code is built and unit-tested; the whole critical path now waits on Forge authentication and a dev site.
This session did the two listing/pitch tickets that need no Atlassian access, so nothing else is idle-blocked.

## 3. Done this session
- `2fe61f7` **FD-058** (done): `docs/IMPACT.md` — three cited sources with exact quotes, links, dates and a
  "how we do not use it" note each:
  - Uptime Institute, *Annual outage analysis 2026* (Keynote Report 201, 11 May 2026): **57%** of respondents
    say their most recent major outage cost **> $100,000**; **1 in 5 > $1 million** for the second year;
    "failures to follow established procedures remain the leading driver of human error-related outages".
  - Google SRE book ch. 28 (Widdowson), *Accelerating SREs to On-Call and Beyond*: **Disaster Role Playing /
    "Wheel of Misfortune"**. The chapter gives **no ramp-up duration** — do not quote one.
  - DORA *Quality documentation* capability (2022 data): lift to organizational performance with
    below- vs above-average docs — **SRE 79% → 343%**, CI 34% → 750%, CD 63% → 656%.
  - The one-line video hook (BLUEPRINT section 27, 0:00–0:30) is written at the bottom of that file.
- `2fe61f7` **FD-055** (copy half done): `docs/LISTING.md` — app name, tagline, summary, More details, the
  three required highlights and five extra screenshot captions, all inside the verified field limits;
  listing settings table; data & security answers matching the privacy page and the Settings tab.
  `docs/privacy.html` — publishable privacy policy, self-contained, light/dark, no external assets.
  `scripts/check-listing.mjs` — re-checks every copy block in `LISTING.md` against its limit
  (`node scripts/check-listing.mjs`; currently 13 blocks, 0 over).
- `c3190e4` **FD-00A** (done, **V14**): read the Official Rules in full and recorded the findings in
  BLUEPRINT **2.1** (eleven new rows), **2.3** (Stage One gate + tie-break) and the **V14** row in section 30.
  What changes our plan: grand prizes are **1 per Category for each of 1st, 2nd and 3rd**; there is **no team
  size limit** but a Team must name one **Representative** who is paid and allocates the prize; **no
  student-specific rule**; **edits are allowed until the deadline and not after**, which makes FD-009's early
  20 Dec submission safe (that warning is now resolved in the backlog too); **Stage One** is a pass/fail
  theme/API check before scoring, and **ties break on Technological Implementation first**; judging runs to
  **3 Feb 2027**.

## 4. In progress
- **FD-055** is `doing (Apoorv)`. Copy and the privacy page are finished. What is left is all images and one
  address: 144×144 PNG logo (only `static/icons/firedrill.svg` exists), 1120×548 banner, 3 highlight
  screenshots at 1840×900 plus 580×330 crops, up to 5 extra screenshots, the support email, and publishing
  the privacy page. Every screenshot needs the app deployed and installed, so FD-055 cannot finish before
  the Forge steps below.
- **FD-015, FD-017, FD-022..025, FD-031..033, FD-036** unchanged from Pratun's handoff: implemented and
  unit-tested, `doing (Pratun)`, pending `forge lint`, `forge deploy` and click-through on Jira.

## 5. Next steps, in order
1. **Authenticate Forge CLI:** create an Atlassian API token at `id.atlassian.com` → Security → API tokens
   (scopes → Forge), then `forge login -u <email>`.
2. **Register App IDs:** `forge register` twice (Judge + Marketplace) and commit both IDs into
   `editions.json`, replacing `REPLACE-JUDGE-ID` / `REPLACE-MARKETPLACE-ID`. One pair for the whole team.
3. **Verify manifest & deploy (`FD-003`, V1–V4):** `npm run build:judge && forge lint`. If `sql:`,
   `rovo:skill` or `app.rovo` report syntax issues, fix `manifest.template.yml` (check `forge module add` for
   the exact `sql:` block), record V1–V4 in BLUEPRINT section 30, then `npm run deploy:judge`.
4. **Install on an admin-owned dev site (V11, V13):** a free site from `go.atlassian.com/cloud-dev` with Jira,
   Confluence and Rovo enabled is faster than promoting `pratungamer@gmail.com` on
   `chowdharyapoorv26txg.atlassian.net`.
5. **Live verification & Day-1 proofs (`FD-004`, V5–V10, `FD-034`, `FD-035`, `FD-051..054`, `FD-057`):**
   onboarding → Load Demo Drills → play `DRILL-101` (55 gap, 100 ready) → Library → Readiness → Settings →
   Issue Panel; Graph query as user (**V7** → `docs/GRAPH_NOTES.md`); Rovo agent (**V5/V6**); MCP in Claude
   Code (**V9**); live-mode trigger on a new `incident`-labelled issue (**V10**).
6. **Finish FD-055 straight after step 5**, while demo data is loaded and the drill is on screen: capture the
   five screenshots to the specs in `docs/LISTING.md`, export the 144×144 PNG, make the banner.
7. **Publish the privacy page (P1):** GitHub Pages, Settings → Pages → Source `main`, folder `/docs`, which
   serves `https://auenchanters.github.io/FireDrill/privacy.html`. Then fill the support email in both
   `docs/privacy.html` (marked `[TODO before submission: support email]`) and `docs/LISTING.md`.

## 6. Decisions and facts learned
- **Marketplace field limits** (verified 11 Dec 2026 against
  `developer.atlassian.com/platform/marketplace/building-your-presence-on-marketplace/`): name ≤60, tagline
  ≤130, summary ≤250, More details ≤1000, highlight title ≤50, highlight summary ≤220, caption ≤220; logo
  144×144, banner 1120×548, highlight shot 1840×900 + 580×330 crop; **3 highlights required**, each with a
  screenshot and a caption. Atlassian's reference page has been out of date before — re-check in the form.
- **Forge data lifecycle** (`developer.atlassian.com/platform/forge/storage-reference/hosted-storage-data-lifecycle/`):
  uninstalling **soft-deletes** app storage, including Forge SQL; Atlassian keeps a recoverable copy for a
  limited period, then destroys it. The privacy page says this rather than "deleted on uninstall".
- **Privacy claims are checked against the code**, not aspirational: the app has `clearDemo()` but no
  per-drill delete (`src/services/db.ts` only has `deleteDemoRows`), so the page promises no such button.
  Personal data stored = Atlassian account IDs only (`drills.created_by`, `attempts.account_id`,
  `incidents.resolved_by`). Keep `docs/privacy.html`, the data answers in `docs/LISTING.md` and the Settings
  tab's privacy paragraph in step with each other and with the code.
- Pratun's verified Forge facts still stand: **V2** `@forge/sql` — `sql.prepare<T>(q).bindParams(...).execute()`
  returns `{ rows }`, `migrationRunner.enqueue(name, ddl).run()` is idempotent via `__migrations`;
  **V8** `@forge/bridge` v5 — `rovo.open({ type: 'forge', agentKey, agentName, prompt })` and
  `rovo.isEnabled()`; Jira JQL via `POST /rest/api/3/search/jql`.
- **Why CI failed on `eb01143`:** fresh checkouts lacked gitignored `src/services/edition.generated.ts`.
  Fixed by `scripts/ensure-edition.mjs`, run from `npm run typecheck` and `npm test`.
- **Site check (`chowdharyapoorv26txg.atlassian.net`):** `pratungamer@gmail.com` has regular Jira user access
  only, no Confluence/Rovo, spaces `SAM1`/`KAN` only (no `SHOP`).

## 7. Waiting on a human
- **P1 / Pratun:** `forge login`, the two App IDs in `editions.json`, a dev site with admin + Rovo +
  Confluence + `SHOP`/`OPS` demo content.
- **Whole team, before submitting (from V14):** name the **Devpost Representative** — the rules pay the prize
  to that one person, who then allocates it — and agree the split in writing. Also pick the **4 of 6** names
  for the participation swag (max 4 per submission).
- **P1 after 22 Dec:** keep the deployment and the install link alive until at least **3 Feb 2027**; judging
  has not even started by the deadline.
- **P1:** support email for the listing and the privacy page; enable GitHub Pages for the privacy URL;
  pick the Marketplace category in the form; decide whether to wire `check-listing` into `package.json`
  (new script `scripts/check-listing.mjs` is not referenced from `package.json` — P1 owns that file).
- **P1:** **FD-00A** Official Rules check (V14).
- **P4:** **FD-038** watch session recordings (BLUEPRINT section 2.7, V15).

## 8. Environment notes
- A second machine is now in the relay: Apoorv's Windows 11 box, repo at `C:\Users\Lenovo\FireDrill`,
  Node `v26.13.1`, git identity set per-repo. Forge CLI is **not** installed there yet.
- Clone with a **short path**: cloning under a deep Windows path fails with "Filename too long".
- Forge CLI `16.1.0` is installed on Pratun's machine (`usage-analytics = false`). Forge officially supports
  Node 22.x/24.x — switch if `forge deploy`/`forge tunnel` misbehaves on newer Node.
- GitHub CLI `Pratun` token has `gist, read:org, repo` — no `workflow` scope, so do not touch
  `.github/workflows/*` without re-authing with `-s workflow`.
- `node scripts/check-listing.mjs` must stay green whenever `docs/LISTING.md` copy changes.

## 9. Usage at handoff
5-hour: ~15% · weekly (all models): ~4% · context ~20%. Nowhere near the 95% handoff trigger; this is a
ticket-finished refresh, not an out-of-usage handoff.
