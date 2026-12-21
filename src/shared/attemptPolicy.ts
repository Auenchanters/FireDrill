// Rate limit and retention rules for stored drill attempts. Pure: no @forge/* imports.
//
// Every finished, published drill play writes one row. Without limits a signed-in
// user (or a script holding their session) can replay a short drill path in a loop
// and grow the attempts table without bound. These rules cap the write rate per
// account and the rows kept per account and drill, without ever losing what
// Readiness needs: the newest attempts and the best score inside its window.

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** Rolling window for the per-account write cap. */
export const ATTEMPT_RATE_WINDOW_MS = 10 * MINUTE_MS;
/** Stored attempts allowed per account per window. A real play takes minutes; 30 in 10 minutes is scripted. */
export const MAX_ATTEMPTS_PER_WINDOW = 30;
/** Newest attempts kept per account and drill. */
export const MAX_ATTEMPTS_PER_DRILL = 50;
/** Attempts older than this are deleted. Readiness reads 90 days; analytics trends read a year. */
export const ATTEMPT_RETENTION_DAYS = 365;
/** Readiness window: the best score inside it is always kept. Mirrors shared/readiness.ts. */
const READINESS_WINDOW_DAYS = 90;

export interface StoredAttemptRef {
  attemptId: string;
  drillId: string;
  score: number;
  completedAt: string;
}

/** Start of the rate window ending at `now`, as the ISO text stored in completed_at. */
export function rateWindowStart(now: Date): string {
  return new Date(now.getTime() - ATTEMPT_RATE_WINDOW_MS).toISOString();
}

/** Oldest completed_at that retention keeps, as ISO text. */
export function retentionCutoff(now: Date, days: number = ATTEMPT_RETENTION_DAYS): string {
  return new Date(now.getTime() - days * DAY_MS).toISOString();
}

/** True when the account already stored the maximum attempts inside the current window. */
export function isRateLimited(attemptsInWindow: number, max: number = MAX_ATTEMPTS_PER_WINDOW): boolean {
  return Number.isFinite(attemptsInWindow) && attemptsInWindow >= max;
}

function timeOf(ref: StoredAttemptRef): number {
  const t = Date.parse(ref.completedAt);
  return Number.isNaN(t) ? 0 : t;
}

/**
 * Attempt IDs to delete from one account's stored attempts. Per drill it keeps the
 * newest `maxPerDrill` rows plus the best-scoring row inside the readiness window
 * (newest wins a tie), and drops every row older than the retention cutoff.
 * Sample-data rows (`demo-` IDs) are never pruned here: Clear sample data owns them.
 */
export function attemptsToPrune(
  refs: readonly StoredAttemptRef[],
  now: Date,
  opts: { maxPerDrill?: number; retentionDays?: number } = {},
): string[] {
  const maxPerDrill = Math.max(1, Math.floor(opts.maxPerDrill ?? MAX_ATTEMPTS_PER_DRILL));
  const cutoffMs = now.getTime() - (opts.retentionDays ?? ATTEMPT_RETENTION_DAYS) * DAY_MS;
  const readinessMs = now.getTime() - READINESS_WINDOW_DAYS * DAY_MS;

  const byDrill = new Map<string, StoredAttemptRef[]>();
  for (const ref of refs) {
    if (ref.attemptId.startsWith('demo-')) continue;
    const list = byDrill.get(ref.drillId);
    if (list) list.push(ref);
    else byDrill.set(ref.drillId, [ref]);
  }

  const prune: string[] = [];
  for (const list of byDrill.values()) {
    const newestFirst = [...list].sort((a, b) => timeOf(b) - timeOf(a));
    const keep = new Set(newestFirst.slice(0, maxPerDrill).map((r) => r.attemptId));
    let best: StoredAttemptRef | undefined;
    for (const ref of newestFirst) {
      if (timeOf(ref) < readinessMs) break;
      if (!best || ref.score > best.score) best = ref;
    }
    if (best) keep.add(best.attemptId);
    for (const ref of newestFirst) {
      if (timeOf(ref) < cutoffMs || !keep.has(ref.attemptId)) prune.push(ref.attemptId);
    }
  }
  return prune;
}
