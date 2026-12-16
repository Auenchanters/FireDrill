#!/usr/bin/env node
// Generates default judge edition files only when missing (e.g. fresh clone or CI).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const file = 'src/services/edition.generated.ts';
const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
if (!current.includes('function requestPageSearch(') || !existsSync('manifest.yml')) {
  const edition = current.includes('IS_JUDGE_EDITION = false') ? 'marketplace' : 'judge';
  execFileSync(
    process.execPath,
    ['scripts/build-manifest.mjs', `--edition=${edition}`],
    { stdio: 'inherit' },
  );
}
