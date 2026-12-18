#!/usr/bin/env node
// UI smoke test in the local preview (no Forge, no Jira): clicks through every tab the way a judge
// would, including the no-AI "Create draft" path, and fails on any wrong score or console error.
//
//   npm --prefix static/main-ui run dev          # in another terminal (http://localhost:5173)
//   node scripts/ui-smoke.mjs [--base http://localhost:5173] [--shots docs/qa/shots]
//
// Needs Playwright (`npm i -g playwright` or any global install with a Chromium). Screenshots are
// written to --shots so a person can look at each state.
import { testSourceNavigation } from './ui-navigation.mjs';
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
const shot = async name => {
  // Capture stable layouts without forcing every interaction into reduced motion.
  await page.evaluate(() => Promise.allSettled(document.getAnimations()
    .filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished)));
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
};
const tab = (name) => page.getByRole('tab', { name }).click();
const startButtons = page.getByRole('button', { name: 'Start drill' });
const newDrill = page.getByRole('button', { name: 'Create drill from incident' });
const choose = (text) => page.locator('.wr-choice-btn', { hasText: text }).first().click();

async function draftFrom(source) {
  await newDrill.click();
  const row = page.locator('div', { hasText: source.id })
    .filter({ has: page.getByRole('button', { name: 'Create draft' }) }).last();
  await row.getByRole('button', { name: 'Create draft' }).click();
  const saved = page.getByText(/Draft DRILL-\d+ saved from/).filter({ hasText: source.id });
  await saved.waitFor({ timeout: 5000 });
  return /DRILL-\d+/.exec(await saved.textContent())[0];
}

async function playClean(source) {
  await choose('dashboards');
  await choose('Consult previous responders');
  await choose(source.verifiedFix.replace(/\.$/, '').slice(0, 40));
  return debriefScore();
}

async function debriefScore() {
  // The debrief's score chip reads "55 · Review response steps".
  const chip = page.locator('.db-score-row').first();
  await chip.waitFor({ timeout: 5000 });
  const m = /(\d{1,3})\s*·/.exec(await chip.innerText());
  return m ? Number(m[1]) : NaN;
}

