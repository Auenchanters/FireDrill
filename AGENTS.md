# FireDrill: rules for every coding agent

FireDrill is an Atlassian Forge app for Codegeist 2026: playable incident drills, an incident matcher,
drafts built from incidents with no AI, an MCP server and a live-mode trigger. (The Rovo agent and skill were removed on 14 Dec, FD-059: Rovo is paid.) The full design is `docs/BLUEPRINT.md`.
Read it (section 0 first), `src/shared/types.ts`, `HANDOFF.md` and `docs/STATUS.md` before any task.

Claude Code loads this file through `CLAUDE.md`. Antigravity, Cursor, Codex and others read it directly.
When this file and the blueprint disagree on **how the team works** (git, handoffs), this file wins.
On **what to build**, the blueprint wins.

## The relay: how this team works

We build in relay. One teammate works with their agent until their usage runs low, hands off,
and the next teammate pulls and carries on from the exact point where the last one stopped.

- Everyone works on `main`. Small commits, pushed often. (This replaces the branch-per-role plan in BLUEPRINT section 5.)
- `HANDOFF.md` (repo root) is the baton: where things stand and the exact next steps. It is committed and pushed.
  Rewrite it each time; never append a diary. Max 150 lines.
- `docs/STATUS.md` is the ticket board (FD-### from BLUEPRINT section 23), one row per ticket.
- If two people work at the same time: each claims a different ticket on the board, stays in that ticket's
  folders (BLUEPRINT section 23), and pulls with rebase before every push.
- Never force-push, never rewrite `main`'s history, never delete another person's work to make a merge easy.

### Pickup (start of every session; Claude Code: `/pickup`)

1. `git status`. If there are local changes you didn't make, stop and ask the human.
2. `git pull --rebase`.
3. Read `HANDOFF.md` and `docs/STATUS.md` (again, if the pull changed them).
4. `npm install` if `package-lock.json` changed (or `node_modules` is missing), then `npm test`.
   If tests fail and `HANDOFF.md` doesn't already say so, report that first.
5. Tell the human in 3 to 5 lines: what is done, the next step from `HANDOFF.md`, what waits on a human.
   Then plan the next step (restate, files, risks) and wait for approval.
6. Claim the ticket: set it to `doing (<name>)` in `docs/STATUS.md`, commit `FD-###: claim`, push.

### While working

- Commit after every finished step: `FD-###: what changed`. Push after every finished ticket (`git pull --rebase` first).
- When a ticket is done, set it to `done (<commit>)` in `docs/STATUS.md` and refresh `HANDOFF.md`.
- Refresh `HANDOFF.md` before anything that may run long (a big install, a deploy, a long test run),
  so a sudden cut-off loses little.

### Handoff (Claude Code: `/handoff`)

Trigger: the 5-hour or the weekly usage limit reaches **95%** (Claude Code's usage guard says so; see
`CLAUDE.md`), or the human says stop / handoff / pass it on. Do it at once; start no new work.

1. Finish the edit in hand only if it takes a minute; otherwise leave it and note exactly where it stopped.
2. Run `npm test` (plus `forge lint` if the manifest changed). Record the result. Failing tests do not block
   the handoff: the work still gets pushed, and the failure goes at the top of `HANDOFF.md`.
3. Rewrite `HANDOFF.md` from the template below.
4. Update the rows you touched in `docs/STATUS.md`.
5. `git add -A`, then check `git status` lists no secrets (`.env`, tokens, credentials). Commit
   `handoff: <one line>` (prefix the ticket if one is involved: `FD-012: handoff, applyChoice half done`).
6. `git pull --rebase`. On a conflict in `HANDOFF.md`, merge both people's notes into one file. Then `git push`.
7. Check `git status` says "up to date with origin/main", then tell the human the commit hash and:
   "Next person: `git pull`, then `/pickup` (or tell your agent: follow Pickup in AGENTS.md)."

#### `HANDOFF.md` template (facts only, no narration)

1. **Status:** date and time (IST), who handed off, last commit, tests green or red (with the failing test names).
2. **Goal right now:** the ticket(s) in flight, and how they serve the minimum winning version (BLUEPRINT section 1).
3. **Done this session:** commits with hashes, files touched.
4. **In progress:** exactly where it stopped (file, function, what is half done, what was being tried).
5. **Next steps, in order:** specific enough to start without reading any chat.
6. **Decisions and facts learned:** what was decided and why; verified Forge facts (also write them into the
   blueprint or `docs/*_NOTES.md` so they outlive the handoff).
7. **Waiting on a human:** who, what.
8. **Environment notes:** commands that work, traps to avoid.
9. **Usage at handoff:** 5-hour % and weekly %.

## Architecture (do not change without the team)

- One Forge app. `manifest.yml` is GENERATED and gitignored: edit `manifest.template.yml`, then `npm run build:judge`.
- `src/shared` = pure TypeScript (engine, score, validator, matcher, readiness, format). Never import `@forge/*` there.
- Screens and MCP share the same 5 read-only actions (`match-past-incident`, `check-change-risk`, `get-verified-runbook`, `find-service-responders`, `get-service-readiness`); MCP exposes only those. Drafting is the `draftDrillFromIncident` resolver.
- `src/shared/draft.ts` writes drill drafts with fixed rules (no AI); `validateScenario` decides legality; a human publishes.
- Demo mode must make everything work on a fresh single-user site.

## Contracts (frozen)

- `src/shared/types.ts`, action keys, resolver names, SQL tables, manifest module keys.
- Drill IDs `DRILL-###` and incident IDs (`INC-204`...) are data, never invented at runtime.

## Platform facts

- Check every Forge API, manifest field and scope with the Forge MCP server before using it
  (`https://mcp.atlassian.com/v1/forge/mcp`; Claude Code: `/plugin install forge-skills@atlassian-forge-skills`).
- Teamwork Graph: only as the user (`api.asUser().requestTeamworkGraph` or the UI bridge). Never in triggers.
- Graph scopes are per object type: `read:graph:issue:jira`, `read:graph:user:atlassian`, etc.
- `rovo:mcp` lists `tools:`; `app.rovo` tag max 8 chars (`fdrill`); description max 100 chars.
- No external servers, no fetch to non-Atlassian hosts, no Forge LLM calls, no Rovo agent (paid). No AI at all.
- Node 22 runtime. TypeScript. React + Vite, styled with Atlassian design tokens. The War Room interior is a dark custom design.

## How to work

- Plan first: restate the task, list files, wait for approval.
- Only touch the folders your ticket names (BLUEPRINT section 23).
- Tests (vitest) for everything in `src/shared`, including the must-pass tests in the blueprint.
- Before saying "done": `npm test`, `forge lint`, `forge deploy`, click through it. Show results.
  (Until the Forge app is registered, `npm test` and `npm run typecheck` are the bar.)
- Commit messages: `FD-###: what changed`. Never commit `.env` or tokens. App IDs are not secrets.
- Every screen: loading, empty, error, success. Never rank individual people.
- Ask a human before adding a scope, a module, a dependency, or changing a contract.
- Never hardcode demo IDs (`DRILL-101`, `INC-204`...) outside `src/demo` and tests: judges check it isn't
  "a single hardcoded demo path".
- An incident = issue type from settings OR the label `incident`. Use `isIncident()`; never assume the Incident issue type exists.
- Build only on your own free developer site (go.atlassian.com/cloud-dev), never a company site.
- Stuck more than 30 minutes on Forge: ask your human to post on community.developer.atlassian.com tagged `codegeist-2026`.
- Verified a Forge fact (BLUEPRINT section 30, V1 to V15)? Write the result into that table in the same commit.
