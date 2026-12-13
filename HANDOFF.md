# HANDOFF

## 1. Status
- 13 Dec 2026, ~13:05 IST · **Aayush → Pravardhan.** Aayush's part is finished; Pravardhan takes the baton and the rest of the team does sections 5 and 7. Aayush stays captain and is the **Devpost Representative**.
- Last code commit `05e9236`; CI green. Both editions **188/188**, typecheck, UI build and 13 listing checks pass. Nothing is half done. **Not deployed or checked live.**
- **`main` is ahead of every deployed build.** Development is `v2.5.0` (`ea45088`, Pratun), production `v2.1.0`. Missing from both: `e92b70c`, `d77daee`, `1767d6d`, `4d9ef0a`, `d10323e`, `6342187`, `7aa2bab`, `05e9236`. Don't re-share the production install link until production is updated.
- **The next deploy changes permissions** (three Graph scopes removed, `report:personal-data` added), so expect a new major version. Existing sites need an admin to approve the upgrade.
- Live so far: every tab, a demo drill and one Live Mode comment on two sites with `v2.5.0` (Pratun); MCP 8/8 (V9, Satwik). Still open live: V7 (Graph), Confluence, and everything in the list above. Privacy page is live on GitHub Pages.

## 2. Goal right now
- **Pravardhan: run Pickup (`/pickup`), then deploy `main` to development and run the live checks in section 5, steps 2 to 4.** That proves the minimum winning version (BLUEPRINT section 1) before the 16 Dec review and the 18 Dec 11:59 PM IST freeze.
- Write each result in `docs/STATUS.md` and here, pass or fail, so `docs/DEVPOST.md` claims only what was proven.

## 3. Done this session
- **Aayush, 13 Dec, `05e9236` FD-024 / FD-033: Confluence postmortems reach Rovo.** `get-incident-details` now returns the Jira text **and** the Confluence page. Before, the page was read only when Jira had no description, by a loose text search, and the Graph query for linked pages isn't in Atlassian's docs. Now `findPostmortemPage` takes a page linked in Jira (remote links, same site only), else one with the exact issue key in its title, always as the user. Judge edition only. 5 new tests with simulated Jira and Confluence.
- **Aayush, 13 Dec, `e001145` FD-008.** `docs/DEVPOST.md` has every Devpost field, the write-up and self-contained testing steps. Claims that still need a live check are marked `[V7]`, `[FD-024]` or `[PRIVACY]`, with a checklist at the top. `TODO`: install link, video, review ticket, full names. A test keeps its sample incident the same as the README.
- **Aayush, 13 Dec, `7aa2bab` FD-055: personal-data reporting.** `src/triggers/privacyReport.ts` runs daily per installation and reports once every 7 days through Forge's [privacy API](https://developer.atlassian.com/platform/forge/runtime-reference/privacy-api/). It deletes the attempts of closed accounts and erases assignee names saved by older versions. New scope `report:personal-data`, one `scheduledTrigger`, no new table. Privacy page, listing, `SECURITY.md` and BLUEPRINT section 15 match. 4 tests. **Known limits:** Atlassian doesn't document whether an ID alone must be reported, or how one person on several sites is counted; each site reports its own.
- **Aayush, 13 Dec, `6342187` FD-004:** removed `read:graph:project:jira` and `read:graph:team:atlassian`. With `read:graph:page:confluence` gone too (`05e9236`), Judge has 10 scopes, Marketplace 7.
- **Aayush, 13 Dec, `4d9ef0a` FD-033 / FD-036: double-save races fixed.** Simultaneous saves now each keep their own draft (`insertDrill` never overwrites; a taken ID moves to the next one). Copies of one Jira event post one comment (`claimLiveComment` before posting, `releaseLiveComment` if Jira refuses). The primary keys decide, so no migration is needed. The new tests fail on the old code: 3 saves kept 1 draft, 3 events posted 3 comments. **Live check needed:** it relies on Forge SQL reporting `ER_DUP_ENTRY`, as Atlassian's SQL tutorial shows. If the report looks different, nothing is overwritten or posted twice, but the second save fails with "try again". **Remaining limit:** if the function dies between claiming and posting, that issue gets no comment.
- **Aayush, 13 Dec, `808267e` FD-005.** `test/integration/judge-path.test.mjs` runs the real resolvers, actions, trigger and SQL on SQLite with a simulated Jira: own incident → draft → publish → play (100) → readiness → one Live Mode comment → issue panel and MCP match, then the demo path (55, 100, clear). It does not replace the live smoke test: MySQL, Rovo and permissions are simulated.
- **Aayush, 13 Dec, `d3348cd` FD-056.** `docs/VIDEO.md`: scene by scene script with narration for 4:40, a recording checklist, and two versions of the Teamwork Graph scene depending on V7.
- **Pratun, 13 Dec (Gate 0 + dev deploy):**
  - Added all 5 teammates as **Admin** to Developer Space **`Auenchanters FireDrill`** (`495789af-9191-4d59-add8-118f1a2c801f`, now 6/6 Admins).
  - Verified all 6 accounts are **Admin** contributors on Judge app `FireDrill` (`f3be7939-4a5e-4b32-a692-a221f60ea409`); upgraded Pravardhan (`Deployer` → `Admin`) and added Aayush, Apoorv, Satwik, Utkarsh as **Admin** on Marketplace app `FireDrill for Jira` (`8fba85a1-e582-472c-b812-dff16819b19c`, now 6/6 Admins).
  - Deployed development `v2.4.0`, then `v2.5.0` (`ea45088`). Checked `v2.5.0` on the fresh site `firedrill-au.atlassian.net` next to `one-atlas-snol.atlassian.net`. `d10323e` FD-040: every War Room choice shows `?` until picked; listing screenshots regenerated.
