// Stills of the effects on the reference's page and on the rewrite's, at the same place, tile and age of the effect, for the beside-it look (parity/beside-10.py). Both stand at the start of cell 196 of
// seed 1 with motion on. The reference gets the effect its own way (its FX record, as fxJuice and the Call make it); the rewrite gets the event through its table (the test tool `emit`), then both are
// made `age` ms old before the shot, so the frame is the same. Writes ref-<name>.png and rw-<name>.png at 450 x 600.
// usage: node parity/shoot-fx-10.mjs <out-folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const [out] = process.argv.slice(2);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(out, { recursive: true });
const server = await serve(root, 0);
const refServer = await serve(REF_TREE, 0);
const browser = await chromium.launch();
const wait = (page, ms) => page.waitForTimeout(ms);
const EV = { took_pod: 12, called: 3, took_left: 13 };

async function openReference() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 600 } })).newPage();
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

async function openRewrite() {
  const page = await (await browser.newContext({ viewport: { width: 450, height: 800 } })).newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
  await page.keyboard.press('Enter');
  await wait(page, 60);
  await page.keyboard.press('Enter');
  await wait(page, 600);
  return page;
}

const ref = await openReference();
const rw = await openRewrite();
const grab = async (page, name) => { const url = await page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return document.getElementById('screen').toDataURL('image/png'); }); writeFileSync(join(out, name + '.png'), Buffer.from(url.split(',')[1], 'base64')); };
const refShot = (name) => grab(ref, 'ref-' + name);
const rwShot = (name) => grab(rw, 'rw-' + name);

// the burst and the pod's chip at the tile the explorer faces, at the frames 0, 1, 2 and 3 (their middles)
for (const f of [0, 1, 2, 3]) {
  const age = 80 * f + 25;
  await ref.evaluate((a) => { const m = window.__mb, P = m.S.exp.patch, now = performance.now(); m.FX.bursts.push({ x: P.x, y: P.y - 1, at: now - a }); m.FX.floats.push({ x: P.x, y: P.y - 1, text: '', icon: 'pod', at: now - a }); }, age);
  await refShot(`burst-${f}`);
  await rw.evaluate(([k, a]) => { window.__mbw.emit(k, 0, 0, 0, 0); window.__mbw.age(a); }, [EV.took_pod, age]);
  await rwShot(`burst-${f}`);
  await wait(ref, 1500);
  await wait(rw, 1500);
}
// the Call's ring about 120 ms out: a real Call on each page (the reference's act('call'), the rewrite's C key)
await ref.evaluate(() => { window.__mb.act('call'); });
await wait(ref, 100);
await refShot('pulse');
await rw.keyboard.press('c');
await wait(rw, 100);
await rwShot('pulse');
// what a take leaves in the counter: the +3 chip, the count climbing and its bracket (the reference's addMat)
await wait(ref, 1500);
await wait(rw, 1500);
await ref.evaluate(() => { const m = window.__mb, P = m.S.exp.patch; m.S.exp.cargo.s += 3; m.FX.floats.push({ x: P.x, y: P.y - 1, text: '+3', icon: 'essence', at: performance.now() - 200 }); m.FX.pops.s = performance.now() - 200; });
await wait(ref, 90);
await refShot('counter');
await rw.evaluate(([k, a, b, m, n]) => { window.__mbw.emit(k, a, b, m, n); window.__mbw.age(200); }, [EV.took_left, 2, 3, 2, 3]);
await wait(rw, 90);
await rwShot('counter');
await browser.close();
server.close();
refServer.close();
