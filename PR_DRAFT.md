Title: FD-059: audit fixes for publishing, readiness, IDs and CI

Branch: claude/firedrill-audit-2026-12-15 → main (open as draft)

---

Before:
A draft that failed validation could still be published by calling the publish resolver directly, since only the Library button checked it. Playing a draft to review it saved an attempt, so once that draft was published Readiness already showed the service as drilled. One unreadable drill row stopped the whole Library from loading. From DRILL-10000 on, every new draft would have failed validation. CI only checked the judge edition and never built the UI.

After:
Publishing validates on the server and the Library shows why a drill can't be published. Draft previews still give the full debrief but aren't saved as practice. Unreadable rows are skipped and logged. Drill IDs stay valid past DRILL-9999. CI runs tests and typecheck for both editions and builds the UI with the listing check.

How:
`publishDrill` loads the drill and runs `validateScenario` before publishing, returning `{ ok, errors }` (additive to the old `{ ok }`). `finishAttempt` stores the attempt only when the drill is published. `db.ts` parses rows through one helper that skips bad JSON. The drill ID pattern allows up to 10 digits, which fits the `VARCHAR(16)` column. Local preview mirrors the resolver changes. I also added 36 tests: regression tests for each fix, plus settings limits, context, not-found paths and every validator shape message. That takes the suite from 240 to 276. The full audit, with what's still open, is in `docs/AUDIT-2026-12-15.md`.

Checked on 15 Dec: 276/276 tests and typecheck on both editions, `ui:build`, `check-listing.mjs` 13/13. Not deployed. `forge lint` wasn't run because the manifest is unchanged.

Not in this PR: the optional "Admins only" setting is on its own branch, `claude/firedrill-admin-guard`, because it adds a setting and changes `getSettings`. Let's decide on it as a team. I left `docs/STATUS.md` alone to avoid conflicts with the FD-059 row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
