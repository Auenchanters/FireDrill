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
- Jira administrators create and publish drafts, change site settings and load or clear samples.
  A failed permission check denies the action. Other users can play visible drills and preview visible drafts.
- Real drills require current access to their Jira source. New Judge drafts that use a Confluence
  postmortem also record its page ID for permission checks. Review legacy drills before using a site
  with restricted pages. Older records did not retain a Confluence source ID.
- Sample drills and copies made from synthetic data can be shared across the site. Clearing the samples
  leaves user-created copies intact. Use synthetic data on a developer site for judging.
- Automatic comments are off on new installations. Existing sites retain their previous behavior until a Jira administrator disables comments. When enabled, the trigger runs as the app. It searches the same project, excludes security-level and synthetic incidents,
  and posts only a prompt to open the panel. Readers retrieve details using their own permissions.
- The MCP server exposes **only read-only** tools. Drafting a drill is available only from the Jira screens
  (**Create draft**), as the signed-in user; drafts are built with fixed rules (no AI), validated, and saved as
  drafts until a person publishes them.
- Traps and fixes come from Jira issue text and published drills, so they are only as reliable as whoever wrote
  them. FireDrill does not check them. Confirm a suggested fix before you, or a coding agent, act on it.
- The only write to Jira is one optional automatic comment on a newly created incident issue.
- About once a week a scheduled job reports the account IDs of players to Atlassian's privacy API and deletes the
  attempts of closed accounts.
- Scopes are listed in [`manifest.template.yml`](manifest.template.yml); the Marketplace edition removes every
  Confluence scope.
- Never commit tokens or `.env` files. Forge App IDs are identifiers, not secrets.

What data FireDrill stores is described in the [privacy policy](https://auenchanters.github.io/FireDrill/privacy.html).
