#!/usr/bin/env node
// FD-055: render the Marketplace listing images at their exact required sizes.
//
//   logo-144.png                    144x144   from static/icons/firedrill.svg (via logo.html)
//   banner-1120x548.png             1120x548  from banner.html
//   highlight-{1,3}-*.png           1840x900  app screens, played through in local preview
//   highlight-{1,3}-*-crop.png      580x330   the cropped version Marketplace shows on the app page
//
// Highlight 2 (the issue panel) is NOT captured here on purpose: it only means something inside a Jira
// issue view, matched against a real new incident. capture-live.mjs takes it on the live site (see docs/LISTING.md).
//   extra-*.png                     1840x900  additional screenshots (extra-4-mcp.png from mcp.html)
//
// Usage (from the repo root, with the local preview running on :5173):
//   npm --prefix static/main-ui run dev           # in another terminal
//   node docs/listing/capture.mjs [--base http://localhost:5173] [--only logo,banner,mcp,app] [--theme dark|light]
//
// Drives a headless Chrome or Edge over the DevTools protocol with Node's built-in WebSocket,
// so it needs no dependencies. Screens render at 1280 CSS px wide (the width the UI is QA'd at)
// with a 1.4375 device scale factor, which yields 1840 device px. Every PNG's real size is read
// back from its header and the run fails if any image is off.

import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const argValue = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const BASE = argValue('--base', 'http://localhost:5173');
const ONLY = new Set(argValue('--only', 'logo,banner,mcp,app').split(','));
const THEME = argValue('--theme', 'dark'); // dark | light

// Screens: 1280 CSS px at DSF 1.4375 = 1840 px; 900 px tall = 626.087 CSS px.
const DSF = 1.4375;
const CSS_W = 1280;
const CSS_H = 900 / DSF;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...m) => console.log('[capture]', ...m);

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('No Chrome or Edge found; set CHROME_PATH.');
  return found;
}

function pngSize(file) {
  const b = readFileSync(file);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = new Map();
    ws.onmessage = (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const fn of this.listeners.get(msg.method) ?? []) fn(msg.params);
      }
    };
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = () => reject(new Error(`Could not open ${url}`));
    });
    return new Cdp(ws);
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  once(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${method}`)), timeoutMs);
      const fn = (params) => {
        clearTimeout(timer);
        this.listeners.set(method, (this.listeners.get(method) ?? []).filter((f) => f !== fn));
        resolve(params);
      };
      this.listeners.set(method, [...(this.listeners.get(method) ?? []), fn]);
    });
  }
  close() {
    this.ws.close();
  }
}

async function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'fd-capture-'));
  const proc = spawn(
    findBrowser(),
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--force-color-profile=srgb',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  if (!existsSync(portFile)) throw new Error('Browser did not start (no DevToolsActivePort).');
  const [port, browserPath] = readFileSync(portFile, 'utf8').split('\n').map((s) => s.trim());
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const cdp = await Cdp.connect(page.webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  // The listing set is shot in dark mode. Force it, so a machine in light mode gives the same images.
  if (THEME) {
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: THEME }] });
  }
  const stop = async () => {
    cdp.close();
    const exited = new Promise((resolve) => proc.once('exit', resolve));
    // Ask Chrome to shut down cleanly so it releases its profile; killing it can leave locked files.
    try {
      const browser = await Cdp.connect(`ws://127.0.0.1:${port}${browserPath}`);
      browser.send('Browser.close').catch(() => undefined);
      await Promise.race([exited, sleep(5000)]);
      browser.close();
    } catch {
      proc.kill();
    }
    await Promise.race([exited, sleep(5000)]);
    try {
      // Chrome's helper processes can hold the profile for a moment after the main one exits.
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      log(`note: could not remove temp profile ${profile}; safe to delete by hand`);
    }
  };
  return { cdp, stop };
}

async function viewport(cdp, width, height, deviceScaleFactor) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: Math.ceil(width),
    height: Math.ceil(height),
    deviceScaleFactor,
    mobile: false,
  });
}

async function goto(cdp, url, settleMs = 900) {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded;
  await sleep(settleMs);
}

async function evaluate(cdp, expression) {
  const res = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? 'evaluate failed');
  return res.result.value;
}

