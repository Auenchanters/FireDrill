#!/usr/bin/env node
// Keeps HANDOFF.md section 10 ("Commit log") in step with main.
// Usage: node scripts/update-handoff.mjs <before-sha> <after-sha> [test-result]
// Writes HANDOFF.md in place and prints a short summary for the commit comment to stdout.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [before, after, testResult = 'not run'] = process.argv.slice(2);
const FILE = 'HANDOFF.md';
const START = '<!-- HANDOFF-BOT:START -->';
const END = '<!-- HANDOFF-BOT:END -->';
const KEEP = 40; // newest entries kept in the log
const BOT_TAG = '[handoff-bot]';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const zero = /^0+$/;

// Commits in this push, oldest first, skipping the bot's own commits.
const range = !before || zero.test(before) ? [after, '-n', '20'] : [`${before}..${after}`];
const shas = git('rev-list', '--reverse', '--no-merges', ...range).split('\n').filter(Boolean);

const ist = (iso) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });

const entries = [];
for (const sha of shas) {
  const [short, author, date, subject] = git('show', '-s', '--format=%h%x1f%an%x1f%aI%x1f%s', sha).split('\x1f');
  if (subject.includes(BOT_TAG)) continue;
  const files = git('show', '--name-only', '--format=', sha).split('\n').filter(Boolean);
  const areas = [...new Set(files.map((f) => (f.includes('/') ? f.split('/').slice(0, 2).join('/') : f)))].slice(0, 6);
  const more = files.length > 0 && areas.length < new Set(files.map((f) => f.split('/')[0])).size ? ' …' : '';
  entries.push(`- \`${short}\` · ${ist(date)} IST · ${author} · ${subject.replace(/\|/g, '/')} · ${files.length} file(s): ${areas.map((a) => `\`${a}\``).join(', ')}${more}`);
}

if (entries.length === 0) {
  console.log('No new commits to log.');
  process.exit(0);
}

let text = readFileSync(FILE, 'utf8');
const header = `## 10. Commit log (auto-updated on every push to main; newest first)\nDon't edit between the markers by hand; the handoff bot rewrites it. Last run: tests ${testResult}.\n`;
let old = [];
if (text.includes(START) && text.includes(END)) {
  const body = text.slice(text.indexOf(START) + START.length, text.indexOf(END));
  old = body.split('\n').filter((l) => l.startsWith('- `'));
  const blockStart = text.lastIndexOf('## 10. Commit log', text.indexOf(START));
  text = text.slice(0, blockStart === -1 ? text.indexOf(START) : blockStart) + text.slice(text.indexOf(END) + END.length).replace(/^\n+/, '');
}
const seen = new Set();
const all = [...entries.reverse(), ...old].filter((l) => {
  const k = l.slice(0, 14);
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
}).slice(0, KEEP);

text = text.replace(/\s*$/, '\n\n') + header + START + '\n' + all.join('\n') + '\n' + END + '\n';
writeFileSync(FILE, text);

console.log(`Logged ${entries.length} commit(s) in HANDOFF.md section 10. Tests: ${testResult}.`);
