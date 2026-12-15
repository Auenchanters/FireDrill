#!/usr/bin/env node
// Runs Forge CLI's own client-side linters (@forge/lint) on every source file, with no Atlassian login.
// Includes the scope check, which needs internet access to developer.atlassian.com. Exits 1 on any error.
//
//   npm run build:marketplace     # or build:judge: lints the generated manifest.yml
//   npm run ui:build              # the manifest points at static/main-ui/dist
//   node scripts/forge-lint-local.mjs
//
// Needs @forge/lint where Node can find it, e.g. `npm i -g @forge/lint` (6.4.2 is what Forge CLI 16.1.0 uses).
// Why not just `lint()`: it keeps only .ts files listed in tsconfig's "include", and ours lists folders
// ("src", "test"), so it skips every TypeScript file and checks the manifest alone. This calls the same
// linters on each file directly. `forge lint` itself may skip the files the same way.
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

function load(name) {
  for (const from of [import.meta.url, join(process.cwd(), 'noop.js'), join(process.execPath, '../../lib/node_modules/noop.js'), join(process.execPath, '../node_modules/noop.js')]) {
    try {
      const require = createRequire(from);
      return { mod: require(require.resolve(name)), require };
    } catch {
      // try the next place
    }
  }
  throw new Error(`${name} not found. Install it with: npm i -g ${name}`);
}

const { mod: forgeLint, require } = load('@forge/lint');
const { getClientSideLintersOnly, parseSourceFile, problemCount, tsParser } = forgeLint;
const yaml = require(require.resolve('yaml'));

const manifest = yaml.parse(readFileSync('manifest.yml', 'utf8'));
const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walk(path);
    else if (/\.(ts|tsx|js)$/.test(entry.name)) files.push(path);
  }
})('src');

const quiet = () => {};
const logger = { info: quiet, debug: quiet, trace: quiet, log: quiet, warn: console.warn, error: console.error };
// The linters only ask this service which Node runtimes are deprecated.
const statsig = { getDeprecatedRuntimes: async () => [], checkGate: async () => false };

const linters = await getClientSideLintersOnly(manifest, 'development', logger, statsig);
const inputs = await Promise.all(files.map((file) => parseSourceFile(file, tsParser)));
await Promise.all(linters.map((linter) => linter.bootstrap()));
const results = (await Promise.all(linters.map((linter) => linter.batchExecute(inputs)))).flat();

for (const result of results) {
  for (const [kind, list] of [['error', result.errors], ['warning', result.warnings]]) {
    for (const problem of list ?? []) {
      console.log(`${kind}  ${result.file}:${problem.line ?? 0}  ${problem.reference ?? ''}  ${problem.message}`);
    }
  }
}
const count = problemCount(results);
console.log(`\n${files.length} source files, ${linters.length} linters: ${count.errors} errors, ${count.warnings} warnings.`);
process.exit(count.errors ? 1 : 0);
