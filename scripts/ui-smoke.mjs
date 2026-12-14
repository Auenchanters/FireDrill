#!/usr/bin/env node
// UI smoke test in the local preview (no Forge, no Jira): clicks through every tab the way a judge
// would, including the no-AI "Turn into drill" path, and fails on any wrong score or console error.
//
//   npm --prefix static/main-ui run dev          # in another terminal (http://localhost:5173)
//   node scripts/ui-smoke.mjs [--base http://localhost:5173] [--shots docs/qa/shots]
//
// Needs Playwright (`npm i -g playwright` or any global install with a Chromium). Screenshots are
// written to --shots so a person can look at each state.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const args = process.argv.slice(2);
const arg = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const BASE = arg('--base', 'http://localhost:5173');
const SHOTS = arg('--shots', 'docs/qa/shots');

let playwright = null;
for (const from of [import.meta.url, join(process.cwd(), 'noop.js'), join(process.execPath, '../../lib/node_modules/noop.js')]) {
  try {
    playwright = createRequire(from)('playwright');
    break;
  } catch {
    // try the next place
  }
}
if (!playwright) throw new Error('Playwright not found. Install it with: npm i -g playwright');

const drill101 = JSON.parse(readFileSync(new URL('../src/demo/drills/DRILL-101.json', import.meta.url), 'utf8'));
const incidents = JSON.parse(readFileSync(new URL('../src/demo/incidents.json', import.meta.url), 'utf8'));
const label = (drill, id) => Object.values(drill.nodes).flatMap((n) => n.choices).find((c) => c.id === id).label;

mkdirSync(SHOTS, { recursive: true });
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const consoleErrors = [];
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
page.on('pageerror', (e) => consoleErrors.push(String(e)));
const shot = (name) => page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const tab = (name) => page.getByRole('tab', { name }).click();
const choose = (text) => page.locator('.wr-choice-btn', { hasText: text }).first().click();

async function debriefScore() {
  // The debrief's score chip reads "55 · Runbook gap flagged".
  const chip = page.locator('.db-score-row').first();
  await chip.waitFor({ timeout: 5000 });
  const m = /(\d{1,3})\s*·/.exec(await chip.innerText());
  return m ? Number(m[1]) : NaN;
}

try {
  // 1. First run: onboarding, then demo data.
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'FireDrill', exact: true }).waitFor();
  await shot('01-first-run');
  check('first run shows onboarding', (await page.locator('.fd-app').first().innerText()).includes('demo'));
  await page.getByRole('button', { name: /Load Demo Drills|Try the demo|Try demo/i }).first().click();
  // Loading the demo opens the first demo drill straight away.
  await page.locator('.wr-choice-btn').first().waitFor();
  await shot('02-war-room-start');
  check('demo opens DRILL-101 in the War Room', (await page.locator('.wr-shell').innerText()).includes(drill101.drillId));
  await choose(label(drill101, 'c1b'));
  await page.waitForTimeout(300);
  await shot('03-war-room-trap');
  await choose(label(drill101, 'c2a'));
  await choose(label(drill101, 'c3a'));
  await page.waitForTimeout(400);
  await shot('04-debrief-55');
  const trapScore = await debriefScore();
  check('DRILL-101 trap path scores 55', trapScore === 55, `got ${trapScore}`);
  await page.getByRole('button', { name: /Replay|Try again|Play again/i }).first().click();
  for (const id of ['c1a', 'c2c', 'c3a']) {
    await choose(label(drill101, id));
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(400);
  await shot('05-debrief-100');
  const cleanScore = await debriefScore();
  check('DRILL-101 clean path scores 100', cleanScore === 100, `got ${cleanScore}`);

  // 3. Bring your own incident, with no AI: draft from INC-231, preview it, publish it.
  await tab('Drill Library');
  await page.getByRole('button', { name: '+ New drill from an incident' }).click();
  const source = incidents.find((i) => i.id === 'INC-231');
  const row = page.locator('div', { hasText: source.id }).filter({ has: page.getByRole('button', { name: 'Turn into drill' }) }).last();
  await row.getByRole('button', { name: 'Turn into drill' }).click();
  const saved = page.getByText(/Draft DRILL-\d+ saved from INC-231/);
  await saved.waitFor({ timeout: 5000 });
  const draftId = /DRILL-\d+/.exec(await saved.textContent())[0];
  await shot('06-library-draft');
  check('Turn into drill saves a draft with no AI', Boolean(draftId), draftId);
  const card = page.locator('.fd-card', { hasText: draftId });
  check('draft passes every validator rule', !(await card.innerText()).match(/✗|must|exceeds/i));
  check('no Rovo text anywhere in the library', !(await page.locator('main').innerText()).match(/rovo/i));

  await card.getByRole('button', { name: 'Preview' }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  await shot('07-draft-preview');
  await choose('dashboards');
  await choose('Ask: who knows');
  await choose(source.verifiedFix.replace(/\.$/, '').slice(0, 40));
  await page.waitForTimeout(400);
  await shot('08-draft-debrief');
  const draftScore = await debriefScore();
  check('generated draft is winnable: clean path scores 100', draftScore === 100, `got ${draftScore}`);

  await tab('Drill Library');
  await page.locator('.fd-card', { hasText: draftId }).getByRole('button', { name: 'Publish' }).click();
  await page.locator('.fd-card', { hasText: draftId }).getByText('Published').waitFor();
  check('a person publishes the draft', true);
  await tab('War Room');
  await page.getByRole('button', { name: /Pick another|Exit preview/i }).first().click().catch(() => {});
  await page.getByRole('button', { name: 'Start drill' }).first().waitFor();
  await shot('09-war-room-picker');
  check('War Room picker lists the 3 demo drills plus the new one',
    (await page.getByRole('button', { name: 'Start drill' }).count()) === 4 &&
      (await page.locator('main').innerText()).includes(draftId));

  // 4. Readiness and Settings.
  await tab('Readiness');
  await page.waitForTimeout(300);
  await shot('10-readiness');
  check('readiness lists services', (await page.locator('.fd-table tbody tr').count()) >= 3);
  await tab('Settings');
  await page.waitForTimeout(200);
  await shot('11-settings');
  const settingsText = await page.locator('main').innerText();
  check('settings says no AI calls and no Rovo', settingsText.includes('no AI calls') && !/rovo/i.test(settingsText));

  // 5. Issue panel (fresh preview has no incidents yet: the empty state).
  await page.goto(`${BASE}/?module=firedrill-issue-panel&issueKey=OPS-1`);
  await page.waitForTimeout(500);
  await shot('12-issue-panel-empty');
  check('issue panel renders', (await page.locator('.fd-app').innerText()).length > 10);

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
} catch (err) {
  await shot('zz-failure').catch(() => {});
  check('smoke run finished', false, String(err).split('\n')[0]);
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${SHOTS}`);
process.exit(failed.length ? 1 : 0);
