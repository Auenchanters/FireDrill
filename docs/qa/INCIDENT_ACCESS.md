# Jira visibility and simultaneous draft saves

FD-025 and FD-033 · Owner Satwik · **Live checks pending**

Use one Judge **development** installation running FD-061. **Create draft** should save a draft directly.
If it opens a Rovo prompt, record the installed version and wait for the upgrade.

## Before the run

- Use a developer site and synthetic Bugs only. Use two Jira administrators with distinct project access to isolate the [source permission check](../../SECURITY.md#scope-and-design-commitments). Repeat with a non-admin to verify site controls are absent, settings are read-only and visible drills are playable.
- Use two separate browser profiles. Both people must be able to open FireDrill in a shared project.
  A also has access to a second, restricted project. B lacks access there. Use existing permissions.
- Use the [README Search example](../../README.md#turn-your-own-incident-into-a-drill) on a site without
  older copies that could outrank it. Give each Bug the `incident` label at creation. Leave components empty.
  Keep the same edition, installation and environment in both profiles.

## Site settings and upgrades

Check two installations. On a clean site, automatic comments must be off. An existing database with the v005 settings checkpoint keeps comments enabled until the administrator changes the setting. Verify both settings after a cold start. A non-admin must be unable to change either. Enable comments for the matching test, then turn them off and repeat with a new issue. Only the enabled run should post a prompt.

## FD-025 and FD-033 · One source, two readers

1. A creates the Search Bug in the **restricted** project, assigns it to A and moves it to Done.
   Check the issue directly in Jira. A can open it and B cannot. If both can open it, the setup is inconclusive.
2. A opens **Drill library → Create drill from incident** and chooses **Create draft** on that Bug.
   Note the draft ID and source key. After a refresh, only A should see the draft in the Library.
   A reviews and publishes this synthetic drill. This also exercises reads after the source has been cached.
3. Create the README Search follow-up in the **shared** project with an empty description. Leave it open.
   In both profiles, refresh the following views after Jira has indexed the two Bugs.

| View | A | B |
|---|---|---|
| New drill from an incident | Both Bugs appear | The shared Bug appears, the restricted one is absent |
| FireDrill panel on the shared Bug | Matches the restricted source and shows `products_v41` | No match for that source |
| Readiness → `search-api` → Show responders | A appears as a responder | The restricted Bug contributes no responder |
| Drill Library | Published drill and source key visible | Neither the draft nor the publication is visible |

If both users have MCP connected to this installation, also run `match-past-incident` with the Search
follow-up summary as `symptom`. A should see the source. Check both the text and JSON for B. Neither should
contain the restricted key, fix or drill ID. Record any untested surface explicitly. A Live Mode comment
runs as the app and must never quote this cross-project match.

The picker offers no way to type a missing key. Its absence only proves filtering. If a previously open
picker still lists an issue after access has been lost, **Create draft** should report that the issue
cannot be opened and leave the draft count unchanged. Otherwise record that denial as local coverage only.

## FD-033 · Two overlapping saves

1. After the visibility check, create two more Done Bugs using the Search description. Use **Search A**
   in the restricted project with `products_v41`, and **Search B** in the shared project with
   `products_v42` substituted in the fix. Note both keys and the current set of draft IDs.
2. Put the two profile windows side by side. A opens Search A in the issue panel. B finds Search B in
   the Library picker. On a countdown, both choose **Create draft**. Look for both buttons showing
   **Drafting…** at once. Record each success message and returned ID before refreshing.
3. Refresh both libraries. A should see two new drafts with different IDs and green validation ticks. B should see only the shared one.
   Each returned ID must still point to its own title and source key. Leave both as drafts.
   Record whether the requests overlapped. If they ran sequentially, repeat before claiming overlap.

## Evidence

Record the build, environment, time, synthetic keys, IDs, A/B observations and any skipped checks in
[STATUS](../STATUS.md) and [HANDOFF](../../HANDOFF.md). Omit account identifiers and credentials.
Keep the live check open if a positive control fails, either draft goes missing or a source appears for B
in a permission-filtered view.

Run `npm test -- test/integration/judge-path.test.mjs` for the local counterpart. It uses simulated Jira
permissions and in-memory SQLite. It checks denial during drafting and observes a duplicate-key retry
directly. Two successful clicks alone cannot establish that Forge SQL retried a collision.
