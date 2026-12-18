# UI smoke test (local preview)

Run this after changes in `static/` or `src/shared/`. Use an existing Playwright installation with Chromium.
The script drives the standalone preview and stores screenshots in the folder supplied with `--shots`.
Use a temporary directory to avoid replacing tracked screenshots.

```bash
npm --prefix static/main-ui run dev                                  # terminal 1
node scripts/ui-smoke.mjs --base http://localhost:5173 --shots /tmp/firedrill-smoke  # terminal 2
```

## FD-062 product review

The [product review](FD_062.md) records 104 browser checks and 16 light and dark accessibility scans. The walkthrough exercises the opening animation, comment thresholds, issue-key drafting, publication history, retirement, stale previews and embedded source navigation. It uses a simulated Forge bridge. For automated accessibility coverage run `node scripts/a11y-scan.mjs --base http://localhost:5173` with axe-core available to Node.

## FD-061 enterprise review (historical)

The [review and action plan](ENTERPRISE_REVIEW.md) records 81 passing browser checks and 16 passing light and dark accessibility scans. New cases cover cancellation and focus restoration, filtered library counts, narrow dependency labels, sample provenance, readiness failure recovery, settings persistence and the administrator-only comment switch.

## FD-060 release review (historical)

60/60 checks passed locally. Coverage includes the longer branch, guidance credit, a non-administrator
playing a published scenario, restricted controls in Settings and the Library, and an issue panel match
at 400 px. Further checks exercise the setup shortcut, preserve guidance during a responder failure, retry the lookup, draft from a resolved issue and replay a user publication after clearing demo data. The separate accessibility script checks seven screens in each theme. CI runs both scripts.
The browser fixtures are local simulations. Two-user Jira checks remain in [INCIDENT_ACCESS.md](INCIDENT_ACCESS.md).

## 15 Dec 2026 · Aayush / Claude Code · after the audit merge

**28/28 checks passed** on `main` with `@forge/bridge` 7.5, Playwright 1.65 (Chromium 1255). The 28th check is new:
the tabs move with the arrow keys and the panel is labelled by its tab. The issue panel hint now names the label
and issue type set in Settings.

**Accessibility:** `node scripts/a11y-scan.mjs` runs axe-core (WCAG rules) on the first run, War Room, debrief,
Library, Readiness, Settings and the issue panel, in light and dark mode. 14/14 screens have no violations after
three fixes: the tab panel sits inside `<main>`, the Readiness action column has a hidden header, and the War Room
log timestamps rose from 4.1:1 to 5.2:1 contrast. The issue panel has a hidden `FireDrill` heading.

## 14 Dec 2026 · Satwik / Codex · FD-005 and FD-059

**27/27 checks passed** against the locally built UI in headless Chromium. The test uses the in-memory
adapter, the real drill engine and the same components as the installed app. No Forge login or deployment.

| Path | What the script checks |
|---|---|
| First run | The header logo loads as an image (the old emoji rendered as an empty box without an emoji font). Onboarding opens the demo War Room. DRILL-101 scores 55 for c1b → c2a → c3a and 100 for c1a → c2c → c3a. |
| Create | Turn INC-231 into a draft. Check all five validation ticks, enabled Publish and no agent instructions. |
| Before publication | The draft stays out of the War Room picker and readiness. Preview identifies the draft and the clean route scores 100. |
| Publish | A human publishes. Returning to the War Room shows the four published drills. The new drill appears under its service in readiness. Publishing directly also clears the prompt to publish. |
| Settings | Verify the no-AI explanation. |
| Clear demo | Keep one user publication and one user draft. Remove sample choices from the open picker. Show only the published service with zero responders. Play to 100 without any demo responders in the debrief. |
| Load twice | Three sample drills return alongside one publication and one draft. |
| Issue panel | An unmarked issue shows the incident label hint and has no draft button. |
| Browser | No console or uncaught page errors. |

The [screenshots](shots/) show selected states from the earlier 14-check run. The new checks caught a
stale preview banner after publication, cleared incidents left in the picker, and two local preview
differences in draft-only readiness and demo responder visibility.

The [live walkthrough](../../README.md#judge-walkthrough) and [two-user checks](INCIDENT_ACCESS.md) still need
an upgraded developer site. They cover Jira permissions, Forge SQL, real issue matches, Live Mode,
Teamwork Graph, Confluence and external MCP. Local results cannot verify those integrations.
