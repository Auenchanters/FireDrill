# FireDrill UI repairs and acceptance results

16 December 2026 · Local Judge preview · React, Vite and Chromium on Windows

## Scope and status

The initial baseline was `bb59807`. First entry and navigation shipped in `b0a6a99`, the simulator in `8d8d5bc`, and the project and issue views in `ad27451`. One independent agent tested `ad27451` without seeing previous findings or code. The subsequent demo correction `c0ba52e` and interface fixes `69fef46` are on remote main at the handoff commit `0fbcb9e`. Local follow-up `214fba8` addresses the narrow-screen, focus and choice-order findings. Commit `295d951` limits concurrent test workers.

The review added no runtime packages, product analytics, Forge scopes or changes to scoring. The app has not been deployed as part of this review. The latest UI evidence is for `214fba8`. The test worker change has no effect on the UI.

## Independent test and heatmap

The reviewer tried normal use, deliberately repeated actions, switched active drills, played with the keyboard, and used compact and dark views. It finished the interactions and sent its findings before its session limit interrupted the final write-up. The implementing agent compiled this record from the messages, event log, screenshots and subsequent tests.

One AI tester used four interactive browser contexts plus two view-only issue panels. The pre-repair trace contains 111 pointer clicks, 14 keyboard activations and 151 view snapshots. The browser observer ran outside the application, recorded no typed values and was absent from the final bundle. There is no production or human traffic in these data.

- The Drill Library tab had 11 activations. New drill from an incident had 7. Start drill and Choose another drill each had 6. Clicks include deliberate repetition for testing.
- The densest cell in a five-column, three-row viewport grid was the fourth column of the top row, with 19 of 111 pointer clicks. Positions are relative to the current viewport. No eye movements were measured.
- At least half the navigation area was visible during 105 of 125 actions. When the choices were present they were visible for 55 of 55 actions. The map met this threshold for 53 of 66 actions where it existed. The score and replay area was visible on all 11 debrief actions.
- The 34 automated accessibility scans include overlapping screens at different sizes, themes or states. They provide regression coverage but cannot establish complete accessibility conformance.

## Changes and reproduction checks

Paths in the table are relative to `static/main-ui/src/` unless marked as repository paths. The separate review bundle includes the raw actions, before-and-after gallery and screenshots. All results here refer to local runs.

| ID and impact | Reproduce on the earlier version | Repair and location | Retest |
| --- | --- | --- | --- |
| 01 · Medium | Inspect worker time in the webhook drill. The log reports 28-second timeouts while the partner node is healthy. | In repository `src/demo/drills/DRILL-103.json`, show partner-api as degraded from the start. | The demo-data test failed before the correction and now confirms degraded, then healthy after resolution. 100 on the clean route. |
| 02 · High | Make a decision in one drill. Switch to the Library and play a different one. The first attempt disappears. | `App.tsx`, `warroom/WarRoom.tsx` and `library/DrillLibrary.tsx` keep the attempt mounted, offer Resume and require an explicit switch. | Cancel keeps the log and time. Switch starts the new drill at zero. Direct tab changes preserve the debrief. |
| 03 · Medium | Finish a drill and choose Play for it from the Library. The old score reappears. | `App.tsx` starts a new play instance when there is no active attempt. | Play starts at 00:00. Returning on the War Room tab keeps the prior result. |
| 04 · Medium | Exit a draft preview. The previous picker omitted the unpublished draft. | `App.tsx` returns to the Library. `warroom/DebriefPanel.tsx` labels this destination Return to Library for drafts. | Both preview exit and completed preview return to the draft. A published debrief still opens the picker. |
| 05 · Medium | Open the same source twice. The earlier picker gave no warning of another draft. | `library/DrillLibrary.tsx` names an existing draft and offers Create another draft explicitly. | Verified on light and dark layouts and at 320 px. Intentional duplicates remain possible. Deleting drafts and enforcing cross-user uniqueness are outside this repair. |
| 06 · Medium | Clear samples during a user-created run. The earlier implementation unselected every drill. | `App.tsx` clears the selection for demo drills only. `ClearDemoButton.tsx` requires explicit confirmation. | Cancel keeps the picker. Confirm removes samples. A user-created drill resumes after the first move and finishes at 100. |
| 07 · Medium | Open a trap debrief at 320 or 390 px. A two-digit deduction can break across lines. | Keep the numeric cell together in `styles.css`. | The browser test measures a single text line at 320 px. Retested the 390 px layout. |
| 08 · Low | At 320 px, the picker can split a severity value at its hyphen. | Apply a non-wrapping severity span in `warroom/WarRoom.tsx` and `styles.css`. | Single-line labels and no page overflow in the compact picker. |
| 09 · Medium | Scroll to a low Library row and choose Play or Preview on a phone. The timer, title and preview banner can start above the viewport. | `warroom/WarRoom.tsx` scrolls a visible new attempt to the top and targets its heading. | Measured title, timer, alert and draft banner inside 320 × 640 and 390 × 844 windows for the test incident. |
| 10 · High for demo credibility | Select the first option three times in each sample. All three formerly yielded 100. | `warroom/WarRoom.tsx` rotates the display order by node and sample ID, never by answer type. Semantic IDs, generated drafts, scoring and replay order are unchanged. | First-position clicks no longer yield 100 on any sample. All 29 demo choices exercised. Named trap and clean paths still earn 55 and 100 in every sample. |
| 11 · Low | Activate Skip with Enter. The removed button previously left focus on the document. | `warroom/WarRoom.tsx` directs focus to the picker heading while preserving tab focus. | Verified active element, Home, End and arrow-key routes in browser checks. |
| 12 · Medium | At 390 px, readiness required 195 px of horizontal scroll to find the actions. | `readiness/ReadinessTab.tsx` and `styles.css` group the service, metrics and actions into one mobile row. | Responder buttons fit the viewport. Expand and collapse worked without sideways scrolling. |
| 13 · Medium | Deny clipboard access or interrupt a debrief request. The UI gave little feedback. | `settings/SettingsTab.tsx` selects the MCP URL on copy failure. `warroom/WarRoom.tsx` shows loading and a retry state. | Simulated denial selected the entire address, a test clipboard received the correct URL, and a retried debrief preserved 55. |

