#!/usr/bin/env node
// Usage guard: tells Claude to run the handoff once the 5-hour or weekly limit passes HANDOFF_AT.
// Hooks don't receive usage numbers; the status line (.claude/statusline.mjs) records them to .claude/usage.json.
import { readFileSync } from 'node:fs';

export const HANDOFF_AT = 95; // percent; team decision, see AGENTS.md "Handoff"

/** Returns the handoff instruction, or null when no live window is at or past HANDOFF_AT. */
export function handoffMessage(rateLimits, nowSec = Date.now() / 1000) {
  const hot = [['5-hour', rateLimits?.five_hour], ['weekly', rateLimits?.seven_day]]
    .filter(([, w]) => w && w.resets_at > nowSec && w.used_percentage >= HANDOFF_AT);
  if (!hot.length) return null;
  const what = hot.map(([name, w]) => `${name} limit at ${Math.round(w.used_percentage)}%`).join(', ');
  return `USAGE GUARD: ${what} (team handoff threshold ${HANDOFF_AT}%). Start no new work. ` +
    'Run the handoff now: the /handoff skill, i.e. the "Handoff" protocol in AGENTS.md ' +
    '(save work, rewrite HANDOFF.md and docs/STATUS.md, npm test, commit, git pull --rebase, git push). ' +
    'Then tell the human the baton is ready for the next teammate.';
}

const event = process.argv[2];
if (event === 'UserPromptSubmit' || event === 'PostToolBatch') {
  let rateLimits = null;
  try {
    rateLimits = JSON.parse(readFileSync(new URL('../usage.json', import.meta.url), 'utf8'));
  } catch {
    // No status-line data (desktop app, API key, first prompt): nothing to check.
  }
  const msg = handoffMessage(rateLimits);
  if (msg) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: msg } }));
}
