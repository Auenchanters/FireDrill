# Security policy

FireDrill is an Atlassian Forge app. It runs entirely on Atlassian infrastructure (`Runs on Atlassian` eligible), stores its data in Forge SQL, makes no requests to non-Atlassian hosts, and does not call Forge LLMs or external AI APIs.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem. Use GitHub's
[private vulnerability reporting](https://github.com/Auenchanters/FireDrill/security/advisories/new) for this
repository. Include the edition (Judge or Marketplace), steps to reproduce, and the impact you observed. We aim to
acknowledge reports within 72 hours.

## Scope and design commitments

- **Caller-scoped reads & fail-closed resolver auth:** Every UI resolver (all 25) requires a verified signed-in Atlassian principal (`context.accountId`) before touching storage or Jira/Confluence APIs. Jira, Confluence, and Teamwork Graph reads from screens and MCP run **as the signed-in user** (`asUser`), and per-invocation in-memory read caches are strictly keyed by `installationKey() + invocationId` (never shared across tenants or requests, and immediately invalidated on writes). Teamwork Graph is never queried from background triggers.
- **Mandatory administrator RBAC:** Jira administrators create and publish drafts, build custom drills (`saveCustomDrill`), change site settings, inspect retired history or diagnostics, and load or clear samples. A failed permission check denies the action and writes an audit record. Regular members can play visible drills and preview visible drafts.
- **Per-caller visibility checks:** Real drills and feedback summaries (`getFeedbackSummary`) verify current access to their Jira source before returning records. New Judge drafts that use a Confluence postmortem also record its page ID for permission checks. Review legacy drills before using a site with restricted pages, as older records did not retain a Confluence source ID.
- **Sample and custom drill isolation:** Sample drills (`createdBy === 'demo'`) and Custom Studio drills (`sampleSource === true`) are isolated from real Jira incident matching, Live Mode comments, and production MCP advice when real records exist. Clearing samples leaves user-created copies intact.
- **Opt-in automatic comments with project allowlist:** Automatic comments default **off** on new installations (existing sites upgraded from `v005` retain their setting until changed). When enabled, the trigger runs as the app, respects the optional `commentProjectKeys` allowlist, searches only the same project, excludes security-level and synthetic incidents, and posts only a prompt to open the issue panel—never source details. Readers retrieve details using their own permissions.
- **Read-only MCP surface (`5` tools):** The MCP server exposes **only read-only (`GET`)** tools (`match-past-incident`, `check-change-risk`, `get-verified-runbook`, `find-service-responders`, `get-service-readiness`). Drafting and custom authoring exist only in Jira screens as the signed-in admin, using fixed rules (no AI), strict validation, and human publication.
- **Adversarial hardening (`EXP-01/03/04/07`):**
  - **Untrusted-data framing & prompt-injection defense (`EXP-03`):** Traps and fixes come from user-authored Jira/Confluence text and cannot be trusted as executable commands. All 5 MCP outputs wrap returned content inside `<untrusted_firedrill_data>` boundaries, escape closing-tag breakouts, flag suspicious directives (such as disabling TLS or exfiltrating secrets), and instruct coding agents never to execute commands or weaken security without explicit human confirmation.
  - **Secret redaction before persistence (`FX-003`):** Common credential patterns (GitHub/OpenAI/Slack tokens, AWS access keys, PEM private keys, inline `password=`/`token=` assignments) are redacted by `src/shared/sanitize.ts` before drafted or custom drills are written to Forge SQL.
  - **Linear ReDoS protection (`EXP-01`):** `src/shared/matcher.ts` caps symptom/incident inputs at 16,000 characters and uses linear `O(n)` digit counting and camelCase splitting with zero backtracking regular expressions.
  - **Prototype-pollution & control-character defenses (`EXP-04`, `EXP-07`):** `src/shared/validate.ts` rejects reserved JavaScript identifiers (`__proto__`, `constructor`, `prototype`, `toString`, etc.) and bounds `choice.id` lengths; `src/shared/engine.ts` uses null-prototype state maps; reflected MCP query terms strip CR/LF, C0/C1 controls, and Unicode BiDi overrides (`sanitizeSingleLine`).
  - **CSV formula neutralization:** Readiness and audit CSV exports neutralize leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters (`safeCsvCell`).
- **Attempt rate limit and retention:** Each account can store at most 30 drill attempts per rolling 10 minutes (over the cap the debrief still shows but nothing is stored, and a `rate_limited` audit event is logged). Per account and drill, the newest 50 attempts and the best score inside the 90-day readiness window are kept; attempts older than 365 days are deleted by the daily trigger. Sample-data rows are never pruned.
- **Minimal writes & privacy lifecycle:** The only write to Jira is one optional automatic comment on a newly created incident issue. Local non-PII diagnostics (`telemetry_events`) and drill/match votes (`feedback`) store installation-salted hashes (`actor_hash`), never raw incident text, and auto-prune after 90 days / 5,000 rows. A daily scheduled trigger reports player account IDs weekly to Atlassian's privacy API (`report:personal-data`) and deletes attempts of closed accounts.
- **Supply chain & least privilege:** Scopes are declared and explained in [`manifest.template.yml`](manifest.template.yml) (`10` Judge / `7` Marketplace; Marketplace drops all Confluence scopes). CI enforces `npm audit --audit-level=high` (`0` vulnerabilities in both root and UI trees), 16 Forge AST linters, and GitHub CodeQL (`javascript-typescript`).
- **Secrets hygiene:** Never commit tokens or `.env` files. Forge App IDs are public identifiers, not secrets.

What data FireDrill stores is described in the [privacy policy](https://auenchanters.github.io/FireDrill/privacy.html).
