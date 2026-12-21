import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  countAttemptsSince: vi.fn(),
  deleteAttemptsByIds: vi.fn(),
  insertAttemptOnce: vi.fn(),
  listAttemptRefs: vi.fn(),
}));
const logger = vi.hoisted(() => ({ logEvent: vi.fn(async () => {}) }));
vi.mock('../../src/services/db', () => db);
vi.mock('../../src/services/logger', () => logger);

import { recordAttempt } from '../../src/services/attempts';
import { MAX_ATTEMPTS_PER_WINDOW } from '../../src/shared/attemptPolicy';
import type { DrillAttempt } from '../../src/shared/types';

const now = new Date('2026-12-20T12:00:00.000Z');
const attempt: DrillAttempt = {
  attemptId: 'att-1', drillId: 'DRILL-101', accountId: 'acc-1', path: ['c1a'],
  simulatedMttrMinutes: 12, score: 90, band: 'ready', mistakesMade: [],
  completedAt: now.toISOString(),
};

describe('recordAttempt (rate limit + retention)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.countAttemptsSince.mockResolvedValue(0);
    db.insertAttemptOnce.mockResolvedValue(true);
    db.listAttemptRefs.mockResolvedValue([]);
  });

  it('stores an attempt under the cap and counts only the rolling window for that account', async () => {
    expect(await recordAttempt(attempt, now)).toBe('stored');
    expect(db.countAttemptsSince).toHaveBeenCalledWith('acc-1', '2026-12-20T11:50:00.000Z');
    expect(db.insertAttemptOnce).toHaveBeenCalledWith(attempt);
    expect(db.deleteAttemptsByIds).not.toHaveBeenCalled();
  });

  it('refuses the write at the cap, writes nothing and logs a rate_limited audit event', async () => {
    db.countAttemptsSince.mockResolvedValue(MAX_ATTEMPTS_PER_WINDOW);
    expect(await recordAttempt(attempt, now)).toBe('rate_limited');
    expect(db.insertAttemptOnce).not.toHaveBeenCalled();
    expect(logger.logEvent).toHaveBeenCalledWith(expect.objectContaining({
      action: 'finishAttempt', outcome: 'skipped', reasonCode: 'rate_limited', targetRef: 'DRILL-101',
    }));
  });

  it('prunes rows past the per-drill cap after a write', async () => {
    db.listAttemptRefs.mockResolvedValue(Array.from({ length: 52 }, (_, i) => ({
      attemptId: `a${i}`, drillId: 'DRILL-101', score: 10,
      completedAt: new Date(now.getTime() - i * 60_000).toISOString(),
    })));
    expect(await recordAttempt(attempt, now)).toBe('stored');
    expect(db.deleteAttemptsByIds).toHaveBeenCalledWith(['a50', 'a51']);
  });

  it('does not prune after a duplicate retry', async () => {
    db.insertAttemptOnce.mockResolvedValue(false);
    expect(await recordAttempt(attempt, now)).toBe('duplicate');
    expect(db.listAttemptRefs).not.toHaveBeenCalled();
  });

  it('keeps the stored attempt when pruning fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    db.listAttemptRefs.mockRejectedValue(new Error('db down'));
    expect(await recordAttempt(attempt, now)).toBe('stored');
  });

  it('surfaces a failed insert instead of reporting success', async () => {
    db.insertAttemptOnce.mockRejectedValue(new Error('write failed'));
    await expect(recordAttempt(attempt, now)).rejects.toThrow('write failed');
  });
});
