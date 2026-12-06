// Stills of the day's light, the reference beside the rewrite, at 450 x 600: the reference's page (pinned commit) and the rewrite's page each stand in the same place (seed 1, cell 196), make one Call at the
// start of the day, then let the day's light pass without an act to each given count and take a still. The reference's fixture is 1c's: its one bush kept, no creatures or pods.
// usage: node parity/shoot-day-2.mjs <out-folder> <light spent, comma separated> [--url <rewrite page url>] [--walk <keys, comma separated>] [--side ref|new|both]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const walk = (flag('--walk') || '').split(',').filter(Boolean);
const side = flag('--side') || 'both';
const plain = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [out_dir, spent_arg] = plain;
const spents = spent_arg.split(',').map(Number);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const CELL = 196;

mkdirSync(out_dir, { recursive: true });
const browser = await chromium.launch();
const name = (who, n) => join(out_dir, `${who}-${String(n).padStart(3, '0')}.png`);

async function shoot_reference() {
  const server = await serve(REF_TREE, 0);
  try {
    const page = await (await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/exploration/index.html?seed=1`);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__mb.RT.artHold = false; });
    for (let tries = 0; tries < 40; tries++) {
      await page.evaluate((cell) => { window.__mb.startExpedition('weather', cell); }, CELL);
      await page.waitForTimeout(1500);
      if (await page.evaluate(() => !!window.__mb.S.exp)) break;
    }
    await page.evaluate(() => { const m = window.__mb; m.S.exp.storm = null; m.S.exp.hadStorm = false; m.enterPatch(); m.S.exp.fog = null; m.S.exp.storm = null; });
    await page.waitForTimeout(800);
    await page.evaluate((keep) => {
      const m = window.__mb, lay = m.curLay();
      m.S.day.spent = 0;
      if (!keep) lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b'));
      m.S.pods.length = 0; m.S.cr.length = 0; m.curLive().cr.length = 0; m.indexCreatures();
    }, args.includes('--keep-feats'));
    await page.waitForTimeout(400);
    for (const k of walk) { await page.evaluate((key) => window.__mb.act(key), k); await page.waitForTimeout(300); }
    await page.evaluate(() => window.__mb.act('call'));
    await page.waitForTimeout(500);
    const at = await page.evaluate(() => { const P = window.__mb.S.exp.patch; return { x: P.x, y: P.y, spent: window.__mb.S.day.spent }; });
    console.log('reference stands at ' + JSON.stringify(at));
    for (const n of spents) {
      await page.evaluate((v) => { window.__mb.S.day.spent = v; }, n);
      await page.waitForTimeout(700);
      const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
      writeFileSync(name('reference', n), Buffer.from(data.split(',')[1], 'base64'));
    }
    console.log('reference page errors: ' + JSON.stringify(errors));
  } finally { server.close(); }
}

async function shoot_rewrite() {
  const server = url ? null : await serve(root, 0);
  try {
    const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url || `http://127.0.0.1:${server.address().port}/src/index.html`);
    await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
    const look = () => page.evaluate(() => window.__mbw.look());
    for (let tries = 0; tries < 4 && (await look()).phase !== 2; tries++) await page.keyboard.press(KEY.confirm);
    for (const k of walk) await page.keyboard.press(KEY[k]);
    await page.keyboard.press(KEY.call);
    const at = await look();
    console.log('rewrite stands at ' + JSON.stringify({ x: at.x, y: at.y, spent: at.spent, phase: at.phase, cell: at.cell }));
    let have = at.spent;
    for (const n of spents) {
      if (n > have) await page.evaluate((v) => window.__mbw.spend(v), n - have);
      have = Math.max(have, n);
      await page.waitForTimeout(250);
      const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));   // the canvas as drawn, 450 x 600, as the reference's still is
      writeFileSync(name('rewrite', n), Buffer.from(data.split(',')[1], 'base64'));
    }
    console.log('rewrite page errors: ' + JSON.stringify(errors));
  } finally { if (server) server.close(); }
}

try {
  if (side !== 'new') await shoot_reference();
  if (side !== 'ref') await shoot_rewrite();
} finally { await browser.close(); }
