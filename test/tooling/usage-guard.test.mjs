// Team tooling: the usage guard must fire at the handoff threshold and ignore windows that already reset.
import { describe, expect, it } from 'vitest';
import { HANDOFF_AT, handoffMessage } from '../../.claude/hooks/usage-guard.mjs';

const now = 1_000_000;
const win = (used_percentage, resets_at = now + 3600) => ({ used_percentage, resets_at });

describe('usage guard', () => {
  it('stays quiet below the threshold or without data', () => {
    expect(handoffMessage(null, now)).toBeNull();
    expect(handoffMessage({ five_hour: win(HANDOFF_AT - 1), seven_day: win(40) }, now)).toBeNull();
  });

  it('fires on the 5-hour or the weekly window', () => {
    expect(handoffMessage({ five_hour: win(HANDOFF_AT) }, now)).toMatch(/5-hour limit at 95%/);
    expect(handoffMessage({ five_hour: win(10), seven_day: win(97.4) }, now)).toMatch(/weekly limit at 97%/);
  });

  it('ignores a window that has already reset', () => {
    expect(handoffMessage({ five_hour: win(99, now - 1) }, now)).toBeNull();
  });
});
