// The played proof of her sleep tell (rewrite-her-sleep-tell-1), in headless Chromium on the real pages: an old save at dusk with a named Loika at her bed within ten tiles. The reference's page and the rewrite's page
// each open the same save (the reference reads it as it is, the rewrite through the converter), press the same recorded keys up to the press the reference's box says her tell, and a still of each is taken at that press.
// Printed: the box's words on each side, the veil's rows on each side (the line between them lifted), and whether both are equal. The stills go to the folder; parity/diff-still.py compares them.
// usage: node parity/play-sleep-tell.mjs <old save file> <replay.json> <out folder> <press> [--url <rewrite page url>]      PW_DIR names the folder with node_modules/playwright
// The replay is one parity/record-ref-12.mjs wrote (.scratch/parity12/, never committed); the save is read, never written.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { REF_TREE } from './ref-plain.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { codec_write } from '../src/store/save/codec.mjs';
import { MSG_HAB_TELL } from '../src/data/codes.mjs';
import { habit_tell_line } from '../src/ui/habit-lines.mjs';

const WORDS_TELL = habit_tell_line({ msg_a: 0 });   // the first want: her coat

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const url_at = args.indexOf('--url');
const url = url_at >= 0 ? args[url_at + 1] : null;
const plain = args.filter((a, i) => url_at < 0 || (i !== url_at && i !== url_at + 1));
const [save_file, replay_file, out, press_arg] = plain;
const at = Number(press_arg);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', call: 'c', confirm: 'Enter' };
const STORE_KEY = 'mbrw-companion-save-1';
const doc = JSON.parse(readFileSync(replay_file, 'utf8'));
const text = readFileSync(save_file, 'utf8');
const keys = doc.steps.slice(0, at).map((s) => s.key);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
// The canvas at its own size (450 x 600), as the other stills are taken.
async function still(page, name) {
  const data = await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'));
  writeFileSync(join(out, name), Buffer.from(data.split(',')[1], 'base64'));
}
const rew_server = url ? null : await serve(root, 0);
const ref_server = await serve(REF_TREE, 0);
let bad = 0;
try {
  // the reference: the save under its own key; every key through the page's own act()
  const rctx = await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' });
  await rctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, ['mb-save-v8', text]);
  const ref = await rctx.newPage();
  await ref.goto(`http://127.0.0.1:${ref_server.address().port}/prototypes/exploration/index.html`);
  for (let n = 0; n < 60; n++) {   // the place is fetched: its act() asks for it aboard
    await ref.waitForTimeout(500);
    if (await ref.evaluate(() => { try { return !!(window.__mb.S.exp && window.__mb.S.exp.patch && window.__mb.layout(window.__mb.S.exp.patch.key)); } catch (e) { return false; } })) break;
  }
  await ref.evaluate(() => { window.__mb.RT.artHold = false; });
  for (const k of keys) { await ref.evaluate((key) => window.__mb.act(key), k); await ref.waitForTimeout(250); }
  await ref.waitForTimeout(600);
  const ref_state = await ref.evaluate(() => { const m = window.__mb; return { msg: m.S.exp ? String((m.FX && m.FX.msg) || '') : '', rows: (m.S.seen.tile[m.S.exp.patch.key] || []).slice() }; });
  await still(ref, `reference-${at}.png`);

  // the rewrite: the converted record under its key
  const record = save_convert(JSON.parse(text), Date.UTC(2026, 11, 1)).record;
  const wctx = await browser.newContext({ viewport: { width: 450, height: 600 } });
  await wctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, [STORE_KEY, codec_write(record)]);
  const page = await wctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url || `http://127.0.0.1:${rew_server.address().port}/src/index.html`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
  const look = () => page.evaluate(() => window.__mbw.look());
  for (let tries = 0; tries < 4 && (await look()).phase !== 2; tries++) await page.keyboard.press('Enter');
  for (const k of keys) { await page.keyboard.press(KEY[k]); await page.waitForTimeout(260); }
  await page.waitForTimeout(500);
  const now = await look();
  await still(page, `rewrite-${at}.png`);

  const rows_ok = ref_state.rows.every((v, y) => (v >>> 0) === now.seen[y]);
  console.log('reference box: ' + JSON.stringify(ref_state.msg));
  console.log('rewrite box:   code ' + now.msg + ' (' + MSG_HAB_TELL + ' is her tell: "' + WORDS_TELL + '")');
  console.log('veil rows: ' + (rows_ok ? 'equal' : 'DIFFER') + '; tile (' + now.x + ', ' + now.y + ')');
  if (!rows_ok) bad += 1;
  if (now.msg !== MSG_HAB_TELL || ref_state.msg !== WORDS_TELL) bad += 1;   // the page's look() gives the box's code, its words are on the still
  if (errors.length > 0) { bad += 1; console.error('page errors: ' + JSON.stringify(errors.slice(0, 3))); }
} finally { await browser.close(); if (rew_server) rew_server.close(); ref_server.close(); }
console.log(bad === 0 ? 'PLAYED SLEEP TELL OK' : bad + ' PROBLEMS');
process.exitCode = bad === 0 ? 0 : 1;
