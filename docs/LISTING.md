# Marketplace listing copy (FD-055)

For the **free, Jira-only Marketplace edition** (App ID #2, BLUEPRINT section 26). Paste each block into the
matching field in the Create app form. Copy here is final; the images and the support email are not (see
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

**Screenshot:** War Room mid-drill, step 2 of 3, clock running, one trap hit, blast map showing
`checkout-api` down and a dependency degraded.
**Caption (≤220)**

```
The War Room: step 2 of 3 with the clock running. The engineer has hit one trap, and the blast map on the right shows the outage spreading from checkout-api to the services that depend on it.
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

**Screenshot:** Jira issue view with the FireDrill issue panel open: match card with percentage, trap, fix and
a link to the drill.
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

**Screenshot:** Readiness tab, one row expanded, showing drilled ticks against responders.
**Caption (≤220)**

```
The Readiness tab: for each service, how many of its responders have passed its drills, when it was last drilled, and which published drills exist. Expand a row for the names. No individual ranking.
```

---

## Additional screenshots (optional, up to 5 per highlight, caption ≤220)

1. **Debrief panel** — "The debrief after a drill: score and band, every deduction with what it cost, the
   steps that were skipped, who to ask about this service, and the verified fix with a link to the runbook."
2. **Drill Library** — "The Drill Library: published drills and Rovo's drafts side by side. Each draft shows
   the validator's ticks, so you can see it is legal before you publish it."
3. **Rovo coach** — "Ask the FireDrill Incident Coach to turn an incident into a drill. Rovo writes the draft,
   our validator decides whether it is playable, and a human publishes it."
4. **MCP in a coding agent** — "FireDrill's read-only MCP server answers from the same incident memory, so a
   coding agent can match an error to the past incident, the trap and the verified fix."
5. **First run** — "First run: one button seeds three demo drills and a set of past incidents, so a new site
   has something to play immediately. One link clears it all again."

---

## Listing settings

| Field | Value |
|---|---|
| Hosting | Cloud (Forge) |
| Products | Jira only |
| Pricing | Free |
| Category | *(P1 to pick in the form; "Reports & analytics" and "IT & helpdesk" both fit)* |
| Partner name | Auenchanters |
| Privacy policy URL | `docs/privacy.html`, published — see "Open items" |
| Support email | **TODO (P1)** |
| Documentation URL | <https://github.com/Auenchanters/FireDrill> |

## Data and security answers

Use these for the listing's data questions and the security self-assessment. They match
[docs/privacy.html](privacy.html) and the Settings tab's privacy text — keep all three in step.

- **Where does data live?** In Atlassian: Forge SQL and Forge app storage, inside the Atlassian cloud for the
  customer's site. The app runs entirely on Forge.
- **Does the app send data outside Atlassian?** No. No external servers, no third-party endpoints, no
  analytics, no tracking, no egress of any kind. The Marketplace edition makes no requests to non-Atlassian
  hosts.
- **What personal data is stored?** Atlassian account IDs only — on a drill attempt (who played it), on a
  saved drill (who created it) and on an incident record (who resolved it). No names, no email addresses, no
  profile data. Names shown in the UI are read live from Jira and the Teamwork Graph, not stored.
- **Is data sold or used for marketing?** No, never.
- **Does the app use AI?** Rovo, Atlassian's own AI, writes drill drafts. The app makes no LLM calls of its
  own and sends nothing to any AI service outside Atlassian. A deterministic validator, not a model, decides
  whether a drill is publishable, and a human publishes it.
- **Deletion:** uninstalling hands deletion to the Forge platform — Atlassian soft-deletes the app's storage,
  keeps a recoverable copy for a limited period, then destroys it
  (<https://developer.atlassian.com/platform/forge/storage-reference/hosted-storage-data-lifecycle/>).
  "Clear demo data" in Settings removes the seeded demo content at any time.
- **MCP:** the MCP server exposes read-only tools, and a site admin must enable external MCP before any
  coding agent can reach it.

---

## Open items

- **Support email (P1).** Needed before submission; goes in the table above and in `docs/privacy.html`.
- **Publish the privacy page (P1).** [docs/privacy.html](privacy.html) is written. Enable GitHub Pages on
  this repo (Settings → Pages → Source: `main`, folder `/docs`), which serves it at
  `https://auenchanters.github.io/FireDrill/privacy.html`, then put that URL in the listing. Any public URL
  with the same text works just as well.
- **Logo PNG.** `static/icons/firedrill.svg` exists; the listing needs a **144×144 PNG**. Export it once the
  icon is final.
- **Banner 1120×548.** Not made yet. Needs the app name, the partner name and one line of what it does.
- **Screenshots.** All five specs above are written, but none can be captured until the app is deployed and
  installed on a site with demo data (blocked on `forge login` → `forge register` → `forge deploy`). Capture
  at 1840×900 inside the Jira UI, light mode, no personal data on screen, then crop the three highlight shots
  to 580×330.
