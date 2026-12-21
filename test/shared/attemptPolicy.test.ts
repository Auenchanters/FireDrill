import { describe, expect, it } from 'vitest';
import {
  ATTEMPT_RETENTION_DAYS,
  MAX_ATTEMPTS_PER_DRILL,
  MAX_ATTEMPTS_PER_WINDOW,
  attemptsToPrune,
  isRateLimited,
  rateWindowStart,
  retentionCutoff,
  type StoredAttemptRef,
} from '../../src/shared/attemptPolicy';

const now = new Date('2026-12-20T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;
const ref = (id: string, minutesAgo: number, score = 50, drillId = 'DRILL-101'): StoredAttemptRef => ({
  attemptId: id,
  drillId,
  score,
  completedAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
});

describe('attempt rate limit', () => {
  it('allows writes below the cap and refuses at the cap', () => {
    expect(isRateLimited(0)).toBe(false);
    expect(isRateLimited(MAX_ATTEMPTS_PER_WINDOW - 1)).toBe(false);
    expect(isRateLimited(MAX_ATTEMPTS_PER_WINDOW)).toBe(true);
    expect(isRateLimited(MAX_ATTEMPTS_PER_WINDOW + 50)).toBe(true);
  });

  it('treats a non-numeric count as not limited rather than locking everyone out', () => {
    expect(isRateLimited(Number.NaN)).toBe(false);
  });

  it('computes ISO window and retention boundaries that sort with stored completed_at text', () => {
    expect(rateWindowStart(now)).toBe('2026-12-20T11:50:00.000Z');
    expect(retentionCutoff(now)).toBe(new Date(now.getTime() - ATTEMPT_RETENTION_DAYS * DAY).toISOString());
  });
});

describe('attempt retention', () => {
  it('keeps everything under the per-drill cap', () => {
    const refs = Array.from({ length: 10 }, (_, i) => ref(`a${i}`, i));
    expect(attemptsToPrune(refs, now)).toEqual([]);
  });

  it('prunes the oldest rows past the per-drill cap', () => {
    const refs = Array.from({ length: MAX_ATTEMPTS_PER_DRILL + 5 }, (_, i) => ref(`a${i}`, i));
    const pruned = attemptsToPrune(refs, now);
    expect(pruned).toHaveLength(5);
    expect(pruned).toEqual(['a50', 'a51', 'a52', 'a53', 'a54']);
  });

  it('always keeps the best score inside the readiness window, even when it is old', () => {
    const refs = [ref('best', 60 * 24 * 30, 100), ...Array.from({ length: 5 }, (_, i) => ref(`r${i}`, i, 40))];
    expect(attemptsToPrune(refs, now, { maxPerDrill: 2 })).toEqual(['r2', 'r3', 'r4']);
  });

  it('does not keep a best score that fell out of the readiness window', () => {
    const refs = [ref('old-best', 60 * 24 * 120, 100), ref('n1', 1, 10), ref('n2', 2, 10)];
    expect(attemptsToPrune(refs, now, { maxPerDrill: 2 })).toEqual(['old-best']);
  });

  it('drops rows older than retention even when under the cap', () => {
    const refs = [ref('ancient', 60 * 24 * (ATTEMPT_RETENTION_DAYS + 1), 100), ref('fresh', 1, 10)];
    expect(attemptsToPrune(refs, now)).toEqual(['ancient']);
  });

  it('applies the cap per drill, never across drills, and never prunes sample rows', () => {
    const refs = [
      ...Array.from({ length: 3 }, (_, i) => ref(`x${i}`, i, 50, 'DRILL-101')),
      ...Array.from({ length: 3 }, (_, i) => ref(`y${i}`, i, 50, 'DRILL-102')),
      ref('demo-1', 60 * 24 * (ATTEMPT_RETENTION_DAYS + 10), 10),
    ];
    expect(attemptsToPrune(refs, now, { maxPerDrill: 2 }).sort()).toEqual(['x2', 'y2']);
  });
});
