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
- **6 new outages on a known service**. A shared component alone must never surface a fix.
  These count in both the panel and automatic-comment false positive rates.
- The same queries with **100 unrelated incidents** added (the Jira search reads at most 100), and speed over 1,004.

## Results for FD-060

| Corpus | First result correct | Panel false positives at 30 | Correct matches at 60 with component | False comments at 60 |
|---|---:|---:|---:|---:|
| 4 demo incidents | 19/19 | 0/16 | 17/19 | 0/16 |
| 104 incidents | 19/19 | 0/16 | 17/19 | 0/16 |

The trigger excludes samples. The table evaluates the matcher on sample texts, using the configured
threshold to estimate potential comments. It does not measure production traffic.

| Threshold | Reach with 4 incidents | Reach with 104 incidents | Wrong comments |
|---|---:|---:|---:|
| 40 | 100% | 100% | 0 |
| 45 | 100% | 100% | 0 |
| 50 | 100% | 100% | 0 |
| 55 | 95% | 100% | 0 |
| 60 (default) | 89% | 89% | 0 |

The second set comes from the December audit. On 11 harder paraphrases and typos, 10 ranked
the intended incident first and 6 cleared 60. The old threshold produced no correct comments for
that set. A cache connection pool report still ranks the wrong incident first. The set informed
development, so the results show regression coverage and cannot estimate real user accuracy.

The speed test warms up once and averages 20 queries over 1,004 incidents. It retains the 250 ms
limit. Run the command above for a fresh measurement on the target machine.