async function waitForText(cdp, text, timeoutMs = 10000) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (await evaluate(cdp, `document.body.innerText.toUpperCase().includes(${JSON.stringify(text.toUpperCase())})`)) return;
    await sleep(150);
  }
  const seen = await evaluate(cdp, 'document.body.innerText.slice(0, 600)');
  throw new Error(`Text never appeared: "${text}". Page starts with:\n${seen}`);
}

/** Clicks the visible clickable element whose text contains `text`, preferring the shortest match. */
async function clickText(cdp, text) {
  const clicked = await evaluate(
    cdp,
    `(() => {
      const t = ${JSON.stringify(text)};
      const els = [...document.querySelectorAll('button, [role="tab"], [role="button"], a, summary')]
        .filter((e) => e.offsetParent !== null && !e.disabled && e.innerText.includes(t))
        .sort((a, b) => a.innerText.length - b.innerText.length);
      if (!els.length) return null;
      els[0].scrollIntoView({ block: 'center' });
      els[0].click();
      return els[0].innerText.trim().slice(0, 80);
    })()`,
  );
  if (!clicked) {
    const buttons = await evaluate(
      cdp,
      `[...document.querySelectorAll('button,[role="tab"],[role="button"]')].filter(e=>e.offsetParent!==null).map(e=>e.innerText.trim().slice(0,40)).join(' | ')`,
    );
    throw new Error(`Nothing clickable says "${text}". Visible buttons: ${buttons}`);
  }
  log(`clicked "${clicked}"`);
}

/** Document-space rect of the first element matching `selector`, or null. */
async function rectOf(cdp, selector) {
  return evaluate(
    cdp,
    `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
    })()`,
  );
}

async function shot(cdp, file, clip, expected) {
  const res = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { ...clip, scale: clip.scale ?? 1 },
  });
  const out = join(HERE, file);
  writeFileSync(out, Buffer.from(res.data, 'base64'));
  const size = pngSize(out);
  const ok = size.width === expected.width && size.height === expected.height;
  log(`${ok ? 'ok  ' : 'BAD '} ${file}  ${size.width}x${size.height}${ok ? '' : `  (want ${expected.width}x${expected.height})`}`);
  if (!ok) throw new Error(`${file} is ${size.width}x${size.height}, expected ${expected.width}x${expected.height}`);
}

const SCREEN = { width: 1840, height: 900 };
const CROP = { width: 580, height: 330 };

/** Full 1840x900 screen whose top edge sits at document y `top`. */
const screenAt = (top = 0) => ({ x: 0, y: Math.max(0, top), width: CSS_W, height: CSS_H });

/** 580x330 crop that fits all of `rect` (plus padding), widening or heightening to Marketplace's aspect. */
function fitCrop(rect, pad = 16) {
  const aspect = CROP.width / CROP.height;
  let w = rect.width + pad * 2;
  let h = rect.height + pad * 2;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  const x = Math.min(Math.max(0, rect.x + rect.width / 2 - w / 2), Math.max(0, CSS_W - w));
  const y = Math.max(0, rect.y + rect.height / 2 - h / 2);
  return { x, y, width: w, height: h, scale: CROP.width / (w * DSF) };
}

async function captureLogo(cdp) {
  await viewport(cdp, 144, 144, 1);
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await goto(cdp, pathToFileURL(join(HERE, 'logo.html')).href, 400);
  await shot(cdp, 'logo-144.png', { x: 0, y: 0, width: 144, height: 144 }, { width: 144, height: 144 });
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', {});
}

async function captureBanner(cdp) {
  await viewport(cdp, 1120, 548, 1);
  await goto(cdp, pathToFileURL(join(HERE, 'banner.html')).href, 600);
  await shot(cdp, 'banner-1120x548.png', { x: 0, y: 0, width: 1120, height: 548 }, { width: 1120, height: 548 });
}

// Extra 4: verbatim output of live MCP calls, laid out in mcp.html (see the comment there).
async function captureMcp(cdp) {
  await viewport(cdp, SCREEN.width, SCREEN.height, 1);
  await goto(cdp, pathToFileURL(join(HERE, 'mcp.html')).href, 600);
  await shot(cdp, 'extra-4-mcp.png', { x: 0, y: 0, ...SCREEN }, SCREEN);
}