try {
  // 1. First run and both demo paths.
  await page.goto(BASE);
  const splash = page.locator('.fd-intro video');
  await splash.waitFor();
  await splash.evaluate(el => { el.pause(); el.currentTime = 1.68; });
  await page.waitForFunction(() => document.querySelector('.fd-intro video')?.readyState >= 2);
  await shot('00-fireflies');
  check('the local opening animation decodes', await splash.evaluate(el => el.videoWidth === 640 && !el.error));
  await page.getByRole('button', { name: 'Skip animation' }).click();
  await page.getByRole('heading', { name: 'FireDrill', exact: true }).waitFor();
  check('header logo loads without an emoji font', await page.locator('img.fd-logo-mark').evaluate(async (logo) => {
    await logo.decode();
    return logo.naturalWidth > 0;
  }));
  check('setup artwork is bundled', await page.locator('.fd-welcome-mark').evaluate(async img => {
    await img.decode(); return img.naturalWidth > 0;
  }));
  await shot('01-first-run');
  check('first run shows onboarding', (await page.locator('.fd-app').first().innerText()).includes('sample incident'));
  check('first run offers one demo action', await page.getByRole('button', { name: /sample/i }).count() === 1);
  // Keyboard users move between tabs with the arrow keys, and the panel names its tab.
  await page.getByRole('tab', { name: 'Simulation' }).focus();
  await page.keyboard.press('ArrowRight');
  const libraryFocused = await page.getByRole('tab', { name: 'Drill library' }).evaluate((el) => el === document.activeElement);
  await page.keyboard.press('ArrowLeft');
  check('tabs work with the arrow keys and label their panel',
    libraryFocused &&
    await page.getByRole('tab', { name: 'Simulation', selected: true }).count() === 1 &&
    await page.getByRole('tabpanel', { name: 'Simulation' }).count() === 1);
  await page.getByRole('button', { name: /Load samples and start/i }).first().click();
  // Loading the demo opens the first demo drill straight away.
  await page.locator('.wr-choice-btn').first().waitFor();
  await shot('02-war-room-start');
  await page.setViewportSize({ width: 320, height: 640 });
  check('a narrow viewport uses a readable dependency list',
    await page.locator('.bm-compact').isVisible() && await page.locator('.bm-compact').evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 14));
  await shot('02a-narrow');
  await page.setViewportSize({ width: 1280, height: 900 });
  check('demo opens DRILL-101 in the Simulation', (await page.locator('.wr-shell').innerText()).includes(drill101.drillId));
  await choose(label(drill101, 'c1b'));
  await page.locator('.wr-trap-pill.has-traps').waitFor();
  await shot('03-war-room-trap');
  const clock = page.locator('.wr-clock');
  const elapsed = await clock.innerText();
  await tab('Readiness');
  await tab('Simulation');
  check('switching tabs retains the attempted move', await clock.innerText() === elapsed &&
    await page.locator('.wr-log-line.trap').count() === 1);
  await page.getByRole('button', { name: 'Change drill' }).click();
  await page.getByRole('button', { name: 'Continue drill' }).click();
  check('cancelling a change keeps the current attempt', await clock.innerText() === elapsed);
  await tab('Drill library');
  const switchButton = page.getByRole('button', { name: /^Start drill ·/ }).first();
  await switchButton.click();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: /^Resume ·/ }).click();
  check('cancelling a different Library drill preserves progress',
    await clock.innerText() === elapsed && await page.locator('.wr-log-line.trap').count() === 1);
  await choose(label(drill101, 'c2a'));
  await choose(label(drill101, 'c3a'));
  const trapScore = await debriefScore();
  await shot('04-debrief-55');
  const replayRect = await page.getByRole('button', { name: 'Repeat drill' }).boundingBox();
  check('replay is visible on a short laptop', replayRect && replayRect.y >= 0 && replayRect.y + replayRect.height <= 768);
  await page.setViewportSize({ width: 320, height: 640 });
  const deductionsSingleLine = await page.locator('.db-deduction-row strong').evaluateAll(
    (els) => els.length > 0 && els.every((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length === 1;
    }),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  check('debrief score deductions stay on one line at 320 px', deductionsSingleLine);
  check('DRILL-101 trap path scores 55', trapScore === 55, `got ${trapScore}`);
  await page.getByRole('button', { name: /Repeat drill/i }).first().click();
  for (const id of ['c1a', 'c2c', 'c3a']) {
    await choose(label(drill101, id));
  }
  const cleanScore = await debriefScore();
  await shot('05-debrief-100');
  check('DRILL-101 clean path scores 100', cleanScore === 100, `got ${cleanScore}`);

  await page.getByRole('button', { name: 'Repeat drill' }).click();
  await choose(label(drill101, 'c1d'));
  await page.getByText('Decision 2').waitFor();
  await shot('05a-branch');
  await choose(label(drill101, 'c4b'));
  await choose(label(drill101, 'c2c'));
  await choose(label(drill101, 'c3b'));
  await choose(label(drill101, 'c3a'));
  await debriefScore();
  check('branching paths show earned guidance credit', await page.getByText('+5', { exact: true }).isVisible());
  await shot('05b-bonus');
  await page.getByRole('button', { name: 'Repeat drill' }).click();
  for (const id of ['c1b', 'c2c', 'c3a']) await choose(label(drill101, id));
  await debriefScore();
  check('late consultation is not reported as skipped', !(await page.locator('.db-review').innerText()).includes('Review before repeating'));
  check('over-target time is explicit', await page.getByText(/min over target/).isVisible());

  await tab('Drill library');
  await page.locator('.fd-drill', { hasText: drill101.drillId }).getByRole('button', { name: 'Start drill' }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  check('Library Play after a debrief starts a new attempt', await clock.innerText() === '00:00');
  await choose(label(drill101, 'c1a'));
  await tab('Drill library');
  await switchButton.click();
  await page.getByRole('button', { name: 'Switch drill' }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  check('confirmed Library switch starts a different drill',
    !(await page.locator('.wr-shell').innerText()).includes(drill101.drillId) && await clock.innerText() === '00:00');
  await page.getByRole('button', { name: 'Change drill' }).click();
  await startButtons.first().waitFor();

  // 2. Bring your own incident. Verify the picker and readiness before and after publication.
  await tab('Drill library');
  const source = incidents.find((i) => i.id === 'INC-231');
  const draftId = await draftFrom(source);
  const card = page.locator('.fd-card', { hasText: draftId });
  await card.getByText('Draft', { exact: true }).waitFor();
  await shot('06-library-draft');
  await newDrill.click();
  const existing = page.locator('.fd-incident-row', { hasText: source.id });
  await existing.getByRole('button', { name: 'Create another draft' }).waitFor();
  check('an existing draft is identified before making a second copy',
    await existing.getByText(draftId, { exact: false }).isVisible() &&
    await existing.getByRole('button', { name: 'Create another draft' }).isVisible());
  await page.getByRole('button', { name: 'Close incident picker' }).click();
  check('Create draft saves a draft with no AI', Boolean(draftId), draftId);
  check('draft shows all five validation ticks and enables Publish',
    (await card.innerText()).match(/✓/g)?.length === 5 &&
    await card.getByRole('button', { name: 'Review for publication' }).isEnabled());
  check('no Rovo text anywhere in the library', !(await page.locator('main').innerText()).match(/rovo/i));

  await tab('Simulation');
  await startButtons.first().waitFor();
  check('a draft is absent from the Simulation picker',
    await startButtons.count() === 3 && !(await page.locator('main').innerText()).includes(draftId));
  await tab('Readiness');
  await page.locator('.fd-table').waitFor();
  check('a draft is absent from readiness', !(await page.locator('.fd-table').innerText()).includes(draftId));
  await tab('Drill library');
  await page.setViewportSize({ width: 320, height: 640 });
  await card.getByRole('button', { name: 'Preview' }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  const previewBanner = await page.locator('.wr-preview-banner').boundingBox();
  check('preview of a lower Library row starts with its banner in view',
    previewBanner && previewBanner.y >= 0 && previewBanner.y + previewBanner.height <= 640);
  await page.setViewportSize({ width: 1280, height: 900 });
  await shot('07-draft-preview');
  check('Preview identifies the unpublished drill', (await page.locator('.wr-preview-banner').innerText()).includes(draftId));
  await page.getByRole('button', { name: 'Exit preview' }).click();
  check('Exit preview returns to the Library', await page.getByRole('tab', { name: 'Drill library', selected: true }).count() === 1);
  await card.getByRole('button', { name: 'Preview' }).click();
  const draftScore = await playClean(source);
  await shot('08-draft-debrief');
  check('a finished preview offers a route back to the Library',
    await page.getByRole('button', { name: 'Return to library', exact: true }).isVisible());
  check('generated draft is winnable: clean path scores 100', draftScore === 100, `got ${draftScore}`);

  await tab('Drill library');
  await card.getByRole('button', { name: 'Review for publication' }).click();
  const review = card.getByRole('region', { name: 'Publication review' });
  await review.getByText('Review all decisions and outcomes').click();
  check('publication requires a separate review and shows outcomes', await review.locator('li').count() > 1 &&
    (await review.innerText()).includes(source.verifiedFix));
  await shot('07a-review');
  await review.getByRole('button', { name: 'Cancel' }).click();
  check('review cancellation restores keyboard focus',
    await card.getByRole('button', { name: 'Review for publication' }).evaluate(el => el === document.activeElement));
  check('cancelling review keeps the draft', await card.getByText('Draft', { exact: true }).isVisible());
  await card.getByRole('button', { name: 'Review for publication' }).click();
  await review.getByRole('button', { name: 'Publish drill' }).click();
  await card.getByText('Published', { exact: true }).waitFor();
  check('a person publishes the draft', await card.getByRole('button', { name: 'Start drill' }).isVisible());
  await tab('Simulation');
  await page.locator('.wr-picker-card, .wr-preview-banner').first().waitFor();
  check('publishing ends the active draft preview', !await page.locator('.wr-preview-banner').isVisible());
  await startButtons.first().waitFor();
  await shot('09-war-room-picker');
  check('Simulation picker lists the 3 demo drills plus the new one',
    await startButtons.count() === 4 && (await page.locator('main').innerText()).includes(draftId));

  // 3. Readiness and Settings.
  await tab('Readiness');
  await page.locator('.fd-table').waitFor();
  const serviceRow = page.locator('.fd-table tbody tr', { hasText: source.service });
  check('coverage discloses both query limits', await page.getByText(/50 incidents per service.*500/).isVisible());
  await shot('10-readiness');
  await page.setViewportSize({ width: 390, height: 844 });
  const show = serviceRow.getByRole('button', { name: 'Show responders' });
  const bounds = await show.boundingBox();
  check('responder buttons fit narrow screens without horizontal scroll',
    bounds && bounds.x >= 0 && bounds.x + bounds.width <= 390 &&
    await page.locator('.fd-table-wrap').evaluate(el => el.scrollWidth <= el.clientWidth));
  await show.click();
  await serviceRow.getByRole('button', { name: 'Hide responders' }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  check('readiness lists the published drill for its service',
    (await serviceRow.innerText()).includes(draftId) && await page.locator('.fd-table tbody tr').count() === 3);
  await tab('Settings');
  await page.getByRole('button', { name: 'Save settings' }).waitFor();
  await shot('11-settings');
  const settingsText = await page.locator('main').innerText();
  check('settings says no AI calls and no Rovo', settingsText.includes('no AI calls') && !/rovo/i.test(settingsText));

  // 4. Keep one unpublished drill for a second service, clear the seeds, then play without demo people.
  await tab('Drill library');
  await card.getByRole('button', { name: /^Start drill ·/ }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  await choose('dashboards');
  await page.locator('.wr-log-line').first().waitFor();
  await tab('Drill library');
  const other = incidents.find((i) => i.service !== source.service);
  await newDrill.click();
  const keyInput = page.getByRole('textbox', { name: 'Jira issue key' });
  const createByKey = page.getByRole('button', { name: 'Draft by key' });
  await keyInput.fill('not-a-key');
  await createByKey.click();
  check('invalid issue keys are blocked locally', await keyInput.evaluate(el => !el.validity.valid));
  await keyInput.fill('OPS-999999');
  await createByKey.click();
  const refreshStatus = page.getByRole('button', { name: 'Refresh status' });
  await refreshStatus.waitFor();
  await refreshStatus.click();
  await keyInput.waitFor();
  check('refresh after a failed draft keeps the key and does not resubmit',
    await keyInput.inputValue() === 'OPS-999999' && await refreshStatus.count() === 0);
  await keyInput.fill(other.id.toLowerCase());
  await shot('10e-incident-picker');
  await createByKey.click();
  const savedByKey = page.getByText(/Draft DRILL-\d+ saved from/).filter({ hasText: other.id });
  await savedByKey.waitFor();
  const otherId = /DRILL-\d+/.exec(await savedByKey.textContent())[0];
  check('a direct Jira key creates a draft', Boolean(otherId));
  await newDrill.click();
  await page.getByRole('button', { name: 'Create draft' }).first().waitFor();
  await page.getByRole('button', { name: 'Remove sample data' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  check('cancelling demo removal keeps samples', await page.locator('.fd-incident-row').count() === incidents.length);
  await page.getByRole('button', { name: 'Remove sample data' }).click();
  await page.getByRole('button', { name: 'Remove samples' }).click();
  await page.getByRole('button', { name: 'Remove sample data' }).waitFor({ state: 'hidden' });
  await card.getByRole('button', { name: /^Resume ·/ }).waitFor();
  // The Library reloads after Clear demo (skeletons, then the new list), as it would over Jira's network:
  // wait for the settled state instead of reading the screen in the middle of the reload.
  const settles = (locator, state) => locator.waitFor({ state, timeout: 5000 }).then(() => true, () => false);
  check('clearing the demo removes stale incident choices',
    await settles(page.getByRole('button', { name: 'Create draft' }).first(), 'detached'));
  check('clearing the demo keeps user-created drills and drafts',
    await settles(page.locator('.fd-card', { hasText: otherId }).getByText('Draft', { exact: true }), 'visible'));
  await tab('Readiness');
  await serviceRow.waitFor();
  check('only published services remain after clearing the demo',
    await page.locator('.fd-table tbody tr').count() === 1 && (await serviceRow.innerText()).includes('No responders'));
  await tab('Simulation');
  await page.locator('.wr-log-line').first().waitFor();
  check('clearing the demo preserves an active user-created drill',
    (await page.locator('.wr-shell').innerText()).includes(draftId) &&
    await page.locator('.wr-log-line').count() === 1);
  await choose('Consult previous responders');
  await choose(source.verifiedFix.replace(/\.$/, '').slice(0, 40));
  const publishedScore = await debriefScore();
  check('published drill still scores 100 without demo data', publishedScore === 100, `got ${publishedScore}`);
  await page.getByRole('button', { name: 'Repeat drill' }).click();
  check('a user publication can be replayed after samples are cleared', (await playClean(source)) === 100);
  check('a sample-derived publication retains its label after clearing the site samples',
    await page.getByText(/Sample simulation/).isVisible());
  await shot('08a-published-replay');
  check('no demo responders in the debrief after clearing the demo', !(await page.locator('main').innerText()).includes('(demo)'));
  await page.getByRole('button', { name: 'Choose another drill' }).click();
  await startButtons.first().waitFor();
  check('only the user-published drill is playable after clearing the demo', await startButtons.count() === 1);
  await tab('Settings');
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: i ? 'Reload sample drills' : 'Load sample drills', exact: true }).click();
    await page.getByText('Sample drills loaded').waitFor();
  }
  await tab('Drill library');
  check('two demo reloads leave three seeds, one user publication and one draft',
    await page.getByRole('button', { name: /^Start drill ·/ }).count() === 4 &&
    await page.getByRole('button', { name: 'Preview' }).count() === 1);
  const replacement = await draftFrom(source);
  const replacementCard = page.locator('.fd-card', { hasText: replacement });
  await replacementCard.getByRole('button', { name: 'Review for publication' }).click();
  check('publication names the exact version to be replaced', (await replacementCard.locator('.fd-replace').innerText()).includes(draftId));
  await replacementCard.getByRole('button', { name: 'Publish drill' }).click();
  await replacementCard.getByText('Published', { exact: true }).waitFor();
  check('publishing in the Library clears the prompt to publish',
    !await page.getByText(/Preview it, then publish/).isVisible());

  await replacementCard.getByRole('button', { name: /^Start drill ·/ }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  check('a replacement drill is playable', (await playClean(source)) === 100);
  await page.getByRole('button', { name: 'Choose another drill' }).click();
  await startButtons.first().waitFor();
  check('Choose another drill returns to the picker', await startButtons.count() > 0);

  await tab('Drill library');
  check('a superseded version disappears from the active library', await card.count() === 0);
  const retire = replacementCard.getByRole('button', { name: /^Retire / });
  await retire.click();
  const dialog = page.getByRole('dialog');
  await shot('09a-retirement');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  check('retirement cancellation preserves the current version', await retire.isVisible());
  await retire.click();
  await dialog.getByRole('button', { name: 'Retire drill' }).click();
  await page.getByText(/retired. Saved attempts/).waitFor();
  await page.getByRole('button', { name: 'Retired drills' }).click();
  const retired = page.getByRole('region', { name: 'Retired drills' });
  await retired.waitFor();
  const history = await retired.innerText();
  check('retirement retains a history without play buttons', history.includes(draftId) && history.includes(replacement) &&
    history.includes('Superseded') && await retired.getByRole('button').count() === 0);
  await shot('09b-history');
  await tab('Simulation');
  check('retiring a version never revives its predecessor', await startButtons.count() === 3);

  // 5. Check keyboard entry and actual choice positions without depending on choice IDs.
  await page.goto(BASE);
  await page.getByRole('button', { name: 'Skip' }).press('Enter');
  await page.locator('.wr-title').waitFor();
  check('Skip transfers keyboard focus to the picker heading',
    await page.locator('.wr-title').evaluate((el) => el === document.activeElement));
  await page.getByRole('button', { name: 'Load sample drills' }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  await page.getByRole('button', { name: 'Change drill' }).click();
  await startButtons.first().waitFor();
  const samples = await startButtons.count();
  const names = await startButtons.evaluateAll(buttons => buttons.map(button => button.textContent.trim()));
  check('repeated drill controls identify their drill', names.length === new Set(names).size &&
    names.every(name => /DRILL-\d+/.test(name)));
  for (let i = 0; i < samples; i++) {
    await startButtons.nth(i).click();
    for (let step = 0; step < 3; step++) await page.locator('.wr-choice-btn').first().click();
    await page.locator('.db-score-row, .wr-choice-btn:enabled').first().waitFor();
    const completed = await page.locator('.db-score-row').isVisible();
    check(`sample ${i + 1} cannot earn 100 just by picking the first option three times`,
      !completed || (await debriefScore()) !== 100);
    if (completed) {
      await page.getByRole('button', { name: 'Choose another drill' }).click();
    } else {
      await page.getByRole('button', { name: 'Change drill' }).click();
      await page.getByRole('button', { name: 'Leave drill' }).click();
    }
  }

  await page.goto(BASE);
  await page.getByRole('button', { name: 'Set up Jira incidents' }).click();
  await page.getByRole('button', { name: 'Choose a Jira incident' }).waitFor();
  await shot('10a-first-setup');
  const comments = page.getByRole('checkbox', { name: 'Post automatic Jira comments' });
  const threshold = page.getByRole('slider');
  check('comments default off on a fresh installation', !(await comments.isChecked()) && await threshold.isDisabled());
  const labelField = page.getByLabel('Incident label');
  for (const [input, expected] of [['', 'incident'], [' pager ', 'pager']]) {
    await labelField.fill(input);
    await page.getByRole('button', { name: 'Save settings' }).click();
    await page.getByText('Settings saved.').waitFor();
    check('saving normalizes the visible label to ' + expected,
      await labelField.inputValue() === expected && !await page.getByText(/Unsaved changes/).isVisible());
  }
  await comments.check();
  await page.getByRole('button', { name: 'Strict · 90' }).click();
  check('strict setting excludes a 68-point example', await threshold.inputValue() === '90' &&
    await page.getByText(/no comment is posted/).isVisible());
  await page.getByRole('button', { name: 'Balanced · 60' }).click();
  check('balanced setting includes the same example', await threshold.inputValue() === '60' &&
    await page.getByText(/FireDrill can post one comment/).isVisible());
  await shot('10d-balanced');
  for (let step = 0; step < 8; step++) await threshold.press('ArrowRight');
  check('a score right at the threshold qualifies', await threshold.inputValue() === '68' &&
    await page.getByText(/FireDrill can post one comment/).isVisible());
  await threshold.press('ArrowRight');
  check('one point above the example prevents the comment', await threshold.inputValue() === '69' &&
    await page.getByText(/no comment is posted/).isVisible());
  await threshold.press('End');
  await labelField.fill('pager');
  await page.getByLabel('Incident issue type').selectOption('Bug');
  await page.getByRole('button', { name: 'Choose a Jira incident' }).click();
  await page.getByText(/No incident issues found/).waitFor();
  await shot('10b-first-picker');
  check('own-incident setup reaches the empty incident picker', await page.getByRole('button', { name: 'Close incident picker' }).isVisible());

  await tab('Settings');
  check('unsaved site changes survive the incident picker', await comments.isChecked() &&
    await threshold.inputValue() === '90' && await page.getByLabel('Incident label').inputValue() === 'pager' &&
    await page.getByLabel('Incident issue type').inputValue() === 'Bug');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await page.getByText('Settings saved.').waitFor();
  await page.getByText('Preview the comment').click();
  await shot('10c-comment-settings');
  await page.getByRole('button', { name: 'Choose a Jira incident' }).click();
  await page.getByText('pager', { exact: true }).waitFor();
  check('empty picker uses saved incident label', await page.getByText('pager', { exact: true }).isVisible());
  await tab('Settings');
  await comments.uncheck();
  await page.getByRole('button', { name: 'Save settings' }).click();
  await page.getByText('Settings saved.').waitFor();
  check('saved off state disables threshold', await threshold.isDisabled() && await page.getByText(/Saved site setting · Off/).isVisible());

  await page.goto(`${BASE}/?demo=1&readinessFault=once`);
  await startButtons.first().waitFor();
  check('a readiness outage does not block the simulation', await startButtons.count() === 3);
  await tab('Readiness');
  await page.getByRole('button', { name: 'Retry' }).click();
  await page.locator('.fd-table').waitFor();
  check('readiness explains the actual threshold', await page.getByText(/85.*90 days/).isVisible());
  await page.getByRole('button', { name: 'View drills for checkout-api' }).click();
  check('readiness links to matching drills', await page.getByRole('searchbox').inputValue() === 'checkout-api' &&
    await page.locator('.fd-drill').count() === 1);
  check('service navigation focuses search and announces the filtered total',
    await page.getByRole('searchbox').evaluate(el => el === document.activeElement) &&
    await page.getByText('1 of 3 drills').isVisible());
  await page.getByRole('searchbox').fill('missing-drill');
  check('a search with no results is recoverable', await page.getByText(/No drills match/).isVisible());
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.goto(`${BASE}/?role=member&demo=1`);
  await startButtons.first().waitFor();
  check('a non-admin can play without managing the site', await startButtons.count() === 3);
  await tab('Drill library');
  check('a non-admin cannot create or clear drills', await newDrill.count() === 0 &&
    await page.getByRole('button', { name: 'Remove sample data' }).count() === 0);
  await tab('Settings');
  check('site settings are read-only for a non-admin', await page.getByRole('button', { name: 'Save settings' }).isDisabled());
  check('a member cannot enable comments', await comments.isDisabled());
  await shot('11a-member-settings');
  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto(`${BASE}/?role=member&demo=1&module=firedrill-issue-panel&issueKey=OPS-1&symptom=RedisTimeoutError%20checkout-api`);
  await page.getByText(/RETRY_JITTER/).first().waitFor();
  check('a non-admin can see the match but cannot create a draft',
    await page.getByRole('button', { name: /Create draft from/ }).count() === 0);
  check('fixture incident guidance is explicitly for training only', await page.getByText(/Training only/).isVisible() &&
    await page.getByText('Previous resolution').isVisible());
  await shot('11b-member-panel');
  await page.getByRole('button', { name: 'Start related drill' }).click();
  await page.locator('.wr-choice-btn').first().waitFor();
  await shot('11e-related-drill');
  await page.getByRole('button', { name: 'Back to incident' }).click();
  check('the referenced drill opens in context and returns to the same issue',
    await page.getByText('Previous resolution').isVisible());
  await page.goto(`${BASE}/?demo=1&module=firedrill-issue-panel&issueKey=OPS-1&symptom=RedisTimeoutError%20checkout-api`);
  await page.getByText(/Move OPS-1 to Done/).waitFor();
  check('an alert with no source does not offer an unusable draft button',
    await page.getByRole('button', { name: /Create draft from/ }).count() === 0);
  await shot('11c-preview-panel');
  await page.goto(`${BASE}/?demo=1&module=firedrill-issue-panel&issueKey=OPS-1&symptom=RedisTimeoutError%20checkout-api&readinessFault=once`);
  const retryPeople = page.getByRole('button', { name: 'Retry responders' });
  await retryPeople.waitFor();
  check('a responder error leaves the verified fix visible', await page.getByText(/RETRY_JITTER/).first().isVisible());
  await shot('11d-panel-retry');
  await retryPeople.click();
  await page.getByText(/Responders for checkout-api/).waitFor();
  check('retry restores responders without losing guidance', await page.getByText(/RETRY_JITTER/).first().isVisible());
  await page.goto(`${BASE}/?demo=1&module=firedrill-issue-panel&issueKey=${drill101.sourceIncidentId}`);
  await page.getByRole('button', { name: /Create draft from/ }).click();
  await page.getByText(/Draft DRILL-\d+ saved for/).waitFor();
  check('a resolved issue can still produce a draft from the panel', await page.getByText(/Review and publish/).isVisible());
  await page.getByRole('button', { name: 'Preview saved draft' }).click();
  await page.getByText(/Draft preview/).first().waitFor();
  await page.getByRole('button', { name: 'Exit preview' }).click();
  check('a new incident draft opens without memorising the ID', await page.getByRole('button', { name: 'Preview saved draft' }).isVisible());
  await page.setViewportSize({ width: 1280, height: 900 });

  // 6. The standalone panel starts without any Jira issues.
  await page.goto(`${BASE}/?module=firedrill-issue-panel&issueKey=OPS-1`);
  await page.getByText(/FireDrill shows matches on incidents/).waitFor();
  await shot('12-issue-panel-empty');
  check('issue panel explains the incident label on an unmarked issue',
    await page.getByText('incident', { exact: true }).isVisible() &&
    await page.getByRole('button', { name: /Create draft from/ }).count() === 0);

  const reduced = await browser.newPage({ reducedMotion: 'reduce' });
  await reduced.goto(BASE);
  await reduced.getByRole('heading', { name: 'FireDrill', exact: true }).waitFor();
  check('reduced motion bypasses the intro', await reduced.locator('.fd-intro').count() === 0 &&
    await reduced.evaluate(() => !sessionStorage.getItem('firedrill.intro.v1')));
  await reduced.close();
  await testSourceNavigation(browser, BASE, check, SHOTS);
  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
} catch (err) {
  await shot('zz-failure').catch(() => {});
  console.error(err);
  check('smoke run finished', false, String(err).split('\n')[0]);
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${SHOTS}`);
process.exit(failed.length ? 1 : 0);
