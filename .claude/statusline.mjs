#!/usr/bin/env node
// Project status line: shows 5-hour / weekly / context usage and records the rate limits
// to .claude/usage.json (gitignored) so the usage-guard hook can trigger the handoff.
import { writeFileSync } from 'node:fs';
import { handoffMessage } from './hooks/usage-guard.mjs';

let raw = '';
process.stdin.on('data', (c) => (raw += c)).on('end', () => {
  let d = {};
  try { d = JSON.parse(raw); } catch { /* print a bare line below */ }
  const rl = d.rate_limits; // present only for claude.ai subscribers, after the first API response
  if (rl) {
    try { writeFileSync(new URL('./usage.json', import.meta.url), JSON.stringify(rl)); } catch { /* read-only disk: skip */ }
  }
  const pct = (v) => (typeof v === 'number' ? `${Math.round(v)}%` : '-');
  const line = [
    'FireDrill',
    d.model?.display_name,
    `5h ${pct(rl?.five_hour?.used_percentage)}`,
    `7d ${pct(rl?.seven_day?.used_percentage)}`,
    `ctx ${pct(d.context_window?.used_percentage)}`,
  ].filter(Boolean).join(' | ');
  console.log(handoffMessage(rl) ? `${line} | HAND OFF NOW (/handoff)` : line);
});
