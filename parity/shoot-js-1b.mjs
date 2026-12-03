// The map's stills on the LIVE JS game (the reference f901589 as deployed: https://miniaturebeasts.com/play/exploration/?embed&seed=<n>), at 450 x 600, one pixel a pixel, by the same keys the rewrite's player presses.
// The page picks no seed by chance here: the seed is in the URL. A step is a key press or a still: "k:<key>" (up, down, left, right, call, confirm, back, m), "s:<name>" saves a still of the page's own #screen canvas, "n:<count>:<key>" presses
// a key count times, "p:<name>" prints the game's phase, cell and the place's name to the log (what a pair is checked on), "x:<ms>" waits.
// usage: node parity/shoot-js-1b.mjs <out-folder> --seed <n> [--url <page url>] <step> [step ...]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const seed = Number(flag('--seed', 61));
const base = flag('--url', 'https://miniaturebeasts.com/play/exploration/?embed');
const plain = args.filter((a, i, all) => !['--url', '--seed'].includes(a) && !['--url', '--seed'].includes(all[i - 1]));
const [out_dir, ...steps] = plain;
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter', back: 'Escape', m: 'm' };

mkdirSync(out_dir, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}${base.includes('?') ? '&' : '?'}seed=${seed}`);
  await page.waitForFunction(() => window.__mb && window.__mb.S && window.__mb.S.seed !== undefined, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  const log = [];
  const moved = [];   // the keys of the walk that moved him, for the way back
  for (const step of steps) {
    const [kind, a, b] = step.split(':');
    if (kind === 's') {
      await page.waitForTimeout(300);
      const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
      writeFileSync(join(out_dir, a + '.png'), Buffer.from(url.split(',')[1], 'base64'));
    } else if (kind === 'h') {
      await page.keyboard.down(KEY.call); await page.waitForTimeout(900);
      const url = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
      writeFileSync(join(out_dir, a + '.png'), Buffer.from(url.split(',')[1], 'base64'));
      await page.keyboard.up(KEY.call);
    } else if (kind === 'k') { await page.keyboard.press(KEY[a]); await page.waitForTimeout(260); }
    else if (kind === 'n') { for (let i = 0; i < Number(a); i++) { await page.keyboard.press(KEY[b]); await page.waitForTimeout(160); } }
    else if (kind === 'x') await page.waitForTimeout(Number(a));
    else if (kind === 'w') {   // the page reads the land (about 30 s in a headless browser) before the expedition exists; wait for it and for the phase <b> (map, place)
      await page.waitForFunction((phase) => window.__mb.S.exp && window.__mb.S.phase === phase, b, { timeout: Number(a) });
      await page.waitForTimeout(1500);
    } else if (kind === 'r') {   // the menu's row whose id is <a>: put the cursor on it by the page's own list, then the check key
      const found = await page.evaluate((id) => { const m = window.__mb; const at = m.menuItems().findIndex((q) => q.id === id); if (at >= 0) m.S.ui.menuSel = at; return at; }, a);
      log.push('row ' + a + ' ' + (found >= 0 ? 'ok' : 'NOT FOUND'));
      await page.keyboard.press(KEY.confirm);
      await page.waitForTimeout(400);
    } else if (kind === 'g') {   // on the start map the cursor to the start place of realm cell <a> (the pad's Right steps to the next start), as the rewrite's own step of the same name
      const way = [KEY.right, KEY.down, KEY.left, KEY.up];   // this pad moves to the nearest start in a direction: try each, keep a direction while it moves
      let d = 0;
      for (let i = 0; i < 24; i++) {
        const was = await page.evaluate(() => window.__mb.S.ui.cur);
        if (was === Number(a)) break;
        await page.keyboard.press(way[d]);
        await page.waitForTimeout(200);
        if ((await page.evaluate(() => window.__mb.S.ui.cur)) === was) d = (d + 1) % 4;
        log.push('cursor ' + was + ' via ' + way[d]);
      }
      const now = await page.evaluate(() => window.__mb.S.ui.cur);
      log.push('cursor ' + now + (now === Number(a) ? ' ok' : ' NOT ' + a));
    } else if (kind === 'a') {   // the walk of the rewrite's run (parity/pair-rw-1b.mjs, its walk.json <a>) by the same rule: a key toward the heading (Right, Down, Left, Up in turn when it does not move him) until the same places are entered
      const walk = JSON.parse(readFileSync(a, 'utf8'));
      const heads = ['right', 'down', 'left', 'up'];
      const where = () => page.evaluate(() => { const e = window.__mb.S.exp; return e.pos + ':' + e.patch.x + ',' + e.patch.y; });
      let heading = 0;
      let idle = 0;
      let presses = 0;
      // The page's own key handler (window.__mb.act), one call a press: a real key press during the step's motion can be dropped by the page, and a dropped press is another walk.
      while (presses < 4000 && !(await page.evaluate((cells) => cells.every((c) => window.__mb.S.exp.entered.includes(c)), walk.cells))) {
        const before = await where();
        await page.evaluate((key) => window.__mb.act(key), heads[heading]);
        await page.waitForTimeout(Number(process.env.KEY_MS || 60));
        presses += 1;
        if ((await where()) === before) { idle += 1; heading = (heading + 1) % 4; if (idle > 60) { log.push('stuck'); break; } } else { idle = 0; moved.push(heads[heading]); }
      }
      log.push(`walk: ${presses} presses, places entered ${JSON.stringify(await page.evaluate(() => window.__mb.S.exp.entered))}, rewrite's ${JSON.stringify(walk.cells)}`);
    } else if (kind === 'u') {   // the way back: the keys that moved him, reversed
      const OPPOSITE = { right: 'left', left: 'right', up: 'down', down: 'up' };
      for (let i = moved.length - 1; i >= 0; i--) { await page.evaluate((key) => window.__mb.act(key), OPPOSITE[moved[i]]); await page.waitForTimeout(Number(process.env.KEY_MS || 60)); }
      log.push('way back: ' + moved.length + ' presses, now in ' + (await page.evaluate(() => window.__mb.S.exp.pos)));
    } else if (kind === 'm') log.push('menu ' + JSON.stringify(await page.evaluate(() => window.__mb.menuItems().map((q) => q.id))));
    else if (kind === 'p') {
      const st = await page.evaluate(() => {
        const m = window.__mb;
        const e = m.S.exp;
        return { phase: m.S.phase, seed: m.S.seed, expN: m.S.expN, cell: e ? e.pos : null, at: e && e.patch ? [e.patch.x, e.patch.y] : null, placesWord: e ? e.tripPlaces : null, entered: e ? e.entered : null };
      });
      log.push(a + ' ' + JSON.stringify(st));
    } else throw new Error('step ' + step);
  }
  writeFileSync(join(out_dir, 'js.log'), log.join('\n') + '\nerrors ' + JSON.stringify(errors) + '\n');
  console.log(log.join('\n'));
  console.log('errors ' + JSON.stringify(errors).slice(0, 200));
} finally { await browser.close(); }
