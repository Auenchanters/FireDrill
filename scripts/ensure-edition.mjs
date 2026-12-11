#!/usr/bin/env node
// Generates default judge edition files only when missing (e.g. fresh clone or CI).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (!existsSync('src/services/edition.generated.ts')) {
  execFileSync(
    process.execPath,
    ['scripts/build-manifest.mjs', '--edition=judge'],
    { stdio: 'inherit' },
  );
}
