# Security policy

FireDrill is an Atlassian Forge app. It runs entirely on Atlassian infrastructure, stores its data in Forge SQL,
makes no requests to non-Atlassian hosts and does not call Forge LLMs.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's
[private vulnerability reporting](https://github.com/Auenchanters/FireDrill/security/advisories/new) for this
repository. Include the edition (Judge or Marketplace), steps to reproduce and the impact you observed. We aim to
acknowledge reports within 72 hours.

## Scope and design commitments

- Incident details and Teamwork Graph queries run **as the signed-in user**, so FireDrill returns only what that
  user can already see in Jira and Confluence. Teamwork Graph is never queried from triggers.
- The MCP server exposes **only read-only** tools. Writing a drill is available to the Rovo agent alone, and
  AI-written drills are validated and saved as drafts until a person publishes them.
- The only write to Jira is one Live Mode comment on a newly created incident issue.
- Scopes are listed in [`manifest.template.yml`](manifest.template.yml); the Marketplace edition removes every
  Confluence scope.
- Never commit tokens or `.env` files. Forge App IDs are identifiers, not secrets.

What data FireDrill stores is described in the [privacy policy](https://auenchanters.github.io/FireDrill/privacy.html).
