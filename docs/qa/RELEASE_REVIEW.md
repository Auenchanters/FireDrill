# FireDrill release review · FD-060

Baseline `e53e883` · Local Windows checkout · 16–17 December 2026

## Release decision

**Hold production.** This is a local engineering review. Nothing here verifies a new Forge installation.
Previous deployment records describe older builds. The video, install link, team details and Marketplace
review ticket are still open in [the submission worksheet](../DEVPOST.md). The ticket is specific to the Marketplace bonus.

## Changes and evidence

| Area | Change | Verification |
|---|---|---|
| Access | Administer Jira permission on all five management operations. Check Jira issue visibility for reads, plays, publishing, readiness and runbooks. For new linked drafts, require continued page access. | Integration tests use separate synthetic users, a denied permission response, revoked source access, Confluence denial and SQLite. |
| Comments | Live Mode excludes samples and searches the same project without a security level. Its comment points to the issue panel. | Tests cover demo-only data, issue security, another project, concurrent delivery and rejected posts. |
| Reliability | Bound replay to 100 choices, generate UUIDs, reject malformed scenarios, keep incident text inside the MCP JSON fence. | Validator, engine, action and resolver tests. Draft previews write no attempts. |
| Matching | Require symptom evidence and normalize common inflections, identifiers, HTTP codes and service spelling. | [Results](MATCHER_BENCHMARK.md) include all negative cases, coverage at 60 and the 11 harder examples. |
| Drafts | Share guidance extraction with Jira, read marked-up fields, reject ambiguous or oversized guidance and avoid early answer disclosure. | Parser regressions and 1,500 generated inputs. Fixed rules can still decline ambiguous prose. |
| Simulator | Three branching samples, consistent service arrows, compatible units in charts, explicit scoring bonus and local intermediate moves. | Chromium exercised all 35 sample choices. Each sample scored 55 on the trap route and 100 on the clean route. The server replays completed paths. |
| Readiness | One paged search for up to 500 recent resolved incidents with lightweight fields. At most 50 per service. Graph looks up at most 15 issues and Jira supplies the fallback. | Tests check query reuse, service grouping, permission filtering and fallback. Large sites can have older responders outside this window. |
| Packaging | Separate Judge Confluence transport and Marketplace stub. Local preview code excluded from deployable assets. | Both editions passed type checking, 314 Vitest cases, production builds and all 16 local Forge linters on 27 files with zero errors or warnings. |
| Browser | [60 checks](UI_SMOKE.md), including read-only members, and 14 axe scans across both themes. | No automated accessibility violations. Checked 320, 390, 820, 1280 and 1366 px. Local issue-panel simulations cannot verify the Jira iframe. |

## Independent review and retest

A fresh reviewer used candidate `44359bb` without the earlier findings. They played all three samples,
tried mobile and keyboard navigation, checked the member view, and exercised draft preview and publication.
A first-time checkout win took four clicks and seven simulated minutes. This is a synthetic walkthrough.
No real users were tracked.

| Finding | Follow-up in `2604566` | Evidence |
|---|---|---|
| The panel could draft an unresolved incident. | Show drafting only on a resolved issue for an administrator. Recheck the incident marker and status on the server at save and publish time. | Tests cover an open issue, removed label, reopened draft source, restoration to Done and retained sample copies. |
| A responder error could hide a match. | Load responders separately and offer a dedicated retry. | [Failure state](shots/11d-panel-retry.png) retains the verified fix. The browser test recovers the list. |
| A standalone alert without an incident offered a failing action. | Show the current key and explain the Done requirement. Exclude self-matches. | [Alert-only preview](shots/11c-preview-panel.png) and a successful draft from a resolved sample. |
| The setup route stopped at Settings. | Add field instructions and a shortcut to the incident picker. | [Setup](shots/10a-first-setup.png) and browser navigation to the picker. |
| Under load the benchmark timed out and then measured 316.6 ms per query. | Reuse repeated tokenization within one request and avoid unused document vectors. Keep four workers and the 250 ms limit. | 74.7 ms per query in the full local Judge suite over 1,004 incidents. Results vary by hardware and load. |

The independent browser script did not complete its final two selectors. The integrated browser suite
subsequently replayed a newly published drill after clearing samples and verified idempotent reload twice.
Both dependency trees reported zero known vulnerabilities in the local npm audit.

## Before release

1. On an authenticated free developer site, lint and deploy the approved Judge candidate to development. Re-seed samples on an isolated site. Verify the four tools, real Graph lookup, Confluence permission denial and [two-user checks](INCIDENT_ACCESS.md). Confirm a regular user can play but cannot manage the installation.
2. Confirm panel height, keyboard focus and color themes inside Jira. Retake the live issue-panel images and record the MCP demonstration using that same build. The panel listing image is historical. Other app screenshots are browser previews. The MCP listing image is a labelled demo example.
3. Review legacy drafts where a Confluence source ID was never stored. Historical page access cannot be reconstructed reliably. Previously stored user-created copies of sample incidents can require a matching Jira source because they lack provenance. No existing data was deleted or migrated.
4. With team approval, promote the two editions separately. Use only the Judge distribution link for a fresh installation. Confirm a judge can launch a drill within 30 seconds. Record a public YouTube walkthrough of that exact version and test all submitted links in a private window.

## Remaining limitations

No bulk edit, unpublish or deletion API was added. Any change to resolver names or data deletion needs separate approval.
Atlassian's [privacy guide](https://developer.atlassian.com/platform/forge/user-privacy-guidelines/) specifies
the oldest retrieval date for stored account data. The existing minimum date calculation is intentional.
The trigger listens at issue creation. Add the incident label when creating the issue. A lost response to a successful
Jira write can still make retries ambiguous. Performance figures are local, not Forge load tests. The archive and patches
in the root are team reference files and have been retained. No license was selected for the team.
