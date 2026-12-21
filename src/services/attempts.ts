// Stores finished drill attempts behind a per-account rate limit and a retention policy.
import {
  attemptsToPrune,
  isRateLimited,
  rateWindowStart,
} from '../shared/attemptPolicy';
import type { DrillAttempt } from '../shared/types';
import {
  countAttemptsSince,
  deleteAttemptsByIds,
  insertAttemptOnce,
  listAttemptRefs,
} from './db';
import { logEvent } from './logger';

export type RecordOutcome = 'stored' | 'duplicate' | 'rate_limited';

/**
 * Writes one attempt unless the account already stored the maximum for the rate
 * window. A refused write still lets the caller return the debrief: the player keeps
 * their score on screen, the table just does not grow. After a write, older rows for
 * the same account and drill are pruned (best recent score always kept). Pruning is
 * best effort and never fails the write.
 */
export async function recordAttempt(attempt: DrillAttempt, now: Date = new Date()): Promise<RecordOutcome> {
  const recent = await countAttemptsSince(attempt.accountId, rateWindowStart(now));
  if (isRateLimited(recent)) {
    await logEvent({
      kind: 'audit',
      action: 'finishAttempt',
      outcome: 'skipped',
      accountId: attempt.accountId,
      targetRef: attempt.drillId,
      reasonCode: 'rate_limited',
    }).catch(() => {});
    return 'rate_limited';
  }

  const inserted = await insertAttemptOnce(attempt);
  if (!inserted) return 'duplicate';

  try {
    const refs = await listAttemptRefs(attempt.accountId, attempt.drillId);
    const prune = attemptsToPrune(refs, now);
    if (prune.length > 0) await deleteAttemptsByIds(prune);
  } catch {
    console.warn('FireDrill: attempt retention pruning skipped.');
  }
  return 'stored';
}
