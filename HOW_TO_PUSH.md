# Pushing the FireDrill work

Built on `main` at `167b86f`, pulled 15 Dec 2026 at 12:23 PM IST. Re-checked at 6:11 PM IST: `main` hadn't moved.

Three branches, in merge order:
1. `claude/firedrill-audit-2026-12-15` (`41e1962`): 8 audit commits + the team handoff (HANDOFF.md, docs/STATUS.md). 276 tests. Push and merge this first.
2. `claude/firedrill-forge-bridge-7` (`1ef6bb5`): branch 1 + 2 commits: `@forge/bridge` 7.5 and zero npm audit warnings. 276 tests. Needs `forge lint` + a dev deploy before merging (FORGE_CHECKS.md).
3. `claude/firedrill-admin-guard` (`746cba5`): branch 1 + 1 optional commit ("Admins only" setting). 280 tests. Only if the team agrees on 16 Dec.

Merging 1, then 2, then 3 into `main` is clean (tried locally: 280/280 tests after all three).

## Option A: from the git bundle (smallest)

In your own FireDrill clone (PowerShell or cmd on Windows):

```
git fetch path/to/firedrill-all-branches.bundle "refs/heads/claude/*:refs/heads/claude/*"
git push -u origin claude/firedrill-audit-2026-12-15
git push -u origin claude/firedrill-forge-bridge-7
git push -u origin claude/firedrill-admin-guard
```

Then open draft PRs into `main`: branch 1 with `PR_DRAFT.md`, branch 2 with `PR_DRAFT_forge-bridge-7.md`.
(Branch 2 and 3's PRs show branch 1's commits too until branch 1 is merged; or set their base to branch 1.)

## Option B: from the patches

On an up-to-date `main`:

```
git checkout -b claude/firedrill-audit-2026-12-15
git am path/to/patches/audit/*.patch
git checkout -b claude/firedrill-forge-bridge-7
git am path/to/patches/forge-bridge-7/*.patch
git checkout -b claude/firedrill-admin-guard claude/firedrill-audit-2026-12-15
git am path/to/patches/admin-guard/*.patch
```

Then push as in option A. After checking out branch 2, run `npm ci` and `npm ci --prefix static/main-ui` (the lockfiles changed).

## Option C: from the FireDrill folder

`FireDrill/` is the full repo with its `.git` and all three branches, checked out on branch 2, with no `node_modules` or build output. `cd FireDrill`, then push as in option A. Its `origin` points to the public GitHub URL.

## If main has moved

`git rebase --onto origin/main 167b86f claude/firedrill-audit-2026-12-15`, then
`git rebase --onto claude/firedrill-audit-2026-12-15 41e1962 claude/firedrill-forge-bridge-7` (same for branch 3).
Run `npm test` on both editions (`npm run build:judge`, then `build:marketplace`) before you push. Never force-push to `main`.

## After pushing

Teammates: `git pull`, check out the branch they're reviewing, open their agent in the repo and run `/pickup`.
HANDOFF.md section 5 has the next steps and who owns each.
