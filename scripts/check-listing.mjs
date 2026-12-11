#!/usr/bin/env node
// FD-055: check every copy block in docs/LISTING.md against its Marketplace field limit.
// A block is a fenced code block whose nearest preceding label contains "(<=N)" as "(≤N)".
// Usage: node scripts/check-listing.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'docs', 'LISTING.md');
const lines = readFileSync(file, 'utf8').split(/\r?\n/);

const blocks = [];
let label = null;
let limit = null;
let fence = null;
let body = [];

for (const line of lines) {
  if (fence !== null) {
    if (line.trimEnd() === fence) {
      if (limit !== null) blocks.push({ label, limit, text: body.join('\n').trim() });
      fence = null;
      label = null;
      limit = null;
      body = [];
    } else {
      body.push(line);
    }
    continue;
  }

  const fenceMatch = /^\s*(```+)\s*\w*\s*$/.exec(line);
  if (fenceMatch) {
    fence = fenceMatch[1];
    body = [];
    continue;
  }

  const limitMatch = /\(≤\s*(\d+)\)/.exec(line);
  if (limitMatch) {
    label = line.replace(/[#*`]/g, '').trim();
    limit = Number(limitMatch[1]);
  }
}

if (blocks.length === 0) {
  console.error('check-listing: no labelled copy blocks found in docs/LISTING.md');
  process.exit(1);
}

const pad = Math.max(...blocks.map((b) => b.label.length));
let failed = 0;

for (const b of blocks) {
  const over = b.text.length > b.limit;
  if (over) failed += 1;
  console.log(
    `${over ? 'FAIL' : 'ok  '}  ${b.label.padEnd(pad)}  ${String(b.text.length).padStart(4)} / ${b.limit}`,
  );
}

console.log(`\n${blocks.length} blocks checked, ${failed} over limit.`);
process.exit(failed === 0 ? 0 : 1);
