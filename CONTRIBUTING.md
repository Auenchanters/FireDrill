# Contributing to FireDrill

FireDrill is built by a six-person team in a **relay**: each teammate works with their coding agent until their usage runs low, hands off through `HANDOFF.md`, and the next teammate carries on from the exact point. This page is the entry point for anyone joining that relay. Product rules for agents live in [AGENTS.md](AGENTS.md); the full design is [docs/BLUEPRINT.md](docs/BLUEPRINT.md).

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
| `npm run deploy:judge` | Build Judge → test → typecheck → UI build → Forge lint → deploy to the configured default environment |
| `npm run deploy:marketplace` | Run the same checks for Marketplace and deploy that app to production |

`manifest.yml` is generated and gitignored: edit `manifest.template.yml`, then run a `build:*` script.
Both deploy commands regenerate the app ID and runtime flag before running checks. A failed step
stops the chain. Check the Judge environment with `forge settings list` before deploying.
To test switching editions offline, run `npm test -- test/tooling/deploy-editions.test.mjs`.


## Conventions

- Commit messages: `FD-###: what changed` (tickets are on the [board](docs/STATUS.md)).
- `src/shared` stays pure TypeScript with no `@forge/*` imports, and every module in it has tests.
- Ask the team before adding a scope, a module, a dependency, or changing a frozen contract (`src/shared/types.ts`, action keys, resolver names, SQL tables, manifest module keys).
- Never commit `.env` files or tokens. App IDs are not secrets.
- Security issues: see [SECURITY.md](SECURITY.md).
