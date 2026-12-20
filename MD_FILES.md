# Markdown files in the FireDrill repo, and what each is for

Read in this order when you pick up: HANDOFF.md → docs/STATUS.md → AGENTS.md → docs/BLUEPRINT.md (section 0).

## Relay and handoff (how the team passes the work on)
| File | What it's for | Changed today |
|---|---|---|
| `HANDOFF.md` | The baton: where things stand, the exact next steps and who owns them. Rewritten at every handoff, max 150 lines. | Rewritten (all 3 branches) |
| `docs/STATUS.md` | Ticket board, one row per FD-### ticket: owner, status, notes. | FD-059 and FD-050 rows |
| `AGENTS.md` | Rules for every coding agent, plus the Pickup and Handoff protocols and the `HANDOFF.md` template. | No |
| `CLAUDE.md` | Claude Code entry point: loads AGENTS.md and HANDOFF.md; explains the usage guard. | No |
| `CONTRIBUTING.md` | Entry point for a teammate joining the relay: setup, scripts, how handoffs work. | No |
| `.claude/skills/pickup/SKILL.md` | `/pickup` in Claude Code: runs the Pickup protocol. | No |
| `.claude/skills/handoff/SKILL.md` | `/handoff` in Claude Code: runs the Handoff protocol. | No |
| `docs/APPROVALS.md` | Pointer only: says approvals live in HANDOFF.md section 7 (that section is "Waiting on a human"). | No |

## Today's work
| File | What it's for | Changed today |
|---|---|---|
| `PULLED_AT.md` | Exact commit and time `main` was pulled for the audit. | Added (branch 1) |
| `docs/AUDIT-2026-12-15.md` | Audit report: findings H1–T1, fixes, evidence, the bridge upgrade and the overrides (M3). | Added (branch 1), M3 extended (branch 2) |

## Product and design
| File | What it's for |
|---|---|
| `docs/BLUEPRINT.md` | Master design: what to build, contracts, tickets (section 23), verified Forge facts V1–V15 (section 30). |
| `README.md` | Public project page (test count 276 on branches 1–2, 280 on branch 3). |
| `SECURITY.md` | Security policy and data handling (Admins only text on branch 3). |
| `docs/MCP.md` | How to connect an MCP client and verify the four read-only tools. |
| `docs/GRAPH_NOTES.md` | Teamwork Graph responder check notes (FD-004 / FD-023). |
| `docs/SETUP_NOTES.md` | Preparing a fresh Atlassian site to test every feature (V13); section 3 is where the MCP-without-Rovo result goes. |

## QA
| File | What it's for |
|---|---|
| `docs/qa/UI_SMOKE.md` | Local preview UI smoke test with Playwright (`scripts/ui-smoke.mjs`). |
| `docs/qa/INCIDENT_ACCESS.md` | Two-user Jira visibility and simultaneous-save checks (FD-025 / FD-033, Satwik). |

## Submission
| File | What it's for |
|---|---|
| `docs/DEVPOST.md` | Devpost form text (FD-008), remaining TODOs. |
| `docs/LISTING.md` | Marketplace listing copy (FD-055), checked by `scripts/check-listing.mjs`. |
| `docs/IMPACT.md` | Sourced numbers for the pitch (FD-058). |
| `docs/VIDEO.md` | Demo video shooting script (FD-056). |

## Files in this zip (outside the repo)
| File | What it's for |
|---|---|
| `HOW_TO_PUSH.md` | Getting the 3 branches into GitHub. |
| `HANDOFF.md` | Copy of the repo's new HANDOFF.md, to read without unzipping the repo. |
| `FORGE_CHECKS.md` | Forge checks done here, and the commands that need an Atlassian login. |
| `UPGRADE_NOTES.md` | The `@forge/bridge` 7.5 upgrade and how every npm warning was cleared. |
| `AUDIT.md` | Copy of the audit report (branch 2 version, the most complete). |
| `PR_DRAFT.md`, `PR_DRAFT_forge-bridge-7.md` | Draft PR texts for branches 1 and 2. |
| `PULLED_AT.md` | Copy of the pull point. |
