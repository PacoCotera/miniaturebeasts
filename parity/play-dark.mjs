// The played test of the dark Probe (rewrite-weather-dark-2), in headless Chromium on the real page served from this folder (the test hook `dark` exists only on the local page): set out, walk two tiles from the flag, one plate
// left with the band over him and a stray aimed at his tile; a Call lets the stray land: the last plate goes and the Probe is dark (the pod-less hold loses nothing here, the box says he is dark). A second Call is refused
// ("Probe dark", nothing spent). He walks back to the flag; End (the menu, the Case, the tick) is the break's card. Stills of each step go to the folder given.
// usage: node parity/play-dark.mjs <out-folder>      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const out_dir = process.argv[2];
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPORT_BREAK = 5;
let bad = 0;
const say = (what, ok, detail) => { if (!ok) bad += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ' ' + detail : ''}`); };
if (out_dir) mkdirSync(out_dir, { recursive: true });

const server = await serve(root, 0);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 450, height: 600 }, reducedMotion: 'reduce' });
const errors = [];
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
const look = () => page.evaluate(() => window.__mbw.look());
const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(260); return look(); };
const shot = async (name) => { if (out_dir) writeFileSync(join(out_dir, `dark-${name}.png`), Buffer.from((await page.evaluate(() => document.getElementById('screen').toDataURL('image/png'))).split(',')[1], 'base64')); };

await key('Enter');
let r = await key('Enter');
const flag = [r.x, r.y];
say('set out into a place', r.phase === 2, `(phase ${r.phase})`);
r = await key('ArrowUp');
r = await key('ArrowUp');
say('he stands two tiles from the flag', r.y === flag[1] - 2, `(y ${r.y}, flag ${flag[1]})`);
await page.evaluate(() => window.__mbw.dark());
r = await look();
say('one plate left', r.exp_shield === 1, `(plates ${r.exp_shield})`);
r = await key('c');
say('the stray took the last plate', r.exp_shield === 0, `(plates ${r.exp_shield})`);
await shot('1-goes-dark');
const goes = r.msg;
say('the box says something new', goes > 0, `(msg ${goes})`);
const spent = r.spent;
r = await key('c');
say('a Call is refused: nothing spent', r.spent === spent, `(spent ${spent} -> ${r.spent}, msg ${r.msg})`);
say('the refusal is another line than the first', r.msg !== goes, `(msg ${r.msg})`);
await shot('2-refused');
r = await key('ArrowDown');
r = await key('ArrowDown');
say('he is back at the flag', r.x === flag[0] && r.y === flag[1], `(${r.x},${r.y})`);
await shot('3-at-flag');
r = await key('m');
r = await key('ArrowDown');   // the place's menu has the Map first (rewrite-map-1): End expedition is one row down
say('the menu opens', r.menu === 1);
r = await key('Enter');
say('End opens the Case', r.end_case === 1, `(end_case ${r.end_case})`);
await shot('4-case');
r = await key('Enter');
say('the break: its report kind', r.report === REPORT_BREAK || r.report === 6, `(report ${r.report}, phase ${r.phase})`);
await page.waitForTimeout(1200);
await shot('5-break-card');
say('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
server.close();
process.exit(bad === 0 ? 0 : 1);
