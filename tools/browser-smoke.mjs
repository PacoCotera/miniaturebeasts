// The boot-and-play smoke of the `browser` check (.github/workflows/browser.yml): the page in headless Chromium at the two phone sizes
// the owner plays at, 390x844 and 522x800, from a plain checkout (no reference tree, no generated baked/land beyond seed 1).
// Per size: boot the page (body[data-ready=1]), set out with the keys a new game takes (Enter), walk with the arrows, make a Call (c),
// open the menu (m), the map (first row) and her page (under the Log), closing each with Escape, reading the game's own state after each
// (window.__mbw.look()). It fails on any page error or console error, on a page that does not boot, and on a step that changes nothing.
// The Station's page is staged from station/ (tools/stage-station.sh) and opened once: it must boot (its load bar goes)
// with no page or console error.
// usage: node tools/browser-smoke.mjs      PW_DIR names the folder with node_modules/playwright (default: the plain `playwright` lookup)
//        BROKEN=1 node tools/browser-smoke.mjs   asserts something false on purpose: the check must fail (used to prove it can)
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { serve } from '../parity/serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW_DIR ? join(process.env.PW_DIR, 'node_modules/playwright') : 'playwright');
const root = new URL('..', import.meta.url).pathname;
const SIZES = [[390, 844], [522, 800]];
const WALK = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight'];
// not errors of a checkout: build.json is made by the deploy, the Station device's tree (station-ref/) is staged,
// and nothing answers the Station's painting service (/no-caddy/) by design
const NOT_IN_CHECKOUT = ['/build.json', '/station-ref/', '/no-caddy/'];
let failures = 0;

function say(size, what, ok, detail) {
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${size} ${what}${ok || !detail ? '' : ' ' + detail}`);
}

function collect_errors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error' && !text.startsWith('Failed to load resource')) errors.push(text);
  });
  page.on('response', (response) => {
    const url = response.url();
    const missing = response.status() >= 400 && !NOT_IN_CHECKOUT.some((part) => url.includes(part));
    if (missing) errors.push(response.status() + ' ' + url);
  });
  return errors;
}

async function open_page(browser, server, [width, height]) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => { Math.random = () => 0; });   // the page picks its seed by Math.random: pinned to the first of the list
  const errors = collect_errors(page);
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 90000 });
  return { context, page, errors };
}

const look = (page) => page.evaluate(() => window.__mbw.look());
async function press(page, key) {
  await page.keyboard.press(key);
  await page.waitForTimeout(60);
}

async function walk(size, page) {
  for (let tries = 0; tries < 4 && (await look(page)).phase !== 2; tries++) await press(page, 'Enter');
  const start = await look(page);
  say(size, 'set out: in a place (phase 2)', start.phase === 2, `phase ${start.phase}`);
  for (const key of WALK) {
    await press(page, key);
    for (let pass = 0; pass < 4 && (await look(page)).card_up; pass++) await press(page, 'Enter');
  }
  const walked = await look(page);
  say(size, 'the arrows count as presses', walked.presses > start.presses, `${start.presses} -> ${walked.presses}`);
  say(size, 'the pawn moved', walked.x !== start.x || walked.y !== start.y, `(${start.x},${start.y}) -> (${walked.x},${walked.y})`);
  say(size, 'walking spent the day\'s light', walked.spent > start.spent, `${start.spent} -> ${walked.spent}`);
  await press(page, 'c');
  await page.waitForTimeout(500);
  const called = await look(page);
  say(size, 'a Call is counted', called.calls > walked.calls, `${walked.calls} -> ${called.calls}`);
}

// A night card is up: an arrow closes it and does nothing else (he does not move, no light is spent).
async function card_any_key(size, page) {
  await page.evaluate(() => window.__mbw.card('night'));
  const up = await look(page);
  say(size, 'the night card is up', up.card_up === 1);
  await press(page, 'ArrowUp');
  const after = await look(page);
  say(size, 'an arrow closes the card', after.card_up === 0);
  const used = after.x === up.x && after.y === up.y && after.spent === up.spent && after.presses === up.presses;
  say(size, 'the press was used up on the card', used,
    `(${up.x},${up.y}) ${up.spent} ${up.presses} -> (${after.x},${after.y}) ${after.spent} ${after.presses}`);
  await page.evaluate(() => window.__mbw.card('night'));
  const held_up = await look(page);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(60);
  const held = await look(page);
  const still = held.x === held_up.x && held.y === held_up.y && held.spent === held_up.spent;
  say(size, 'a held arrow closes the card and does not walk', held.card_up === 0 && still,
    `(${held_up.x},${held_up.y}) ${held_up.spent} -> (${held.x},${held.y}) ${held.spent}`);
}

async function screens(size, page) {
  await press(page, 'm');
  say(size, 'the menu opens (m)', (await look(page)).menu === 1);
  await press(page, 'Enter');
  say(size, 'the map opens (first menu row)', (await look(page)).map_open === 1);
  await press(page, 'Escape');
  say(size, 'the map closes', (await look(page)).map_open === 0);
  for (let i = 0; i < 4; i++) await press(page, 'ArrowDown');
  await press(page, 'Enter');
  say(size, 'her page opens (under the Log)', (await look(page)).face === 1);
  await press(page, 'Escape');
  say(size, 'her page closes', (await look(page)).face === 0);
}

async function play(browser, server, dims) {
  const size = dims.join('x');
  const { context, page, errors } = await open_page(browser, server, dims);
  say(size, 'booted, the page has a title', (await page.title()).length > 0);
  say(size, 'the page fits the phone width', await page.evaluate((limit) => document.documentElement.scrollWidth <= limit, dims[0]));
  await walk(size, page);
  await card_any_key(size, page);
  await screens(size, page);
  const broken = process.env.BROKEN === '1';
  if (broken) say(size, 'BROKEN=1: a false assertion on purpose', (await look(page)).presses < 0, 'presses are not negative');
  say(size, 'no page error, no console error', errors.length === 0, errors.join(' | '));
  await context.close();
}

// The Station, staged and served on its own origin like the dock check does; the page's load bar goes when it has booted.
async function station(browser) {
  const stage = mkdtempSync(join(tmpdir(), 'station-smoke-'));
  try {
    const stdio = ['ignore', 'pipe', 'ignore'];
    const tree = execFileSync('bash', [join(root, 'tools/stage-station.sh'), stage], { stdio }).toString().trim();
    const server = await serve(tree, 0);
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await context.newPage();
    page.setDefaultTimeout(90000);
    const errors = collect_errors(page);
    await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/station/`);
    await page.evaluate(() => window.__st.ready);
    await page.waitForFunction(() => document.getElementById('bootBar').hidden);
    say('station', 'the Station boots (its load bar is gone)', true);
    say('station', 'no page error, no console error', errors.length === 0, errors.join(' | '));
    await context.close();
    server.close();
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

const server = await serve(root, 0);
const browser = await chromium.launch();
try {
  for (const dims of SIZES) await play(browser, server, dims);
  await station(browser);
} finally {
  await browser.close();
  server.close();
}
console.log(failures === 0 ? 'browser-smoke: ok' : `browser-smoke: ${failures} failed`);
process.exitCode = failures === 0 ? 0 : 1;
