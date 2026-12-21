# Marketplace listing copy (FD-055)

For the **free, Jira-only Marketplace edition** (App ID #2, BLUEPRINT section 26). Paste each block into the
matching field in the Create app form. Check the open items below before submitting.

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
Practise incident response in Jira and find how your team resolved similar outages.
```

## Summary (≤250)

```
Turn resolved Jira incidents into training drills. Review earlier incidents when symptoms recur, compare recovery time with your target and see which services need more practice.
```

## More details (≤1000)

```
FireDrill helps on-call engineers practise incident response in Jira.

Jira administrators can turn a resolved incident into a drill using its symptoms, the action that made it worse and the resolution. Review the decisions and outcomes before publishing.

Responders can investigate a simulated outage and see how their actions affect dependent services. The results explain the score and compare recovery time with the team’s target.

The Jira issue panel helps responders compare an incident with earlier ones they can access. An optional automatic comment directs them to the panel. Five read-only tools support incident lookup and pre-flight change risk from connected coding agents.

Service readiness counts assignees scoring 85 or higher in the last 90 days. Sample results are labelled. FireDrill does not rank individuals.
```

---

## Highlights (3 required)

### Highlight 1

**Title (≤50)**

```
Practise incident response in Jira
```

**Summary (≤220)**

```
Choose how to investigate an outage. See service dependencies, the effects of each decision and how long recovery took.
```

**Screenshot:** [highlight-1-war-room.png](listing/highlight-1-war-room.png) · crop
[highlight-1-war-room-crop.png](listing/highlight-1-war-room-crop.png). Simulation after the primary database restart, with two dependent services affected.
**Caption (≤220)**

```
The simulated database restart disrupted orders-api and billing-worker. The action history shows what changed and how much time elapsed.
```

### Highlight 2

**Title (≤50)**

```
Review a similar incident
```

**Summary (≤220)**

```
An optional comment points to the FireDrill panel. Open it to check a past incident, the action to avoid and the fix that worked. Your coding agent can ask over MCP.
```

**Screenshot:** [highlight-2-issue-panel.png](listing/highlight-2-issue-panel.png) · crop
[highlight-2-issue-panel-crop.png](listing/highlight-2-issue-panel-crop.png). Live Jira issue `KAN-4` (a Bug labelled
`incident`, "search-api: Search results empty after index rebuild (EmptyIndexError)") on Judge `production` `v3.2.0` (FD-062, 18 Dec IST) with the FireDrill panel open: real match `KAN-3` at `100/100` with `Open in Jira`, shared terms, `What made it worse`, `Previous resolution`, `Start related drill` (`DRILL-104`), and `Responders for search-api` (samples excluded from real Jira issues).
**Caption (≤220)**

```
Check shared symptoms and the earlier resolution. Verify that the steps apply to this incident before acting.
```

### Highlight 3

**Title (≤50)**

```
Measure drill coverage by service
```

**Summary (≤220)**

```
Check how many people assigned to past incidents scored at least 85 in the last 90 days. Open the drill library to find relevant practice for a service.
```

**Screenshot:** [highlight-3-readiness.png](listing/highlight-3-readiness.png) · crop
[highlight-3-readiness-crop.png](listing/highlight-3-readiness-crop.png). Readiness tab with `checkout-api`
expanded, showing which sample responders met the score target.
**Caption (≤220)**

```
See each service’s coverage, date of the latest attempt and published drills. Expand a row for the list of incident contacts.
```

---

## Additional screenshots (optional, up to 5 per highlight, caption ≤220)

1. **Debrief panel** ([extra-1-debrief.png](listing/extra-1-debrief.png)) — "The debrief after a drill: score and band, every deduction with what it cost, the
   steps that were skipped, who to ask about this service, and the verified fix with any recorded runbook reference."
2. **Drill Library** ([extra-2-library.png](listing/extra-2-library.png)) — "The Drill Library: every published
   drill with its service and source incident, one click to play, and New drill from an incident to draft the
   next one from your own Jira history."
3. **MCP in a coding agent** ([extra-4-mcp.png](listing/extra-4-mcp.png), labelled demo example of the 5-tool read-only surface including `check-change-risk` and untrusted-data framing, laid out by `listing/mcp.html`) — "FireDrill's read-only MCP server answers from the same incident memory, so a
   coding agent can match an error or check change risk before shipping."
4. **First run** ([extra-5-first-run.png](listing/extra-5-first-run.png)) — "First run: a short welcome, then one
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
  other profile data, but text copied from an issue is stored as written. A drill records only whether it came from the demo set, the
  draft builder or a person, not who.
- **Is data sold or used for marketing?** No, never.
- **Does the app use AI?** No. Drill drafts are built by fixed rules from the incident's own text. The app
  makes no LLM calls and sends nothing to any AI service. A validator decides whether a drill is publishable,
  and a human publishes it.
- **Personal data reporting:** about once a week the app reports the stored account IDs through Atlassian's privacy
  API (`report:personal-data`) and deletes the attempts of closed accounts.
- **Retention & deletion:** drill attempts keep the newest 50 per account and drill (plus the best 90-day
  score), with non-sample attempts older than 365 days pruned daily; local non-PII diagnostics prune after
  90 days or 5,000 rows. Uninstalling hands full deletion to the Forge platform — Atlassian soft-deletes the
  app's storage, keeps a recoverable copy for a limited period, then destroys it
  (<https://developer.atlassian.com/platform/forge/storage-reference/hosted-storage-data-lifecycle/>).
  "Remove sample data" in Settings removes the seeded demo content at any time. There is no delete for a single
  drill or incident record yet.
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
| `highlight-2-issue-panel.png` / `-crop.png` | 1840×900 / 580×330 | Done — live Jira `KAN-4` → `KAN-3` capture on Judge production `v3.2.0` (18 Dec IST). |
| `highlight-3-readiness.png` / `-crop.png` | 1840×900 / 580×330 | Done |
| `extra-1-debrief.png`, `extra-2-library.png`, `extra-5-first-run.png` | 1840×900 | Done |
| ~~Extra 3 (Rovo coach)~~ | – | Dropped 13 Dec; on 14 Dec the team removed Rovo from the app (FD-059). File names keep their numbers. |
| `extra-4-mcp.png` | 1840×900 | Done — refreshed 5-tool read-only demo example (`match-past-incident` + `check-change-risk` + untrusted-data framing). |

The captured screens come from the local preview, so they show FireDrill's own screens without Jira's header and
sidebar. Atlassian prefers screenshots that show the app inside its product. Re-take any of them on the live site
if time allows; the specs and captions above apply unchanged.

## Submission status

- **Submitted 20 Dec 2026** via Atlassian Partner Portal (`com.auenchanters.firedrill`, Marketplace ID `3864066550`, review ticket [`ECOHELP-200503`](https://ecosystem.atlassian.net/browse/ECOHELP-200503), status: `pending approval`, install links disabled).
- Monitor `ECOHELP-200503` for any Atlassian Marketplace reviewer questions and push the latest `main` build via `npm run deploy:marketplace` before final lock.
