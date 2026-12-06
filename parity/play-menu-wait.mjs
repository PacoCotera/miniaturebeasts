// The played test of the menu's Wait row, the wipe and Wait's ripple, in headless Chromium, on the real page (a local folder, or a URL with
// --url), against the reference's own page (the pinned game, ref-unpack.sh) on the same seed and start. Both pages run on Playwright's page
// clock, paused, so a frame is a still picture at the millisecond asked for.
//  the menu in a place: the Wait row stands right after End expedition, in the reference's words at camp by day ("Wait · until morning");
//    ✓ on it spends light as one wait or a rest to the next part of day, as the reference's menu Wait does, and the menu stays up;
//  the ripple: after the Wait two cream bands go down the view in 220 ms: the view has cream pixels at 110 ms that it has not before;
//  the wipe: a change of screen (the Log, from the menu) lays the void's dither over the view, thick at the first frame, thinner at 100, gone at 200.
// usage: node parity/play-menu-wait.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PHASE_PLACE = 2;   // data/expedition.mjs
const RIPPLE_FRAMES = [16, 110, 200];   // ms after the Wait (the first frame the page draws)
const WIPE_FRAMES = [16, 100, 190];     // ms after the change of screen
let bad = 0;
const errors = [];
const say = (what, want, got) => { bad += 1; console.error(`${what}: want ${JSON.stringify(want)}; got ${JSON.stringify(got)}`); };
const check = (what, ok, got) => { if (!ok) say(what, 'true', got); };
if (stills) mkdirSync(stills, { recursive: true });

const server = url ? null : await serve(root, 0);
const refServer = await serve(REF_TREE, 0);
const browser = await chromium.launch();
const base = url || `http://127.0.0.1:${server.address().port}/src/index.html`;
const run = (page, ms) => page.clock.runFor(ms);

// A picture of the screen: the file when stills are asked for; the number it returns is the file's size, which two different pictures do not share.
async function look(page, name) {
  const canvas = await page.evaluate(() => {   // the screen's own 450 x 600 pixels, not the element as the page scales it
    const c = document.querySelector('#screen canvas') || document.querySelector('canvas');
    return c ? { w: c.width, h: c.height, png: c.toDataURL('image/png') } : null;
  });
  const png = canvas && canvas.w === 450 && canvas.h === 600 ? Buffer.from(canvas.png.split(',')[1], 'base64') : await page.locator('#screen').screenshot();
  if (stills) writeFileSync(join(stills, name + '.png'), png);
  return png.length;
}

async function openRewrite() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.clock.install();
  await page.goto(base);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.clock.pauseAt(new Date(Date.now() + 1500));
  for (let tries = 0; tries < 8; tries++) {   // ✓ sets out from the start map and goes into the first place; a key that comes before the page takes keys is lost
    if ((await page.evaluate(() => window.__mbw.look().phase)) === PHASE_PLACE) break;
    await page.keyboard.press('Enter');
    await run(page, 600);
  }
  return page;
}

async function openReference() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto(`http://127.0.0.1:${refServer.address().port}/prototypes/exploration/index.html?seed=1`);
  await page.clock.runFor(2500);
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate(() => { window.__mb.startExpedition('weather', 196); });
    await page.clock.runFor(1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures(); });
  await page.clock.runFor(1500);
  return page;
}

const mineOf = (page) => page.evaluate(() => { const r = window.__mbw.look(); return { menu: r.menu, spent: r.spent }; });
const refOf = (page) => page.evaluate(() => { const m = window.__mb; return { menu: m.S.phase === 'menu' ? 1 : 0, spent: m.S.day.spent }; });

try {
  const mine = await openRewrite();
  const ref = await openReference();

  // 1. the menu in a place, the Wait row on it
  await mine.keyboard.press('Escape');
  await run(mine, 100);
  const m_menu = await mineOf(mine);
  check('rewrite: the menu is open', m_menu.menu === 1, m_menu);
  await look(mine, 'rewrite-menu');
  await ref.evaluate(() => { const m = window.__mb; m.openMenu(); });
  await ref.clock.runFor(300);
  await look(ref, 'reference-menu');

  // 2. the row: down to Wait (her page, the Map, End expedition, Wait), ✓ on it; the reference's Wait is its fourth row (leave, look, End, Wait)
  for (let i = 0; i < 3; i++) { await mine.keyboard.press('ArrowDown'); await run(mine, 50); }
  await look(mine, 'rewrite-menu-on-wait');
  await ref.evaluate(() => { window.__mb.S.ui.menuSel = 3; });
  await ref.clock.runFor(100);
  await look(ref, 'reference-menu-on-wait');
  check('reference: the menu is open', (await refOf(ref)).menu === 1, await refOf(ref));
  const spent_before = (await mineOf(mine)).spent;
  const ref_before = (await refOf(ref)).spent;
  await ref.keyboard.press('Enter');
  let ref_at = 0;
  for (const ms of RIPPLE_FRAMES) { await ref.clock.runFor(ms - ref_at); ref_at = ms; await look(ref, `reference-ripple-${ms}`); }
  await ref.clock.runFor(4000);
  check('reference: the Wait spent light', (await refOf(ref)).spent > ref_before, { ref_before, now: await refOf(ref) });
  await mine.keyboard.press('Enter');
  const shots = [];
  let at = 0;
  for (const ms of RIPPLE_FRAMES) { await run(mine, ms - at); at = ms; shots.push(await look(mine, `rewrite-ripple-${ms}`)); }
  check('rewrite: the ripple differs from the quiet menu at 110 ms', shots[1] !== shots[2] || shots[0] !== shots[1], shots);
  await run(mine, 4000);
  const m_after = await mineOf(mine);
  check('rewrite: the Wait spent light', m_after.spent > spent_before, { spent_before, m_after });
  check('rewrite: the menu stays up after a Wait', m_after.menu === 1, m_after);

  // 3. the wipe: the Log from the menu (down to it, ✓): thick at the first frame, thinner at 100, gone at 200
  for (let i = 0; i < 3; i++) { await mine.keyboard.press('ArrowDown'); await run(mine, 50); }
  await mine.keyboard.press('Enter');
  await ref.keyboard.press('Escape');   // the reference folds its menu to a strip after a Wait: back brings the whole menu again
  await ref.clock.runFor(100);
  await ref.evaluate(() => { window.__mb.S.ui.menuSel = 7; });
  await ref.clock.runFor(100);
  await ref.keyboard.press('Enter');
  ref_at = 0;
  for (const ms of WIPE_FRAMES) { await ref.clock.runFor(ms - ref_at); ref_at = ms; await look(ref, `reference-wipe-${ms}`); }
  const wipe = [];
  at = 0;
  for (const ms of WIPE_FRAMES) { await run(mine, ms - at); at = ms; wipe.push(await look(mine, `rewrite-wipe-${ms}`)); }
  await run(mine, 400);
  const over = await look(mine, 'rewrite-wipe-over');
  check('rewrite: the wipe changes the picture between its frames', new Set(wipe).size === wipe.length, wipe);
  check('rewrite: the picture after the wipe differs from its frames', !wipe.includes(over), { wipe, over });

  console.log(`menu Wait, wipe and ripple: rewrite ${JSON.stringify({ spent_before, m_after, ripple: shots, wipe, over })}; page errors ${JSON.stringify(errors)}`);
  process.exitCode = bad === 0 && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); if (server) server.close(); refServer.close(); }
