@AGENTS.md
@HANDOFF.md

# Claude Code only

- **Usage guard (terminal CLI).** This project's status line shows 5-hour, weekly and context usage and records
  the limits to `.claude/usage.json` (gitignored). A hook reads it after every batch of tool calls and on every
  prompt; when the 5-hour or weekly limit reaches 95% it tells you to hand off. Then run `/handoff` at once.
- **Desktop app** (no status line there): if you have a usage tool (`get_usage`), check it at the start of each
  turn and after each finished step; at 95% or more, run `/handoff`.
- **Anywhere else** (IDE extensions, API key, other agents): usage can't be seen, so refresh `HANDOFF.md` at every
  finished step and the human says "handoff" when `/usage` shows 95%.
- `/pickup` starts a session, `/handoff` ends one. Both run the protocols in `AGENTS.md`.
- This repo's handoff file is `HANDOFF.md` at the root, committed and pushed for the team.
  It replaces any personal `.claude/handoff.md` rule while you work here.
- The project status line replaces your personal one in this repo: it is what feeds the usage guard.