- **Aayush, 13 Dec, `eb00c56` FD-015 / FD-022: state shared between sites.** `db.ts` remembered "migrations done" and `jira.ts` cached issue types in one global variable each. Forge [reuses running instances](https://developer.atlassian.com/platform/forge/function-reference/nodejs-runtime/) and forbids tenant data in globals, so a second site on the same instance would have had no tables and the wrong issue types. Both are now keyed by installation (`src/services/installation.ts`). 3 tests in `test/services/tenant-isolation.test.ts` fail on the old code. Not seen live; found by review.
- **Aayush, 13 Dec, step 8 review.** Followed Atlassian's published `forge-app-review` and `forge-security-review` checklists by hand. Clean: UI/resolver names, handlers, SQL parameters, JQL/CQL escaping, no unsafe HTML, no egress, read-only MCP. Search text no longer goes to the logs. `SECURITY.md` now says suggested fixes are unverified issue text. **Not run:** the skill's scanners (FSRT, OpenGrep), which download programs.
- **Aayush, 13 Dec, `062f26f` FD-053 / FD-031: weak matches.** Matches under 30% no longer appear in the issue panel or the JSON block of `match-past-incident`; before, the text said "no match" while the JSON still carried a wrong trap and fix. The panel says "Possible match" below 60. New `usableMatches` in `src/shared/format.ts`.
- **Aayush, 13 Dec, `0b0c695` FD-004: responders without a component.** `getRespondersForService` in `src/services/incidents.ts` also counts the assignee of a resolved, component-less issue when a published drill made from it names the service. It runs one extra Jira search, only when such a drill exists.
- **Aayush, 13 Dec, `a903f74` FD-055: privacy page, listing answers and `SECURITY.md` checked line by line against the code.** They now cover drill text that names people, shared drafts, Live Mode running as the app, the lack of an admin role and of per-record delete. README test count updated.
- **Aayush, 13 Dec, `3f8f899` FD-054: local walkthrough.** Every tab and the issue panel with demo data; the tabs also at phone width in dark mode. No overflow. One low-contrast hint fixed in `styles.css`.
- **Aayush, 13 Dec, `01bdf5b` FD-032.** `src/shared/readiness.ts` ignores letter case in the service name, so `CHECKOUT-API` and `checkout-api` both return 2/5. `getReadiness` in `src/resolvers/index.ts` lists such spellings as one service. Tests in `test/shared/readiness.test.ts`, `test/actions/mcp.test.ts` and the new `test/resolvers/readiness.test.ts`.
- **Aayush, 13 Dec, `2cc5da6` FD-025.** `enrichVisibleIncident` in `src/services/incidents.ts` uses the published drill's `serviceName` when the Jira issue has no component (`UNKNOWN_SERVICE` in `jira.ts`). The walkthrough's search follow-up now scores 93 without a component (was 63, threshold 60). BLUEPRINT sections 11 and 12 updated.
- **Aayush, 13 Dec, `45945cb` FD-040.** If `choose` failed on the winning move, the War Room said "Review your debrief below" with no debrief, retry or replay, and the attempt was never saved. The new `static/main-ui/src/warroom/submitMove.ts` calls `finishAttempt` anyway (it replays the path on the server) and shows Retry debrief if that fails too. 5 tests in `test/warroom/submit-move.test.ts`; failures at each point also simulated in the local preview.
- **13 Dec · Utkarsh / Claude Code · repo presentation.** README rewritten as the product page for judges (hero, badges, verified results, screenshots, architecture, judge walkthrough unchanged with the same anchors). Team setup, relay and scripts moved to `CONTRIBUTING.md`; the MCP rehearsal and connection guide moved to `docs/MCP.md` (same anchors; inbound links updated). Added `SECURITY.md`, package metadata, and the GitHub description, topics and homepage. No code changes; 154/154 tests.
- **Apoorv, 11–13 Dec:** FD-058 `docs/IMPACT.md` (`2fe61f7`); FD-00A Official Rules into BLUEPRINT 2.1/2.3/30 (`c3190e4`); FD-044 War Room polish (`0400c30`); FD-055 listing copy, `docs/listing/` images and `capture.mjs` (`a7abefd`). Forge CLI 16.1.0 installed and logged in on the Windows box.
- **Apoorv, 13 Dec:** corrected the privacy disclosure, then stopped storing assignee names (`e92b70c`), approved the wording and added the support email (`83a7687`).
- **Satwik, 12–13 Dec (details in the commits):**
  - FD-005: `7e48c3e` makes both deploy scripts generate the right edition before testing. `2742e91` and `e2cf2d0` added the judge walkthrough sample and its tests.
  - FD-025 / FD-033: `970705b`, `c0b462b`, `e8d51d9` and `9600685` limit incident reads to issues the user can see, plus enabled demo data. `e018049` and `31b2f0c` keep draft advice out of matches, runbooks and comments until the drill is published. Rehearsed locally with simulated Atlassian responses (BLUEPRINT sections 12, 13, 25).
  - FD-035 / V9: Claude Code 2.1.346 made eight live MCP calls against the deployed Judge app on 12 Dec, all as expected: INC-204 at 86% on 5 of 5 matches, RB-checkout step 4, 2 of 5 demo responders drilled ([report](docs/evidence/fd-004-mcp.png)). It does not prove the newer visibility fixes or Graph.
  - FD-004: `c5724d9` looks up responders through the Graph and falls back to Jira per issue ([Graph notes](docs/GRAPH_NOTES.md)).

## 4. In progress
- **No code is half done.** Aayush has no open work. What is left below needs a live site or a person.
- **FD-025 / FD-033 (Satwik)** Local checks green. Deployment and verification on a developer site with synthetic issues still needed.
- **FD-005 (Satwik)** Deployment of the newest `main` and section 25 smoke tests still pending. Satwik's access was denied before he became Admin on 13 Dec; run `forge login` and try again.
- **FD-004 (Satwik)** MCP tool list captured. Awaiting development deployment and signed-in resolver proof. See [Graph notes](docs/GRAPH_NOTES.md) for the query, scopes and success criteria. Local tests use mocked platform responses.
- **FD-055 (Apoorv)** Done 13 Dec: extra 4 (`docs/listing/extra-4-mcp.png`, verbatim live MCP output via `mcp.html`) and highlight 2 (`highlight-2-issue-panel*.png`, live issue `KAN-14` on Apoorv's site, labelled `incident`; Live Mode posted its comment). **Left: extra 3, Rovo chat** — Apoorv's free site has no Rovo, so take it on `one-atlas-snol` (Pratun) with `node docs/listing/capture-live.mjs`. On a site without Rovo, Turn into drill shows "Rovo is not enabled on this Jira site" (expected).
- **FD-007** `doing (Pratun)`: FireDrill is now installed and verified on `chowdharyapoorv26txg.atlassian.net` (`KAN`); still need clean-site `incident`-label / Live Mode / no-demo walkthrough after deploying `FD-054`.

## 5. Next steps, in order
Dates and gates come from BLUEPRINT sections 24 and 26–28. **The blueprint's weekday names are one day off for 2026; the dates are right.** Items marked *(proposed)* are Apoorv's additions, not blueprint rules.

**Gate 0, today (Sun 13 Dec): DONE (verify from teammate boxes).**
1. All 6 teammates are now **Admin** in Developer Space `Auenchanters FireDrill` (`495789af-9191-4d59-add8-118f1a2c801f`) and **Admin** contributors on both `FireDrill` (`f3be7939-...`) and `FireDrill for Jira` (`8fba85a1-...`). **Apoorv: confirmed 13 Dec, `forge lint -e development` passes ("No issues found") on the Windows box.** Satwik: run it (PowerShell/cmd on Windows, never Git Bash) to confirm.

**Sun 13 – Mon 14 Dec: prove `main` on development** *(Pravardhan starts; Pratun, Satwik and Apoorv help)* **← START HERE**
2. Deploy `main` to development (`npm run deploy:judge`), then approve the upgrade on each test site (`forge install --upgrade`, or in the site's app settings). Run the BLUEPRINT section 25 smoke tests, plus: every War Room choice shows `?`; two drafts saved at the same moment both appear in the Library; Readiness still loads; about 5 minutes after the deploy `forge logs -e development` shows `firedrill-privacy-report: N reported, M closed` and no `failed`. Also `match-past-incident` with `RedisTimeoutError checkout-api`: its JSON must no longer list INC-231 (score 1), which `062f26f` filters out; on 13 Dec the installation Apoorv's Claude Code is connected to still returned it. Then promote to production.
3. Install on a fresh site while another site is in use, and open every tab (FD-015 fix). FD-025 / FD-033 visibility check with two users, one who can read the issue and one who cannot. FD-034 no-demo walkthrough on an empty installation, recording the real source issue, drill ID and Live Mode comment.
4. FD-004 / V7: positive Teamwork Graph responder count, procedure in `docs/GRAPH_NOTES.md`. FD-024: on a site with Confluence, link a postmortem page to a resolved incident that has a description, then ask Rovo to turn it into a drill; the drill should use a fact found only on the page. Also ask for a service whose runbook exists only in Confluence.

**Mon 14 – Tue 15 Dec: fix what the audit found, before the freeze** *(owners in section 6)*
5. Must: none of the audit items blocks the minimum winning version. Both Should items and the War Room dead end are fixed in code (`01bdf5b`, `2cc5da6`, `45945cb`); Pratun and Satwik review them, plus the 13 Dec responder and weak-match changes in section 3, and include them in the step 2 live checks. The concurrent-save and Live Mode double-post races are fixed in `4d9ef0a`; Satwik reviews.

**Wed 16 Dec: minimum winning version review** *(whole team, on the team site)*
6. Checklist, BLUEPRINT section 1: Load Demo Drills; DRILL-101 end to end (55 then 100); `match-past-incident` from Claude Code; Rovo builds one valid draft; Readiness shows `checkout-api`; **bring-your-own incident** from a judge-written issue with demo data cleared. Also ask "does it feel like a quiz?" (risk table). **If it fails, cut in this order: Confluence reading, then live mode, then the Readiness tab** (decide: P1). If V7 shows no positive Graph result, do not claim one in the video or Devpost; show demo responders labelled as demo *(proposed wording, decide with P1)*.

**Thu 17 Dec: listing and security review**
7. FD-055: capture extra 3 (Rovo chat, needs a Rovo site) into `docs/listing/`; re-run `node docs/listing/capture.mjs` after any UI change. FD-058 numbers are final (`docs/IMPACT.md`).
8. `forge-security-review` / `forge-app-review`: manual pass done 13 Dec (section 3). Left: the FSRT and OpenGrep scanners, and `forge lint` from a machine with access. Re-check the privacy page against the code one more time, since it was wrong once.

**Fri 18 Dec: Marketplace submission and feature freeze 11:59 PM IST** *(FD-006, Pravardhan with P6)*
9. `npm run deploy:marketplace` (App ID #2, production), complete the listing, submit, **save the review-ticket link** (the Marketplace bonus needs it). **Never share App ID #2 by install link.** After 11:59 PM: bug fixes only.

**Sat 19 – Sun 20 Dec: install link and early submission**
10. FD-007: Judge production deploy (App ID #1), install link from Developer Console → Distribution, tested on a **clean** site as site admin. A broken link outranks every feature. FD-009 early Devpost submission by Sun 20 Dec for the swag: the team fills in the form, **Aayush submits it** as Representative; the Rules allow edits until the deadline. FD-056 first video cut.

**Mon 21 – Tue 22 Dec: video and final form**
11. FD-056: record on the team site from `docs/VIDEO.md` (BLUEPRINT section 27) (real computed scores, 1080p, under 5:00, public on YouTube, bonus names on screen). Use a **real issue** for the Rovo scene, not demo JSON. FD-008 Devpost form: paste from `docs/DEVPOST.md`. **Internal deadline Tue 22 Dec 8:00 PM IST**; official 12:00 PM PT is 1:30 AM IST on 23 Dec.

**Rule from Sat 19 Dec** *(proposed)*: any deploy to Judge production is followed by the clean-site test again. **After the deadline:** keep both apps and the install link alive until at least 3 Feb 2027.

## 6. Decisions and facts learned
**FD-025 / FD-033** Incident reads preserve current Jira guidance. The highest numbered published drill for that source supplies a link and missing advice. This is creation order among published drills, since the schema has no publication timestamp. A draft can still be previewed in the Library.

**Audit findings for owners, still open.** These are code observations and local reproductions, not live Forge results.
- **P3/P4, before using real data.** FD-025 excludes SQL-only real issues, including on search failure. The Jira search is capped at 100 resolved issues. FD-033 looks up a specific issue as the user. Live Mode runs as the app; since `d77daee` (Satwik) it only quotes demo data and incidents from the same project, though issue-level security can still hide one of those. Published drills remain separate shared content.
- **P2/P4/P6, decided 13 Dec (Apoorv, `e92b70c`).** Assignee names are no longer stored. `7aa2bab` erases the copies saved by earlier versions.
- **P5, fixed 13 Dec (Pratun, FD-040).** Every War Room choice now shows `?` until picked, and listing screenshots were regenerated.
- **P4, fixed in `1767d6d` (Satwik).** `save-drill-scenario` refuses a source the user cannot open.
- **P1, built in `7aa2bab`.** Player account IDs are reported weekly, as Atlassian's [privacy guidelines](https://developer.atlassian.com/platform/forge/user-privacy-guidelines/) ask.
- **Decided 13 Dec (Aayush):** any user can publish, change settings and load or clear demo data. Left as it is for the hackathon; disclosed in `SECURITY.md`.
- **P1.** `npm audit`: 7 moderate (root) and 12 (UI, 5 high), all through `@forge/api` and `@forge/bridge`. `npm audit fix` changes nothing. **Decided 13 Dec (Aayush):** leave until after the hackathon.
- **P3, fixed in `2cc5da6`.** A component-less issue takes its service from its published drill. It stays `general` until one is published, and a real component named `general` is treated the same way. More of these incidents now pass the Live Mode threshold (60). Checkout still scores 86 on seed data.
- **P3, fixed in `0b0c695`.** The assignee of a component-less incident counts as a responder once its drill is published (section 3).

**FD-004 scope:** Forge MCP documented the direct `jiraWorkItem` field and assignee lookup. The Graph call uses the signed-in user and at most 15 unique numeric issue IDs per service. REST backs up each missing assignee. No scopes, dependencies, manifest or frozen contracts changed. Linked pages were outside this change.

**Previously verified team notes**
- **V1–V4:** `forge lint` requires `sql: engine: mysql`, function keys ≤ 23 chars (`find-responders-fn`, `service-readiness-fn`), and every `rovo:skill` `dependencies.tools` item mentioned in `SKILL.md`. `app.rovo` (`tag: fdrill`) passes cleanly.
- **Forge `ts-loader`:** root `tsconfig.json` must NOT set `"noEmit": true` (`npm run typecheck` passes `--noEmit` on the CLI instead). Also root `tsconfig.json` has no `@types/node`, so tests in `test/` should import JSON directly rather than `node:fs`.
- **V5/V6/V10/V11:** Rovo passes top-level inputs + ~3.5 KB `scenarioJson` cleanly (1st-try valid `DRILL-104`); `avi:jira:created:issue` fires on an `incident`-labelled Story without an `Incident` issue type; all 12 scopes install cleanly on a fresh site.
- **`@forge/bridge` lazy import:** `lib/api.ts` dynamically `import()`s `@forge/bridge` only inside a Forge iframe so local Vite preview works against `lib/localPreview.ts`.
- **Blast Map layout:** 3-node rows at `boxW = 124` overlapped by 9px under `svgWidth / (n + 1)`; `blastLayout.ts` now enforces `MIN_GAP = 16` and expands `svgWidth` dynamically for 4+ node rows.
- **V14 & Marketplace limits:** 1 grand prize per category/place; edits allowed until 22 Dec deadline; keep install link alive until **3 Feb 2027**; Forge uninstall soft-deletes storage; verify copy with `node scripts/check-listing.mjs`.

## 7. Waiting on a human
### Approvals
Aayush is captain since 13 Dec. All 13 items are closed, so the approvals zip is no longer needed. This table is the record; `docs/APPROVALS.md` just points here.

| # | Item | Who | Status | Decision or commit | By, date |
|---|---|---|---|---|---|
| 1 | Give Apoorv and Satwik deploy access | Pratun or Utkarsh | done | All 6 accounts set as Admin on Developer Space `Auenchanters FireDrill` + both apps | Pratun, 13 Dec |
| 2 | Deploy the latest code and check a fresh site | Pratun or Pravardhan | done | Yes — Judge `development` `v2.5.0` deployed (`ea45088`/`eb00c56`); fresh site `firedrill-au.atlassian.net` verified alongside `one-atlas-snol.atlassian.net` (all tabs, demo drill to debrief, `KAN-2` Bug got 1 FireDrill comment; note `d77daee`/`1767d6d`/`e92b70c`/`4d9ef0a` landed after `v2.5.0` and still need a redeploy) | Pratun, 13 Dec |
| 3 | War Room: hide the costs that give the trap away | Pratun | done | Yes — `FD-040: hide choice costs until chosen` (listing screenshots regenerated) | Pratun, 13 Dec |
| 4 | Live Mode: only quote incidents from the same project | Satwik | done | Yes, limit Live Mode comments to demo and same-project incidents | Satwik, 13 Dec |
| 5 | Refuse drills for issues the user can't open | Satwik | done | Yes, require Jira access to the source unless it is an enabled demo incident | Satwik, 13 Dec |
| 6 | Accept or fix the two rare double-save races | Satwik | done | Satwik accepted both risks; Aayush (captain) then chose to fix them: `4d9ef0a` | Satwik, Aayush, 13 Dec |
| 7 | Stop storing assignee names | Apoorv | done | Yes, `FD-055: stop storing assignee names` | Apoorv, 13 Dec |
| 8 | Check the new privacy wording | Apoorv | done | Yes, wording approved after item 7 (checked against the code) | Apoorv, 13 Dec |
| 9 | Provide the support email | Apoorv | done | Yes, Apoorv's address in `docs/privacy.html` and `docs/LISTING.md` | Apoorv, 13 Dec |
| 10 | How to handle personal-data reporting | Aayush (captain) | done | Build it now: `7aa2bab` | Aayush, 13 Dec |
| 11 | Leave settings and publishing open to all users | Aayush (captain) | done | Yes, leave it for the hackathon | Aayush, 13 Dec |
| 12 | Leave the npm warnings until after the hackathon | Aayush (captain) | done | Yes, leave them | Aayush, 13 Dec |
| 13 | Remove two unused permissions | Aayush (captain) | done | Yes: `6342187` | Aayush, 13 Dec |

### Other
- **Satwik:** confirm `forge lint -e development` passes from your machine (Apoorv's passed 13 Dec). **Pratun or whoever has Rovo:** take extra 3, the Rovo chat screenshot (step 7).
- **Apoorv (site admin of `chowdharyapoorv26txg.atlassian.net`):** FireDrill is installed in `My Software Team` (`KAN`), demo drills are loaded, and Confluence is currently not enabled on that site; turn on Rovo if testing the Rovo coach there.
- **Decided 13 Dec: Aayush is the Devpost Representative.** Under the Official Rules the Representative enters the submission, receives any prize and shares it with the team (BLUEPRINT section 2.1). So Aayush is needed for the early submission (by 20 Dec), any final edits (22 Dec, 8:00 PM IST) and any winner forms.
- **Whole team (before submitting):** agree the prize split in writing, pick **4 of 6** participation-swag names, and send full names and Devpost accounts for `docs/DEVPOST.md`.
- **Pravardhan:** decide whether to wire `scripts/check-listing.mjs` into `package.json`; keep deployment + install link alive until at least **3 Feb 2027**.
- **P4:** **FD-038** watch session recordings (V15).

## 8. Environment notes
- **This repo is public.** Don't write personal email addresses, tokens or passwords in `HANDOFF.md` or anywhere else; use names.
- Live deployed sites: `https://one-atlas-snol.atlassian.net/jira` (Pratun dev site: Judge `f3be7939-4a5e-4b32-a692-a221f60ea409`, dev `v2.5.0` + prod `v2.1.0`, Jira + Confluence + Rovo) and `https://chowdharyapoorv26txg.atlassian.net/jira/software/projects/KAN` (Apoorv site: Judge production `v2.1.0` verified live, demo drills loaded). MCP URL: `https://mcp.atlassian.com/forge/f3be7939-4a5e-4b32-a692-a221f60ea409`.
- **`static/main-ui` has its own `node_modules`.** Run `npm ci` at both root and `static/main-ui` on a fresh clone (UI pins TypeScript ^5.8.2 while root uses TS 7).
- **Local UI preview works without Forge:** `npm --prefix static/main-ui run dev` → `http://localhost:5173`.
- **Windows PowerShell note:** if execution policy blocks `npm.ps1`, invoke `npm.cmd`.
- **Never run `forge` from Git Bash on Windows, not even through `powershell -Command` launched from it — it deletes your login.** Forge keeps credentials in `%LOCALAPPDATA%\Atlassian\Forge\credentials.json` and, whenever it reads them (even for `forge lint --help`), runs `whoami.exe /user` then `icacls` to re-lock the file. Anything started from Git Bash inherits a `PATH` where `whoami.exe` is Git's own, which rejects `/user`; Forge treats that as a security failure and **removes `credentials.json`**. Run `forge` only in a PowerShell or cmd window opened normally. This cost two logins on 11–12 Dec.
- Forge CLI `16.1.0` requires Node `^22.23.4 || ^24.22.1 || >=26.12.1` (Pravardhan's box has Node `v24.24.0`, `gh 2.106.1`, Forge CLI `16.1.0` authenticated; Apoorv's box has Node `v26.15.0`, Forge CLI `16.1.0`; Pratun's Mac has Forge CLI `16.1.0`).
- `node scripts/check-listing.mjs` must stay green whenever `docs/LISTING.md` changes.
- **Rebuilding listing images:** start the preview (`npm --prefix static/main-ui run dev`), then `node docs/listing/capture.mjs` (`--only logo,banner,app` to pick). It finds Chrome or Edge on its own (`CHROME_PATH` to override) and shuts the browser down with `Browser.close`; killing headless Chrome instead leaves its temp profile locked under `%TEMP%\fd-capture-*`.
- **Live-site listing shots:** `node docs/listing/capture-live.mjs open <site url>` opens a visible Chrome with its own profile (`~/.firedrill-capture-profile`, holds Atlassian cookies, delete when done); a person signs in, then `shot <file> [--scroll-to <sel>] [--crop <sel>]` writes exact 1840×900 / 580×330 PNGs. `CAPTURE_FRAME=f3be7939 ... eval <js>` runs inside FireDrill's iframe. It restores a minimized window first, since Chrome paints nothing while minimized.

## 9. Usage at handoff
Aayush / Claude Code: 5-hour 69%, weekly 80%. Satwik / Codex: unavailable. Apoorv / Claude Code: 5-hour 7%, weekly 44%, context 47%.
