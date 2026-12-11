---
name: handoff
description: Hand the FireDrill build to the next teammate. Saves work, rewrites HANDOFF.md and docs/STATUS.md, runs tests, commits, pulls with rebase and pushes to main. Use when the usage guard fires, when 5-hour or weekly usage reaches 95%, or when the human says stop, handoff, hand over, pass it on or wrap up.
---

Run the **Handoff** protocol in `AGENTS.md` now, every step, in order. Start no new work first.

When it is pushed, tell the human in three lines:
1. The commit hash on `origin/main` and the test result.
2. The first next step written in `HANDOFF.md`.
3. "Next person: `git pull`, open Claude Code in the repo, type `/pickup`."
