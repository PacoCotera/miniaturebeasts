// Stills of one of his saves opened on both games, the reference beside the rewrite, 450 x 600 each: as opened, and after the replay's presses. The reference page is the pinned commit with the save put where
// it loads a save from; the rewrite's page is handed the same file through its file chooser. Both play the replay's keys (record-ref-8.mjs); the reference's storm is switched off as the recorder did.
// usage: node parity/shoot-save-8.mjs <old save file> <replay.json> <out folder> [--url <rewrite page url>]      PW_DIR names the folder with node_modules/playwright     then: python3 parity/beside.py <folder> 000 <n>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const url = flag('--url');
const plain = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const [save_file, replay_path, out_dir] = plain;
const doc = JSON.parse(readFileSync(replay_path, 'utf8'));
const save_text = readFileSync(save_file, 'utf8');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const name = (who, n) => join(out_dir, `${who}-${String(n).padStart(3, '0')}.png`);
mkdirSync(out_dir, { recursive: true });
const browser = await chromium.launch();

async function shoot_reference() {
  const server = await serve(REF_TREE, 0);
  try {
    const context = await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' });
    await context.addInitScript((text) => { window.localStorage.setItem('mb-save-v8', text); }, save_text);   // the shared save of earlier builds: the page of Companion A reads it where it is
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/prototypes/exploration/index.html`);
    await page.waitForTimeout(2500);
    await page.evaluate(() => { const m = window.__mb; m.RT.artHold = false; m.S.exp.storm = null; m.S.exp.hadStorm = true; m.S.exp.tripStorm = null; m.FX.card = null; });
    const shot = async (n) => { await page.waitForTimeout(700); writeFileSync(name('reference', n), Buffer.from((await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))).split(',')[1], 'base64')); };
    await page.waitForFunction(() => window.__mb.placeHave(String(window.__mb.S.exp.patch.key)), null, { timeout: 30000 });
    await shot(0);
    // a place the page has not fetched yet is "not aboard" and the key waits for it (the node harness makes places on the spot; the browser fetches them)
    for (let i = 0; i < doc.steps.length; i++) {
      for (let tries = 0; tries < 40; tries++) {
        try { await page.evaluate((k) => window.__mb.act(k), doc.steps[i].key); break; } catch (e) {
          if (!/not aboard/.test(e.message) || tries === 39) throw e;
          await page.waitForTimeout(400);
        }
      }
      await page.waitForTimeout(450);   // the page locks its keys for a moment after a step
    }
    await page.evaluate(() => { window.__mb.FX.card = null; });
    await shot(doc.steps.length);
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
    await page.setInputFiles('#open-save', save_file);
    await page.waitForFunction(() => document.getElementById('leftout').textContent.startsWith('Opened'), null, { timeout: 30000 });
    const shot = async (n) => { await page.waitForTimeout(300); writeFileSync(name('rewrite', n), await page.locator('#screen').screenshot()); };
    await shot(0);
    await page.keyboard.press('i');   // the Case: what he carries came with the save
    await page.waitForTimeout(300);
    writeFileSync(join(out_dir, 'rewrite-case.png'), await page.locator('#screen').screenshot());
    await page.keyboard.press('i');
    let prev = doc.start.cr.filter((q) => q.sp === 0);
    for (const s of doc.steps) {
      await page.evaluate((list) => window.__mbw.stand(list), prev.map((q) => [q.id, q.x, q.y, q.face]));
      await page.keyboard.press(KEY[s.key]);
      prev = s.cr.filter((q) => q.sp === 0);
    }
    await page.evaluate((list) => window.__mbw.stand(list), prev.map((q) => [q.id, q.x, q.y, q.face]));
    await shot(doc.steps.length);
    console.log('rewrite page errors: ' + JSON.stringify(errors));
  } finally { if (server) server.close(); }
}

const side = flag('--side') || 'both';   // 'new' keeps the reference's stills already taken
try { if (side !== 'new') await shoot_reference(); await shoot_rewrite(); } finally { await browser.close(); }