## Verification

| Check | Result |
| --- | --- |
| Judge and Marketplace, each with its generated manifest | 281 of 281 tests in 25 files passed per edition, and both root typechecks passed. Judge restored. |
| Matcher timing | The earlier default parallel run failed at 353.8 ms per query against 250 ms. With the approved `maxWorkers: 4` default in repository `vitest.config.mts`, both suites passed without changing the benchmark, input or limit. This is a test scheduling correction. No production matcher speedup is claimed. |
| Frontend build | `npm run ui:build` passed, including the frontend typecheck. |
| Browser regression | `scripts/ui-smoke.mjs` passed 49 of 49 checks, including 320 px preview entry, the first-position checks, and keyboard focus. |
| Accessibility and layout | 14 standard light/dark scans, 14 resilience scans and 6 targeted checks. No recorded violations in completed scans. Five responsive captures at 320, 390, 820, 1280 and 1366 px had no detected page or control overflow. |
| Resilience | Synthetic issue match, missing guidance, no-demo 100-point search drill, panel retry, draft and settings flows passed. An earlier parallel browser run hit navigation timeouts. The affected runs completed separately. |
| Listing text | All 13 blocks are within their limits. |
| Judge local Forge lint | 26 source files, 16 linters, no errors or warnings. The QA-only linter was installed separately from FireDrill. |
| Marketplace local Forge lint | **One open scope error.** See below. |

## Release checks and limitations

1. **Marketplace lint.** The static checker flags `src/services/confluence.ts:43` because the request uses `search:confluence`. The earlier return in `searchPages` disables it outside Judge and `manifest.template.yml:131` keeps the scope Judge-only. The finding predates this work. Confirm in authenticated Forge lint before release. If blocking, isolate the Judge integration at build time and retest both editions. Avoid widening Marketplace access to silence a warning.
2. **Live Jira.** The developer site required sign-in. Confirm Forge lint, theme injection, keyboard traversal and actual issue-panel height on the intended installation, including the earlier clipping concern at about 120 px. Repeat the two-account permission and concurrent drafting checks, the Live Mode comment, Teamwork Graph, Confluence and external MCP checks. Re-seed samples on an isolated site to verify the changed webhook scenario if the old sample is already stored.
3. **Preview boundaries.** Attempts survive in-app tab switches. The local adapter resets its memory on a full reload. Long service names can be shortened on graph nodes, with the full text available under Service details. The click heatmap describes only the independent run of the pre-repair build. A real-user study would be needed for gaze, popularity or completion-rate claims.
