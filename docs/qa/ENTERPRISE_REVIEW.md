# FireDrill enterprise review and action plan

> Historical FD-061 review. [FD-062](FD_062.md) addresses the two follow-ups on retiring publications and opening source links.

**Decision on 18 December 2026 — controlled pilot only.** A fresh independent agent assessed the local application as an on-call responder, a service lead and a Jira administrator. It scored the original build at 57/100 and the revised candidate at 82/100. These are product judgments from a scripted review. They do not measure employee behavior, production reliability or competition results.

The review began at `589b73a`. Subsequent team commits through `7057344` recorded the previous release and updated submission material. They did not change the reviewed application. The repairs are in `35ae8dc` and `268e7b6`. The team’s production evidence for Judge v3.1.0 and Marketplace v2.1.0 predates these fixes.

## How the reviewer scored it

| Job to be done | Baseline | Retest | What still limits adoption |
|---|---:|---:|---|
| Trust guidance during an incident | 9/25 | 19/25 | Verify source access, age and navigation in real Jira. |
| Learn from an exercise | 16/20 | 18/20 | Repeated ineffective actions can still score 100. |
| Decide which services need practice | 6/15 | 13/15 | Results depend on visible incident assignments. |
| Administer the site and maintain drills | 7/15 | 10/15 | Authors cannot retire an outdated publication. |
| Read and operate the interface | 12/15 | 13/15 | Test keyboard behavior in the host iframe. |
| Start and recover from errors | 7/10 | 9/10 | Exercise real outages and partial permissions. |

A serious risk to an incident responder overrides the total. A successful simulation does not certify on-call competence. The retest used the same rubric, after which additional focus, search count and accessible name fixes were verified separately. No extra points were assumed.

## Phase 1 — Keep training separate from real incidents

1. **P0 · Sample advice on real Jira issues.** With sample data loaded, a checkout timeout previously surfaced a fictional remedy as a verified fix. The Jira resolver now excludes samples before ranking. The issue panel explains text similarity and labels the historical resolution. The standalone preview identifies fictional guidance. MCP distinguishes training-only answers and keeps sample advice out of real search and runbook results. Check [incident access](INCIDENT_ACCESS.md) before using this in a live project.
2. **P1 · Coverage misreported as participation.** Count listed responders scoring at least 85 on a published service drill in the last 90 days. The most recent attempt date includes all scores and may include people outside that roster. Zero known responders is distinct from zero passing results. Contacts come from assignments on resolved issues.
3. **P1 · Contradictory coaching.** Consulting a responder after a disruptive action no longer appears as skipped. Show the time goal separately from the score and call out repeated actions. The existing scoring rule deducts 10 points per complete five minutes over target. A 13-minute result against a 10-minute goal can still earn 100.
4. **P1 · Sample content after removal.** Identify sample-derived drills in the library, picker, simulation and readiness. When real responders or publications exist for the same service, exclude sample people, attempts and drill IDs from the team metric. Keep author-created drills and saved attempts and explain what will reappear if samples are reloaded.

## Phase 2 — Give administrators control

5. **P1 · Publication review.** Show the source, simulated dependencies, alert, harmful action, resolution, decisions, outcomes and time costs before a separate Publish action. The review warns that there is no withdrawal action. This finding remains partially open.
6. **P1 · Automatic Jira comments.** Jira administrators can explicitly enable or disable them and preview the comment. With comments off, the trigger returns before issue lookup or posting. A new site defaults to off. A database with the previous `v005_create_settings` checkpoint retains enabled behavior until the administrator saves a choice. The idempotent `v006_ensure_settings` operation keeps the table unchanged. An explicit value always wins. Initialization failures do not create an enabled setting. A never-initialized installation has no old checkpoint and is treated as new. Verify both paths against [Forge SQL migration history](https://developer.atlassian.com/platform/forge/storage-reference/sql-api-schema/) during the developer-site pilot.
7. **P2 · Lost changes.** Preserve settings while moving between tabs. Explain that the picker uses saved criteria and reflect normalized labels after save. A failed roster lookup has its own retry and no longer blocks the simulation.

## Phase 3 — Use incident-response language and improve navigation

8. **P2 · Handoffs.** Readiness opens the filtered drill library and focuses its search. Show the filtered count, restore focus on review cancellation and identify repeated actions by drill or service. References are copyable with a manual fallback. Opening Jira and Confluence sources directly remains open.
9. **P2 · Small screens.** The dependency panel switches to a readable list when the diagram would be too small. Active drills show the latest result above the next decision. At 320 and 360 pixels, the retest measured 14-pixel service text.

The Jira entry is **FireDrill**. **Simulation** identifies a training exercise. **Service dependencies**, **Action history** and **Previous resolution** describe what the user can inspect. The existing Forge module keys stay stable. The [Google SRE workbook on incident response](https://sre.google/workbook/incident-response/) describes using shared incident vocabulary and practising through simulations. [Atlassian’s writing guidance](https://atlassian.design/guidelines/product/foundations/writing-style/) informed the shorter action labels.

## Evidence and remaining work

- The independent first pass covered 73 screenshots and 31 automated accessibility scans. The retest captured 71 full pages plus a viewport image, 56 automated scans and seven readiness cases. The private evidence bundle also contains 24 final walkthrough screenshots.
- Judge and Marketplace each passed 321 tests in 25 files, type checking, production asset verification and 16 local Forge linters. The final browser run passed 81 checks, with no violations reported by 16 light and dark axe scans. See [browser checks](UI_SMOKE.md). Automated scans alone cannot establish accessibility conformance.
- The team must test the new revision on a developer site using [two accounts and fresh and upgraded installations](INCIDENT_ACCESS.md). Check actual comment delivery, issue panel height, linked page denial, external MCP access, source visibility and mixed sample and site records. Record the exact live revision and refresh listing imagery before promotion.
- **Next product change, highest priority.** Design an administrator-only retire or supersede action. Retain attempt history, prevent new starts and exclude stale guidance from search, runbooks and incident matches. Test replacement, stale links and concurrent attempts. This needs an agreed lifecycle and server contract.
- **Next navigation change.** Add access-checked links to the original incident, linked runbook and relevant drill when a verified destination is available. Retain copy fallback and test renamed projects, archived sources and permission loss.
- **Scoring follow-up.** Test policies for repeated actions against a reviewed set of exercises before changing score bands or using coverage in staffing decisions.