async function captureApp(cdp) {
  await viewport(cdp, CSS_W, CSS_H, DSF);

  // Extra 5: first run, before any demo data exists.
  await goto(cdp, BASE, 1500);
  await waitForText(cdp, 'Load samples and start');
  await shot(cdp, 'extra-5-first-run.png', screenAt(0), SCREEN);

  // Highlight 1: Simulation with service disruption after the first decision.
  await clickText(cdp, 'Load samples and start');
  await waitForText(cdp, 'Decision 1');
  await clickText(cdp, 'Restart the primary database');
  await waitForText(cdp, 'Decision 2');
  await sleep(1600); // let the dependency status transition finish
  await evaluate(cdp, 'scrollTo(0, 0)');
  await shot(cdp, 'highlight-1-war-room.png', screenAt(0), SCREEN);
  const shell = await rectOf(cdp, '.wr-shell');
  await shot(cdp, 'highlight-1-war-room-crop.png', fitCrop(shell, 12), CROP);

  // Extra 1: finish the drill and capture the debrief.
  await clickText(cdp, 'Inspect the Redis connection pool');
  await waitForText(cdp, 'Decision 3');
  await clickText(cdp, 'RETRY_JITTER');
  await waitForText(cdp, 'Score breakdown');
  await sleep(1200);
  // The current debrief precedes the log. Keep the score, actions and breakdown together.
  const debrief = await rectOf(cdp, '.db-score-row');
  if (!debrief) throw new Error('Debrief score not found');
  await shot(cdp, 'extra-1-debrief.png', screenAt(Math.max(0, debrief.y - 94)), SCREEN);

  // Extra 2: the Drill library.
  await evaluate(cdp, 'scrollTo(0, 0)');
  await clickText(cdp, 'Drill library');
  await waitForText(cdp, 'DRILL-102');
  await sleep(700);
  await shot(cdp, 'extra-2-library.png', screenAt(0), SCREEN);

  // Highlight 3: Readiness, with the first service expanded.
  await clickText(cdp, 'Readiness');
  await waitForText(cdp, 'checkout-api');
  await sleep(500);
  const expanded = await evaluate(
    cdp,
    `(() => {
      const el = [...document.querySelectorAll('button, [role="button"], [aria-expanded], tr')]
        .find((e) => e.offsetParent !== null && /checkout-api/.test(e.innerText) && (e.matches('button,[role="button"],[aria-expanded]') || e.querySelector('button')));
      if (!el) return null;
      const target = el.matches('button,[role="button"],[aria-expanded]') ? el : el.querySelector('button[aria-expanded]');
      target.click();
      return target.innerText.trim().slice(0, 60) || target.getAttribute('aria-label');
    })()`,
  );
  log(expanded ? `expanded readiness row via "${expanded}"` : 'no expandable readiness row found; capturing collapsed');
  await sleep(700);
  await evaluate(cdp, 'scrollTo(0, 0)');
  await shot(cdp, 'highlight-3-readiness.png', screenAt(0), SCREEN);
  // The 1280px table is too wide for a legible 580x330, so lay the tab out at 860px for the crop.
  await viewport(cdp, 860, 620, DSF);
  await sleep(600);
  const card = await evaluate(cdp, `(() => {
    const t = document.querySelector('table');
    let el = t;
    while (el && el.parentElement && el.parentElement !== document.body && !/Service readiness/.test(el.innerText.split('\\n')[0])) el = el.parentElement;
    const r = (el ?? t).getBoundingClientRect();
    return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
  })()`);
  await shot(cdp, 'highlight-3-readiness-crop.png', fitCrop(card, 10), CROP);

  // Highlight 2 (issue panel) is captured on live Jira, not here; see the header comment.
}

const { cdp, stop } = await launch();
try {
  if (ONLY.has('logo')) await captureLogo(cdp);
  if (ONLY.has('banner')) await captureBanner(cdp);
  if (ONLY.has('mcp')) await captureMcp(cdp);
  if (ONLY.has('app')) await captureApp(cdp);
  log('done');
} catch (err) {
  console.error('[capture] FAILED:', err.message);
  process.exitCode = 1;
} finally {
  await stop();
}
