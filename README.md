# FireDrill

**A flight simulator for on-call engineers, inside Jira.** FireDrill turns a team's past incidents and runbooks
into playable outage drills, and brings the verified fix back the moment a similar outage happens again:
in Jira, in Rovo chat, and inside the developer's coding agent (MCP).

Atlassian Forge app for **Codegeist 2026**, category *Apps for Software Teams*. The full design is
[docs/BLUEPRINT.md](docs/BLUEPRINT.md).

## Start here (every teammate)

1. Install Node.js 22 LTS or 24 LTS, Git, and your coding agent (Claude Code, Antigravity, Cursor...).
2. Clone and install:
   ```
   git clone https://github.com/Auenchanters/FireDrill.git
   cd FireDrill
   npm install
   npm test
   ```
3. Open your agent in the repo folder and type `/pickup` (Claude Code) or
   "follow the Pickup protocol in AGENTS.md" (any other agent).
4. Forge setup when your ticket needs it: BLUEPRINT section 22 (Forge CLI, API token, your own free
   developer site at go.atlassian.com/cloud-dev, Forge MCP for your agent).

## How we build: the relay

One teammate builds until their AI usage runs low, then hands off; the next teammate pulls and carries on.

| File | What it is |
|---|---|
| [HANDOFF.md](HANDOFF.md) | The baton: where things stand and the exact next steps. Read it first. |
| [docs/STATUS.md](docs/STATUS.md) | Ticket board (FD-###): who is doing what, what is done. |
| [AGENTS.md](AGENTS.md) | Rules for every coding agent, plus the Pickup and Handoff protocols. |
| [CLAUDE.md](CLAUDE.md) | Claude Code entry point: loads AGENTS.md and HANDOFF.md, explains the usage guard. |

- **Starting:** `git pull`, then `/pickup`.
- **Stopping:** `/handoff` (or "follow the Handoff protocol in AGENTS.md"). It rewrites HANDOFF.md, updates the
  board, runs the tests, commits and pushes to `main`.
- **Automatic handoff in Claude Code (terminal):** the project status line shows your 5-hour and weekly usage.
  When either reaches **95%**, a hook tells Claude to stop new work and run the handoff. In the Claude desktop
  app Claude checks usage with its own tool instead. Other agents can't see usage: say "handoff" yourself
  when you're close to your limit.

## Scripts

| Command | Does |
|---|---|
| `npm test` | Unit tests (vitest) |
| `npm run typecheck` | TypeScript check, no output files |
| `npm run build:judge` | Generates `manifest.yml` + edition flag for the judge edition (day-to-day) |
| `npm run build:marketplace` | Same for the free Jira-only Marketplace edition |
| `npm run deploy:judge` | test → UI build → manifest → `forge lint` → `forge deploy` |

`manifest.yml` is generated and gitignored: edit `manifest.template.yml`, then run a `build:*` script.

## Layout

```
docs/BLUEPRINT.md        single source of truth for what we build
src/shared/              pure TypeScript: types (frozen), engine, score, validator, matcher, readiness
src/services/            Forge-facing data access (SQL, Jira, Confluence, Teamwork Graph)
src/actions/             Rovo + MCP actions          src/resolvers/   screen backends
src/triggers/            live-mode Jira trigger      src/demo/        demo drills, incidents, responders
static/main-ui/          React + Vite + Atlaskit UI  skills/          Rovo skill (SKILL.md)
scripts/                 build-manifest.mjs          test/            vitest
.claude/                 team Claude Code tooling: status line, usage guard hook, /pickup and /handoff skills
```

Folders appear as their tickets land (BLUEPRINT section 5 has the full tree).
