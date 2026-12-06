// The played test of the long Call, in headless Chromium, on the real page (a local folder, or a URL with --url), against the reference's own page (the pinned game, ref-unpack.sh) on the same seed and place:
//  Call held 700 ms (the reference's PEEK_MS is 400) shows the whole place and nothing in the game moves: no Call, no light spent, no veil lifted, no step; the key let go brings the walk back at once.
//  Call let go before 400 ms is a Call, fired on its release (one Call, one tick of light); a keyboard's repeat while it is held starts no second hold and no second Call.
//  The pad's Call button does the same (mouse down and up on it). Other keys pressed while the peek is up are consumed.
// The same hold is made on the reference and on the rewrite, and what each shows is compared as the two games count it.
// usage: node parity/play-hold.mjs [--url <page url>] [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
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
const HOLD_MS = 700;
const TAP_MS = 150;
const CALL_LIMIT_MS = 30000;
const NEW_KEYS = ['Enter', 'Enter', 'ArrowUp', 'ArrowUp', 'ArrowUp'];   // set out, start here, three steps in the first place
let bad = 0;
const errors = [];
const say = (what, want, got) => { bad += 1; console.error(`${what}: want ${JSON.stringify(want)}; got ${JSON.stringify(got)}`); };
const same = (what, want, got) => { if (JSON.stringify(want) !== JSON.stringify(got)) say(what, want, got); };
const wait = (page, ms) => page.waitForTimeout(ms);
if (stills) mkdirSync(stills, { recursive: true });

const server = await serve(root, 0);
const refServer = await serve(REF_TREE, 0);
const browser = await chromium.launch();

async function openRewrite() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  for (const k of NEW_KEYS) await page.keyboard.press(k);
  return page;
}

