FireDrill clean build with team handoff, 15 Dec 2026, 6:11 PM IST. main is still at 167b86f.

Start with HANDOFF.md (where things stand, next steps, who owns each), then HOW_TO_PUSH.md.
MD_FILES.md lists every Markdown file in the repo and what it's for.

HANDOFF.md                      Copy of the repo's new HANDOFF.md
HOW_TO_PUSH.md                  Three ways to get the branches into GitHub, in merge order
MD_FILES.md                     Index of the repo's Markdown files
FORGE_CHECKS.md                 Forge checks done here, and the ones that need an Atlassian login
UPGRADE_NOTES.md                @forge/bridge 7.5 and how every npm warning was cleared
AUDIT.md                        Full audit report
PR_DRAFT.md                     Draft PR text for branch 1 (audit)
PR_DRAFT_forge-bridge-7.md      Draft PR text for branch 2 (bridge 7.5 + zero warnings)
PULLED_AT.md                    Exact pull point of main
FireDrill/                      Full repo with .git and all three branches (no node_modules), on claude/firedrill-forge-bridge-7
build/judge/                    Built UI (main-ui-dist), manifest.yml and edition.generated.ts, judge edition (from branch 2)
build/marketplace/              Same for the marketplace edition (the UI build is identical)
firedrill-all-branches.bundle   Git bundle with all three branches
patches/audit/                  9 patches, apply on main (167b86f)
patches/forge-bridge-7/         2 patches, apply on branch 1
patches/admin-guard/            1 patch, apply on branch 1
