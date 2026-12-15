# Security policy

FireDrill is an Atlassian Forge app. It runs entirely on Atlassian infrastructure, stores its data in Forge SQL,
makes no requests to non-Atlassian hosts and does not call Forge LLMs.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's
[private vulnerability reporting](https://github.com/Auenchanters/FireDrill/security/advisories/new) for this
repository. Include the edition (Judge or Marketplace), steps to reproduce and the impact you observed. We aim to
acknowledge reports within 72 hours.

## Scope and design commitments

- Jira, Confluence and Teamwork Graph reads from screens and MCP run **as the signed-in user**. Teamwork
  Graph is never queried from triggers.
- Two things reach further than one user's Jira access. **Drills**, including drafts, are shared with everyone who
  can open FireDrill on the site. **Live Mode** runs as the app and only names incidents from the new issue's own
  project, but it can still name one hidden by issue-level security. Review both before using FireDrill on a site
  with restricted projects.
- By default, any user who can open FireDrill can publish drafts, change its settings and load or clear demo data.
  A Jira admin can turn on **Admins only** in Settings so that only Jira admins (global "Administer Jira"
  permission, checked as the signed-in user) can do those four things. Drafting and playing stay open to everyone.
- The MCP server exposes **only read-only** tools. Drafting a drill is available only from the Jira screens
  (**Turn into drill**), as the signed-in user; drafts are built with fixed rules (no AI), validated, and saved as
  drafts until a person publishes them.
- Traps and fixes come from Jira issue text and published drills, so they are only as reliable as whoever wrote
  them. FireDrill does not check them. Confirm a suggested fix before you, or a coding agent, act on it.
- The only write to Jira is one Live Mode comment on a newly created incident issue.
- About once a week a scheduled job reports the account IDs of players to Atlassian's privacy API and deletes the
  attempts of closed accounts.
- Scopes are listed in [`manifest.template.yml`](manifest.template.yml); the Marketplace edition removes every
  Confluence scope.
- Never commit tokens or `.env` files. Forge App IDs are identifiers, not secrets.

What data FireDrill stores is described in the [privacy policy](https://auenchanters.github.io/FireDrill/privacy.html).