async function openReference() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${refServer.address().port}/prototypes/exploration/index.html?seed=1`);
  await wait(page, 1500);
  for (let tries = 0; tries < 40; tries++) {
    await page.evaluate(() => { window.__mb.startExpedition('weather', 196); });
    await wait(page, 1500);
    if (await page.evaluate(() => !!window.__mb.S.exp)) break;
  }
  await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures(); });
  await wait(page, 1200);
  return page;
}

// What each game counts of a Call and a hold: the Calls made, the light spent, the tile, and whether the peek is up.
const mineOf = async (page) => page.evaluate(() => { const r = window.__mbw.look(); return { calls: r.calls, spent: r.spent, x: r.x, y: r.y, peek: r.peek, seen: r.seen.reduce((n, row) => n + row.toString(2).split('1').length - 1, 0) }; });
const refOf = async (page) => page.evaluate(() => { const m = window.__mb; const e = m.S.exp; return { calls: e.stats.calls || 0, spent: m.S.day.spent, x: e.patch.x, y: e.patch.y, peek: m.RT.view && m.RT.view.kind === 'peek' ? 1 : 0, seen: 0 }; });

// One hold of ms milliseconds on the keyboard, the state read in the middle of it and after it.
// A Call is made on the release; the reference, slow under load, can take longer than a fixed wait to make it, so a tap (calls_after set) reads on only once the Calls count has reached that number.
async function held(page, read, ms, repeats, calls_after) {
  await page.keyboard.down('c');
  for (let i = 0; i < repeats; i++) await page.keyboard.down('c');   // the keyboard's repeat
  await wait(page, ms);
  const during = await read(page);
  await page.keyboard.up('c');
  await wait(page, 150);
  const end = Date.now() + CALL_LIMIT_MS;
  while (calls_after !== undefined && (await read(page)).calls < calls_after && Date.now() < end) await wait(page, 100);
  return { during, after: await read(page) };
}

try {
  const mine = await openRewrite();
  const ref = await openReference();
  const m0 = await mineOf(mine);
  const r0 = await refOf(ref);
  same('before: no Call yet, no peek', [0, 0], [m0.calls, m0.peek]);
  same('the reference before: no Call yet, no peek', [0, 0], [r0.calls, r0.peek]);

  // 1. a long hold: the peek is up while it is held, nothing in the game moved, and it is gone when let go
  const hm = await held(mine, mineOf, HOLD_MS, 4);
  if (stills) { await mine.keyboard.down('c'); await wait(mine, HOLD_MS); await mine.screenshot({ path: join(stills, 'rewrite-peek.png') }); await mine.keyboard.up('c'); await wait(mine, 150); }
  const hr = await held(ref, refOf, HOLD_MS, 4);
  if (stills) { await ref.keyboard.down('c'); await wait(ref, HOLD_MS); await ref.screenshot({ path: join(stills, 'reference-peek.png') }); await ref.keyboard.up('c'); await wait(ref, 250); }
  same('rewrite: the peek is up while Call is held', 1, hm.during.peek);
  same('reference: the peek is up while Call is held', 1, hr.during.peek);
  same('rewrite: nothing moved during the hold', [m0.calls, m0.spent, m0.x, m0.y, m0.seen], [hm.during.calls, hm.during.spent, hm.during.x, hm.during.y, hm.during.seen]);
  same('reference: nothing moved during the hold', [r0.calls, r0.spent, r0.x, r0.y], [hr.during.calls, hr.during.spent, hr.during.x, hr.during.y]);
  same('rewrite: after the hold the walk is back and no Call was made', [0, m0.calls, m0.spent], [hm.after.peek, hm.after.calls, hm.after.spent]);
  same('reference: after the hold the walk is back and no Call was made', [0, r0.calls, r0.spent], [hr.after.peek, hr.after.calls, hr.after.spent]);

  // 2. a quick tap is a Call, fired on release; a tap held under the hold time is one Call
  const tm = await held(mine, mineOf, TAP_MS, 0, m0.calls + 1);
  const tr = await held(ref, refOf, TAP_MS, 0, r0.calls + 1);
  same('rewrite: a quick tap is one Call', [m0.calls + 1, 0], [tm.after.calls, tm.after.peek]);
  same('reference: a quick tap is one Call', [r0.calls + 1, 0], [tr.after.calls, tr.after.peek]);
  same('both games spend the same light on the Call', tr.after.spent - r0.spent, tm.after.spent - m0.spent);

  // 3. a key pressed while the peek is up is consumed: no step is made
  await mine.keyboard.down('c');
  await wait(mine, HOLD_MS);
  await mine.keyboard.press('ArrowUp');
  const consumed = await mineOf(mine);
  await mine.keyboard.up('c');
  await wait(mine, 150);
  same('rewrite: a key pressed during the peek makes no step', [tm.after.x, tm.after.y, 1], [consumed.x, consumed.y, consumed.peek]);

  // 4. the pad's Call button, held and tapped
  const button = mine.locator('#pad [data-key="call"]');
  const box = await button.boundingBox();
  const mx = box.x + box.width / 2;
  const my = box.y + box.height / 2;
  await mine.mouse.move(mx, my);
  await mine.mouse.down();
  await wait(mine, HOLD_MS);
  const padDuring = await mineOf(mine);
  await mine.mouse.up();
  await wait(mine, 150);
  const padAfter = await mineOf(mine);
  same('rewrite: the pad button held shows the peek and spends nothing', [1, tm.after.calls, 0], [padDuring.peek, padDuring.calls, padAfter.peek]);
  await mine.mouse.down();
  await wait(mine, TAP_MS);
  await mine.mouse.up();
  await wait(mine, 150);
  const padTap = await mineOf(mine);
  same('rewrite: the pad button tapped is one Call', [tm.after.calls + 1, 0], [padTap.calls, padTap.peek]);

  // 5. the peek is not the Case or the menu: with the menu open Call is a plain press (here a key of the menu), no peek
  await mine.keyboard.press('Escape');
  await mine.keyboard.down('c');
  await wait(mine, HOLD_MS);
  const inMenu = await mineOf(mine);
  await mine.keyboard.up('c');
  same('rewrite: no peek over the menu', 0, inMenu.peek);

  console.log(`long Call: rewrite ${JSON.stringify({ held: hm.during, tap: tm.after })}; reference ${JSON.stringify({ held: hr.during, tap: tr.after })}; page errors ${JSON.stringify(errors)}`);
  process.exitCode = bad === 0 && errors.length === 0 ? 0 : 1;
} finally { await browser.close(); server.close(); refServer.close(); }
