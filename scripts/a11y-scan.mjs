#!/usr/bin/env node
// Accessibility scan of the local preview with axe-core (WCAG rules), in light and dark mode:
// first run, Simulation, debrief, Library, Readiness, Settings and the issue panel. Exits 1 on any violation.
//
//   npm --prefix static/main-ui run dev          # in another terminal (http://localhost:5173)
//   node scripts/a11y-scan.mjs [--base http://localhost:5173]
//
// Needs Playwright and axe-core where Node can find them, e.g. `npm i -g playwright axe-core`.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const args = process.argv.slice(2);
const BASE = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'http://localhost:5173';

function load(name) {
  for (const from of [import.meta.url, join(process.cwd(), 'noop.js'), join(process.execPath, '../../lib/node_modules/noop.js')]) {
    try {
      return createRequire(from).resolve(name);
    } catch {
      // try the next place
    }
  }
  throw new Error(`${name} not found. Install it with: npm i -g ${name}`);
}
const { chromium } = createRequire(import.meta.url)(load('playwright'));
const axeSource = readFileSync(load('axe-core/axe.min.js'), 'utf8');
const drill = JSON.parse(readFileSync(new URL('../src/demo/drills/DRILL-101.json', import.meta.url), 'utf8'));
const label = (id) => Object.values(drill.nodes).flatMap((n) => n.choices).find((c) => c.id === id).label;

const browser = await chromium.launch();
let failures = 0;
try {
  for (const colorScheme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme });
    const scan = async (name) => {
      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () =>
        (await window.axe.run(document, { resultTypes: ['violations'] })).violations.map((v) =>
          `${v.id} (${v.impact}, ${v.nodes.length}): ${v.nodes[0]?.target?.join(' ')}`));
      failures += violations.length;
      console.log(`${violations.length ? 'FAIL' : 'PASS'}  ${colorScheme} · ${name}${violations.length ? `\n      ${violations.join('\n      ')}` : ''}`);
    };

    await page.goto(BASE);
    await page.getByRole('heading', { name: 'FireDrill', exact: true }).waitFor();
    await scan('first run');
    await page.getByRole('button', { name: /Load samples and start/i }).first().click();
    await page.locator('.wr-choice-btn').first().waitFor();
    await scan('Simulation');
    for (const id of ['c1a', 'c2c', 'c3a']) {
      await page.locator('.wr-choice-btn', { hasText: label(id) }).first().click();
      await page.waitForTimeout(700);
    }
    await page.locator('.db-score-row').first().waitFor({ timeout: 8000 });
    await scan('debrief');
    for (const tab of ['Drill library', 'Readiness', 'Settings']) {
      await page.getByRole('tab', { name: tab }).click();
      await page.waitForTimeout(500);
      await scan(tab);
    }
    await page.goto(`${BASE}/?module=firedrill-issue-panel&issueKey=OPS-1`);
    await page.getByText(/FireDrill shows matches on incidents/).waitFor();
    await scan('issue panel');
    await page.goto(`${BASE}/?module=firedrill-issue-panel&demo=1&issueKey=QA-1&symptom=RedisTimeoutError%20checkout-api`);
    await page.getByText(/Responders for checkout-api/).waitFor();
    await scan('issue with related incident');
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(failures ? `\n${failures} violation(s).` : '\nNo accessibility violations.');
process.exit(failures ? 1 : 0);
