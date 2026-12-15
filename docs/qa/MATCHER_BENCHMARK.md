# Matcher benchmark

`test/shared/matcher-benchmark.test.ts` runs with `npm test` and fails the build if the numbers drop below
the floors in that file. Print the numbers with:

```bash
npx vitest run test/shared/matcher-benchmark.test.ts --silent=false
```

## What it measures

- **19 realistic queries**, written the way an error arrives (raw log lines with timestamps and UUIDs, alerts,
  a sentence in chat), not copied from the incident text. 4 to 5 per demo incident.
- **10 unrelated alerts** (printer, disk, DNS, crash, ...) that must stay below 30, so the issue panel and MCP
  never show them.
- **6 new outages on a known service** that are not repeats (a payment provider 503 on `checkout-api`, a SAML loop
  on `auth-service`, ...). The issue's component alone adds 30 points, so these test whether Live Mode would post
  the wrong trap and fix.
- The same queries with **100 unrelated incidents** added (the Jira search reads at most 100), and speed over 1,004.

## Results, 15 Dec 2026 (Aayush / Claude Code)

| Memory | Top-1 | MRR | False matches ≥ 30 |
|---|---|---|---|
| 4 demo incidents | 19/19 (100%) | 1.00 | 0/10 |
| 4 demo + 100 unrelated | 19/19 (100%) | 1.00 | 0/10 |

Live Mode posts only when the top score reaches the Settings threshold (default 60, range 40 to 90). Share of the 19
queries that would get a comment when the new issue has the matching component, and wrong comments among the 16
negatives:

| Threshold | Reach (4 incidents) | Reach (104) | Wrong comments |
|---|---|---|---|
| 40 | 95% | 100% | 2 |
| 45 | 95% | 95% | 1-2 |
| 50 | 89% | 95% | **0** |
| 55 | 68% | 74% | 0 |
| **60 (default)** | 37% | 42% | 0 |

Speed: about 30 to 40 ms per query over 1,004 incidents on a laptop (the panel and trigger read at most 100).

## What it means

- Ranking is not the weak point: the right incident is first for every query, with or without noise.
- At the default of 60, Live Mode stays silent on most short or paraphrased reports. It comments reliably when
  the new issue repeats the incident's own terms, as in the judge walkthrough (INC-204 at 86%).
- **50 looks like the better default:** it reaches about 9 in 10 repeats with no wrong comment in this set.
  The default comes from BLUEPRINT section 10, so the team decides; admins can already set 50 in Settings.
- The set is small and written by us. Re-run it with real incident text when the team has some.
