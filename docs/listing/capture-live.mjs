#!/usr/bin/env node
// FD-055: capture listing images from the LIVE Jira site (highlight 2, extra 3), which capture.mjs can't reach.
//
// It opens a normal, visible Chrome or Edge window with its own profile so a person can sign in to Atlassian
// (never this script), then takes exact-size screenshots of that window over the DevTools protocol.
//
//   node docs/listing/capture-live.mjs open https://<site>.atlassian.net/jira   # sign in in the window it opens
//   node docs/listing/capture-live.mjs eval "document.title"                     # inspect the page
//   node docs/listing/capture-live.mjs shot highlight-2-issue-panel.png [--scroll-to <selector>]   # 1840x900
//   node docs/listing/capture-live.mjs shot highlight-2-issue-panel-crop.png --crop "<css selector>"   # 580x330
//   node docs/listing/capture-live.mjs close
//
// The profile (with the Atlassian sign-in cookies) lives in ~/.firedrill-capture-profile, outside the repo.
// Delete that folder when the screenshots are done.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.CAPTURE_PORT ?? 9333);
const PROFILE = join(homedir(), '.firedrill-capture-profile');
const DSF = 1.4375; // 1280 CSS px -> 1840 px, same as capture.mjs
const CSS_W = 1280;
const CSS_H = 900 / DSF;
const SCREEN = { width: 1840, height: 900 };
const CROP = { width: 580, height: 330 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findBrowser() {
  const found = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
  ].filter(Boolean).find((p) => existsSync(p));
  if (!found) throw new Error('No Chrome or Edge found; set CHROME_PATH.');
  return found;
}

async function connect() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  // CAPTURE_FRAME=<text in the URL> targets an app iframe (e.g. the Forge app ID) instead of the page.
  const frame = process.env.CAPTURE_FRAME;
  const page = frame
    ? targets.find((t) => t.type === 'iframe' && t.url.includes(frame))
    : targets.find((t) => t.type === 'page' && t.url.startsWith('http')) ?? targets.find((t) => t.type === 'page');
  if (!page) throw new Error('No page open in the capture window.');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('Could not connect')); });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data));
    if (!msg.id || !pending.has(msg.id)) return;
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = ++id;
      const timer = setTimeout(() => { pending.delete(n); reject(new Error(`${method} timed out`)); }, 30000);
      pending.set(n, { resolve: (v) => { clearTimeout(timer); resolve(v); }, reject: (e) => { clearTimeout(timer); reject(e); } });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'evaluate failed');
    return r.result.value;
  };
  return { send, evaluate, close: () => ws.close(), page };
}

async function restoreWindow(targetId) {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  const call = (id, method, params) => new Promise((resolve) => {
    ws.addEventListener('message', function on(ev) {
      const msg = JSON.parse(String(ev.data));
      if (msg.id === id) { ws.removeEventListener('message', on); resolve(msg.result); }
    });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const win = await call(1, 'Browser.getWindowForTarget', { targetId });
  if (win?.bounds?.windowState !== 'normal') {
    await call(2, 'Browser.setWindowBounds', { windowId: win.windowId, bounds: { windowState: 'normal' } });
  }
  await call(3, 'Browser.setWindowBounds', { windowId: win.windowId, bounds: { width: 1320, height: 820 } });
  await sleep(1500);
  ws.close();
}

function pngSize(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function fitCrop(rect, pad = 12) {
  const aspect = CROP.width / CROP.height;
  let w = rect.width + pad * 2;
  let h = rect.height + pad * 2;
  if (w / h > aspect) h = w / aspect;
  else w = h * aspect;
  const x = Math.min(Math.max(0, rect.x + rect.width / 2 - w / 2), Math.max(0, CSS_W - w));
  const y = Math.max(0, rect.y + rect.height / 2 - h / 2);
  return { x, y, width: w, height: h, scale: CROP.width / (w * DSF) };
}

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };

if (cmd === 'open') {
  mkdirSync(PROFILE, { recursive: true });
  const child = spawn(findBrowser(), [
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1320,820',
    // Keep painting when the window is behind others, or captureScreenshot waits for a frame forever.
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    rest[0] ?? 'about:blank',
  ], { detached: true, stdio: 'ignore' });
  child.unref();
  console.log(`opened capture window (debug port ${PORT}, profile ${PROFILE})`);
} else if (cmd === 'eval') {
  const c = await connect();
  console.log(JSON.stringify(await c.evaluate(rest.join(' ')), null, 2));
  c.close();
} else if (cmd === 'shot') {
  const file = rest[0];
  if (!file) throw new Error('usage: shot <file.png> [--crop <selector>]');
  const selector = opt('--crop');
  const c = await connect();
  await restoreWindow(c.page.id); // a minimized window paints nothing, so captureScreenshot would hang
  await c.send('Page.bringToFront');
  await c.send('Emulation.setDeviceMetricsOverride', { width: CSS_W, height: Math.ceil(CSS_H), deviceScaleFactor: DSF, mobile: false });
  await sleep(Number(opt('--settle') ?? 2500)); // Jira re-lays itself out at the new width
  try {
    const scrollTo = opt('--scroll-to'); // scroll after the resize, which resets Jira's inner scroll
    if (scrollTo) {
      const found = await c.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(scrollTo)});
        if (!el) return false;
        el.scrollIntoView({ block: ${JSON.stringify(opt('--block') ?? 'end')} });
        return true;
      })()`);
      if (!found) throw new Error(`No element matches ${scrollTo}`);
      await sleep(1500);
    }
    let clip;
    let expected = SCREEN;
    if (selector) {
      const rect = await c.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };
      })()`);
      if (!rect) throw new Error(`No element matches ${selector}`);
      clip = fitCrop(rect);
      expected = CROP;
    } else {
      const y = await c.evaluate('scrollY');
      clip = { x: 0, y, width: CSS_W, height: CSS_H, scale: 1 };
    }
    const res = await c.send('Page.captureScreenshot', { format: 'png', clip });
    const buf = Buffer.from(res.data, 'base64');
    const size = pngSize(buf);
    if (size.width !== expected.width || size.height !== expected.height) {
      throw new Error(`${file} came out ${size.width}x${size.height}, expected ${expected.width}x${expected.height}`);
    }
    writeFileSync(resolve(HERE, file), buf);
    console.log(`ok  ${file}  ${size.width}x${size.height}`);
  } catch (err) {
    console.error(`FAILED: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await c.send('Emulation.clearDeviceMetricsOverride').catch(() => undefined);
    c.close();
    process.exit(process.exitCode ?? 0);
  }
} else if (cmd === 'close') {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
  const ws = new WebSocket(webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
  await sleep(1000);
  console.log('closed');
} else {
  console.log('usage: capture-live.mjs open <url> | eval <js> | shot <file> [--crop <selector>] | close');
}
