# UI smoke test (local preview)

`scripts/ui-smoke.mjs` clicks through every tab in the local preview the way a judge would, with no Forge
and no Jira. It fails on a wrong score or any console error. Run it after any change in `static/` or `src/shared/`.

```bash
npm --prefix static/main-ui run dev            # terminal 1, http://localhost:5173
node scripts/ui-smoke.mjs --shots docs/qa/shots   # terminal 2 (needs Playwright with Chromium)
```

## Last run: 14 Dec 2026, cloud session (Apoorv / Claude Code), after FD-059

14/14 checks passed:

| Check | Result |
|---|---|
| First run shows onboarding | pass |
| Demo opens DRILL-101 in the War Room | pass |
| DRILL-101 trap path (c1b, c2a, c3a) scores 55 | pass (55) |
| DRILL-101 clean path (c1a, c2c, c3a) scores 100 | pass (100) |
| Drill Library → New drill from an incident → Turn into drill (INC-231) saves a draft, no AI | pass (DRILL-104) |
| The draft passes every validator rule (green ticks) | pass |
| No Rovo text anywhere in the library | pass |
| Draft preview, clean path (dashboards, ask who knows, fix) scores 100 | pass (100) |
| A person publishes the draft | pass |
| War Room picker lists the 3 demo drills plus the new one | pass |
| Readiness lists services | pass |
| Settings says "no AI calls" and has no Rovo text | pass |
| Issue panel renders (empty state in a fresh preview) | pass |
| No console errors | pass |

Screenshots of the key states are in [`shots/`](shots/): the two debriefs (55 and 100), the library with the
new draft, the draft preview, its debrief, and Settings.

Not covered here (needs a live site): the issue panel with a real match, Live Mode comments, the Teamwork Graph,
Confluence pages and MCP. Those are in BLUEPRINT section 25 (FD-005).
