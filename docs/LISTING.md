# Marketplace listing copy (FD-055)

For the **free, Jira-only Marketplace edition** (App ID #2, BLUEPRINT section 26). Paste each block into the
matching field in the Create app form. Copy here and the support email are final; some images are not (see
"Open items" at the bottom).

**Field limits** (verified 11 Dec 2026 against
<https://developer.atlassian.com/platform/marketplace/building-your-presence-on-marketplace/>): app name ≤60,
tagline ≤130, summary ≤250, More details ≤1000, highlight title ≤50, highlight summary ≤220, screenshot
caption ≤220. Images: logo 144×144, banner 1120×548, highlight screenshot 1840×900 full plus 580×330 cropped.
**Three highlights are required**, each with one full screenshot, its cropped version and a caption. Re-check
the limits in the form at upload time; Atlassian's reference page has been out of date before.

Run `node scripts/check-listing.mjs` to re-verify every block below against these limits.

---

## App name (≤60)

```
FireDrill
```

## Tagline (≤130)

```
Practise real outages inside Jira before 2 AM, and get the verified fix the moment one happens again.
```

## Summary (≤250)

```
FireDrill turns your past incidents and runbooks into playable outage drills inside Jira, then brings the verified fix back the moment a similar outage happens again: in Jira, in Rovo chat, and in your coding agent.
```

## More details (≤1000)

```
Teams write postmortems that nobody reads until production is down. At 2 AM an on-call engineer guesses, and a five-minute glitch becomes a two-hour outage.

FireDrill is a flight simulator for on-call engineers, inside Jira.

Playable drills: a branching outage with an alert, three steps and real choices. Diagnostics cost time and reveal clues, traps spread the outage across a live blast map, the root fix stops the clock. Score and debrief at the end.

Drill coach: ask Rovo to turn an incident into a drill. It reads the incident and the postmortem and writes a draft; a deterministic validator checks it; a human publishes.

Incident memory: when a matching outage happens again, FireDrill comments on the new issue with the past incident, the trap and the verified fix, and serves the same memory to coding agents over MCP.

Readiness: who has drilled each service, next to who has resolved its incidents. Per service, never per person.

Data stays in Atlassian. No external servers.
```

---

## Highlights (3 required)

### Highlight 1

**Title (≤50)**

```
Play your last outage before the next one
```

**Summary (≤220)**

```
A branching drill built from a real incident: an alert, three steps, choices that cost time or spread the outage. The blast map shows services failing live. Score, deductions and the verified fix in the debrief.
```

**Screenshot:** [highlight-1-war-room.png](listing/highlight-1-war-room.png) · crop
[highlight-1-war-room-crop.png](listing/highlight-1-war-room-crop.png). War Room after the "Restart the primary
database" trap: step 2 of 3, clock at 15:00, one trap hit, `primary-db` down and its dependants failing.
**Caption (≤220)**

```
The War Room: step 2 of 3 with the clock running. The engineer has hit one trap, and the blast map on the right shows the outage spreading from primary-db to orders-api and billing-worker.
```

### Highlight 2

**Title (≤50)**

```
The verified fix, the moment it happens again
```

**Summary (≤220)**

```
FireDrill matches a new incident against your past ones and comments with the match, the trap that cost time last time and the fix that worked. The same memory answers your coding agent over MCP.
```

**Screenshot:** [highlight-2-issue-panel.png](listing/highlight-2-issue-panel.png) · crop
[highlight-2-issue-panel-crop.png](listing/highlight-2-issue-panel-crop.png). Live Jira issue `KAN-14` (a Task labelled
`incident`, "RedisTimeoutError on checkout-api") with the FireDrill panel open: INC-204 at 81%, the trap, the verified
fix, Turn into drill, and who knows `checkout-api`. Taken 13 Dec on Judge production v2 with demo data (identical on v3, checked after the upgrade), by
`node docs/listing/capture-live.mjs` (you sign in; it never does).
**Caption (≤220)**

```
On a new incident issue, the FireDrill panel shows the closest past incident with its match score, the trap to avoid and the fix that worked, plus a one-click way to turn the issue into a drill.
```

### Highlight 3

**Title (≤50)**

```
See who is ready for each service
```

**Summary (≤220)**

```
Readiness per service: who has passed its drills next to who has resolved its incidents, read from the Teamwork Graph. Built for finding the gap before on-call does. Services are compared, never people.
```

**Screenshot:** [highlight-3-readiness.png](listing/highlight-3-readiness.png) · crop
[highlight-3-readiness-crop.png](listing/highlight-3-readiness-crop.png). Readiness tab with `checkout-api`
expanded, showing drilled ticks against its responders.
**Caption (≤220)**

```
The Readiness tab: for each service, how many of its responders have passed its drills, when it was last drilled, and which published drills exist. Expand a row for the names. No individual ranking.
```

---

## Additional screenshots (optional, up to 5 per highlight, caption ≤220)

1. **Debrief panel** ([extra-1-debrief.png](listing/extra-1-debrief.png)) — "The debrief after a drill: score and band, every deduction with what it cost, the
   steps that were skipped, who to ask about this service, and the verified fix with a link to the runbook."
2. **Drill Library** ([extra-2-library.png](listing/extra-2-library.png)) — "The Drill Library: every published
   drill with its service and source incident, one click to play, and New drill from an incident to have Rovo
   draft the next one."
3. **Rovo coach** (*capture on the live site, in Rovo chat*) — "Ask the FireDrill Incident Coach to turn an incident into a drill. Rovo writes the draft,
   our validator decides whether it is playable, and a human publishes it."
4. **MCP in a coding agent** ([extra-4-mcp.png](listing/extra-4-mcp.png), verbatim output of two live calls to the Judge MCP server, laid out by `listing/mcp.html`) — "FireDrill's read-only MCP server answers from the same incident memory, so a
   coding agent can match an error to the past incident, the trap and the verified fix."
5. **First run** ([extra-5-first-run.png](listing/extra-5-first-run.png)) — "First run: a short welcome, then one
   button seeds three demo drills and their past incidents, so a new site has something to play straight away."

---

## Listing settings

| Field | Value |
|---|---|
| Hosting | Cloud (Forge) |
| Products | Jira only |
| Pricing | Free |
| Category | *(P1 to pick in the form; "Reports & analytics" and "IT & helpdesk" both fit)* |
| Partner name | Auenchanters |
| Privacy policy URL | <https://auenchanters.github.io/FireDrill/privacy.html> (live; GitHub Pages from `main` `/docs`) |
| Support email | chowdharyapoorv26txg@gmail.com |
| Documentation URL | <https://github.com/Auenchanters/FireDrill> |

## Data and security answers

Use these for the listing's data questions and the security self-assessment. They match
[docs/privacy.html](privacy.html) and the Settings tab's privacy text — keep all three in step.

- **Where does data live?** In Atlassian: Forge SQL, inside the Atlassian cloud for the
  customer's site. The app runs entirely on Forge.
- **Does the app send data outside Atlassian?** No. No external servers, no third-party endpoints, no
  analytics, no tracking, no egress of any kind. The Marketplace edition makes no requests to non-Atlassian
  hosts.
- **What personal data is stored?** Two things. On a drill attempt, the Atlassian account ID of the player.
  In
  drill text, the names of colleagues a draft suggests asking. The app collects no email addresses, avatars or
  other profile data, but text copied from an issue is stored as written. A drill records only whether it came from the demo set, Rovo
  or a person, not who.
- **Is data sold or used for marketing?** No, never.
- **Does the app use AI?** Rovo, Atlassian's own AI, writes drill drafts. The app makes no LLM calls of its
  own and sends nothing to any AI service outside Atlassian. A deterministic validator, not a model, decides
  whether a drill is publishable, and a human publishes it.
- **Personal data reporting:** about once a week the app reports the stored account IDs through Atlassian's privacy
  API (`report:personal-data`) and deletes the attempts of closed accounts.
- **Deletion:** uninstalling hands deletion to the Forge platform — Atlassian soft-deletes the app's storage,
  keeps a recoverable copy for a limited period, then destroys it
  (<https://developer.atlassian.com/platform/forge/storage-reference/hosted-storage-data-lifecycle/>).
  "Clear demo data" in Settings removes the seeded demo content at any time. There is no delete for a single
  drill, attempt or incident record yet.
- **MCP:** the MCP server exposes read-only tools, and a site admin must enable external MCP before any
  coding agent can reach it.

---

## Assets

All images live in [docs/listing/](listing/) and are rebuilt by `node docs/listing/capture.mjs` (with the local
preview running: `npm --prefix static/main-ui run dev`). The script plays DRILL-101 through in headless
Chrome/Edge and checks every PNG's real pixel size, so re-run it after any UI change rather than editing images.

| File | Size | Status |
|---|---|---|
| `logo-144.png` | 144×144 | Done — from `static/icons/firedrill.svg` |
| `banner-1120x548.png` | 1120×548 | Done — app name, partner, one line; graphic follows DRILL-101's real topology |
| `highlight-1-war-room.png` / `-crop.png` | 1840×900 / 580×330 | Done |
| `highlight-2-issue-panel.png` / `-crop.png` | 1840×900 / 580×330 | Done — live site, 13 Dec (`capture-live.mjs`) |
| `highlight-3-readiness.png` / `-crop.png` | 1840×900 / 580×330 | Done |
| `extra-1-debrief.png`, `extra-2-library.png`, `extra-5-first-run.png` | 1840×900 | Done |
| Extra 3 (Rovo coach) | 1840×900 | To do — needs a site with Rovo (Apoorv's free site has none; Pratun's `one-atlas-snol` has it) |
| `extra-4-mcp.png` | 1840×900 | Done — live `match-past-incident` and `get-verified-runbook` output, 13 Dec |

The captured screens come from the local preview, so they show FireDrill's own screens without Jira's header and
sidebar. Atlassian prefers screenshots that show the app inside its product. Re-take any of them on the live site
if time allows; the specs and captions above apply unchanged.

## Open items

- **Extra 3** — Rovo chat on a site with Rovo: open the issue panel, click Turn into drill, capture with `capture-live.mjs`.
