# Demo video: production script & published link (FD-056)

> **Published (20 Dec 2026):** Live and public on YouTube (**3:24**, under the 5:00 Codegeist limit): **https://www.youtube.com/watch?v=T8srFiB_VK0** · Linked in [`README.md`](../README.md) and [`docs/DEVPOST.md`](DEVPOST.md).

Original shooting script (BLUEPRINT section 27: hard limit 5:00, 1080p+, public on YouTube, with captions).
Numbers come only from `docs/IMPACT.md` or from the app on screen.

## Before recording
- [ ] Record the build that judges will install, on the team site, at 125% zoom, with notifications off.
- [ ] Use a clean developer project. Before scene 6, enable **Post automatic Jira comments** at 60/100 in Settings and save.
- [ ] Have one **real Jira incident** resolved and labelled `incident` for scene 4. Use the search example in the
      [README](../README.md#turn-your-own-incident-into-a-drill).
- [ ] Connect Claude Code to FireDrill first ([guide](MCP.md)). Don't show the login, tokens or personal email addresses.
- [ ] Teamwork Graph (V7): if a live lookup has returned a real person, use version A in scene 7. If not, use version B and
      don't show the Teamwork Graph bonus title.
- [ ] The demo people are invented. Keep "(demo)" visible next to their names.

## Script

### 1. The problem (0:00–0:30)
**Screen:** dark screen, a pager alert, then a long postmortem page scrolling past. Credit while the number is on screen:
"Uptime Institute, Annual Outage Analysis 2026".
**Title:** FireDrill: incident drills inside Jira

> It's 2 AM and checkout is down. The fix is in a postmortem nobody remembers. In Uptime Institute's latest survey, 57% of
> operators said their last major outage cost more than a hundred thousand dollars. Not following procedure was the top cause
> of human-error outages. FireDrill is for on-call engineers, and the leads who train them. It brings the right knowledge at
> the right moment.

### 2. Play an outage (0:30–1:20)
**Screen:** Simulation, **Load samples and start**, open *Checkout latency +400%*. Choose **Restart the primary database**. Hold on the
dependency map while orders-api and billing-worker turn red. Inspect the Redis pool, set the retry flag, show 55. Cut to the
replay and show 100.
**Title:** Practise the outage

> This is an incident simulation. Checkout is slow and the clock is running. Restarting the database feels right. It isn't. Two more
> services go down, and we lose fifteen minutes. The clues point to Redis, where every client retries at the same moment. We
> add retry jitter, and the outage is over. We scored 55. On the second attempt, we check the dashboard and consult previous responders. That earns 100.

### 3. Learn from it (1:20–1:50)
**Screen:** the debrief, then the Readiness tab with checkout-api at 2 of 5.
**Title:** See which services are ready

> The results show what caused the disruption and how long recovery took. Two of the five people assigned to past checkout incidents scored at least 85 in the last 90 days. Each service gets its own coverage figure.

### 4. Build a drill from your own incident (1:50–2:30)
**Screen:** Drill library, **Create drill from incident**, select the resolved issue, **Create draft**. The draft appears at once.
Show the draft with its checks, **Preview**, **Review for publication**, **Publish drill**, then **Start drill**.
**Title:** Your incidents become drills

> It works on any team's incidents. Here’s a test incident from our Jira project. FireDrill reads what went wrong and what fixed it, and
> builds a drill from it in a second, with no AI. Our own rules check that the drill can be played and solved. Then a person
> reviews it and publishes it.

### 5. Warn the coding agent (2:30–3:20)
**Screen** Ask your connected coding agent to check FireDrill for the search-api EmptyIndexError from scene 4. Show the actual response and verify the source key before recording.
**Title** Read-only incident search

> The same search works from a coding agent. Here it found the search incident we just published. We can review the previous resolution without giving the agent permission to change Jira.

### 6. Warn the team (3:20–3:50)
**Screen** Create a follow-up Bug in the same project as the resolved Search incident from scene 4.
Use the README Search follow-up text and set the `incident` label before creating it. Show the one
automatic comment, then open the FireDrill panel. Show the real source key and published drill.

> The next time this happens, one comment brings the team to FireDrill. The panel checks what each reader
> can see, then shows the earlier incident, the move to avoid and the fix that worked.

### 7. Know who to ask (3:50–4:10)
**Screen** Show the Search service responder on a synthetic Jira issue assigned to a consenting tester.
Keep the Graph title only if this recording has a confirmed Graph lookup for that issue. Use version B for a
demo responder or REST fallback.

Version A, after live verification. **Title** Teamwork Graph

> FireDrill checks the Teamwork Graph for the assignee on this resolved Jira issue. Here’s who we can ask for context.

Version B. **Title:** Who knows this service?

> The responder list gives you a starting point. These sample names are marked as demo data.

### 8. Close (4:10–4:40)
**Screen:** for five seconds: "Incident tools manage outages. FireDrill practises them, using your own Jira history." Then the
Marketplace review ticket, with personal details hidden, then the logo.
**End card:** Build with context, ship with confidence.

> FireDrill is one Forge app. It has no outside servers and needs no paid AI. A free Jira-only edition has been submitted
> to the Marketplace. Practise real outages before 2 AM, and have the fix ready when one comes back.

Say the Marketplace line only after the submission is in.

## After recording
- [ ] Under 5:00, public, and it plays in a private browser window.
- [ ] Captions checked by hand: FireDrill, Redis, checkout-api, RETRY_JITTER.
- [ ] Every score and match on screen came from the app.
- [ ] No tokens, email addresses or customer data in any frame.
- [ ] The app judges install behaves as the video shows.
