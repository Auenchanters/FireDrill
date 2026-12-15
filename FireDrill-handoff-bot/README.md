# FireDrill handoff bot

Two files to add to the FireDrill repo, at the same paths:

- `.github/workflows/handoff-bot.yml`
- `scripts/update-handoff.mjs`

## What it does on every push to `main`
1. Runs `npm ci`, `build:judge`, `typecheck` and `npm test`.
2. Adds each new commit (short hash, IST time, author, message, files touched) to a
   **Commit log** section at the end of `HANDOFF.md` (section 10, newest first, last 40 kept),
   with the test result.
3. Commits that back to `main` as `chore(handoff): log <sha> [handoff-bot] [skip ci]`.
   The `[handoff-bot]` tag stops it from running on its own commit.
4. Leaves a comment on each pushed commit on GitHub with the summary and a link to the run.

It does not rewrite commit messages: changing a pushed message needs a force-push to `main`,
which the team rules forbid. The comment on each commit does that job instead.

## Setup (one time)
1. Copy both files into the repo and push them to `main`.
2. On GitHub: Settings > Actions > General > Workflow permissions: pick **Read and write**.
3. If `main` has branch protection that blocks direct pushes, allow GitHub Actions to push,
   or the bot's commit will fail (the tests and comments still run).

## Notes
- The bot only writes between `<!-- HANDOFF-BOT:START -->` and `<!-- HANDOFF-BOT:END -->`.
  Everything else in `HANDOFF.md` stays human/agent-written via `/handoff`.
- Teammates pull after pushing, since the bot adds a commit right after theirs.
- Try it locally: `node scripts/update-handoff.mjs <older-sha> HEAD "not run"` then `git diff HANDOFF.md`.
