// The played test of a buried pod (rewrite-buried-pods-2), in headless Chromium on the real page served from this folder (the test hook `bury` exists only on the local page): a new game, a returned pod buried hidden
// three tiles behind him, on a tile he walked (what the first visit to its place leaves), the pod is not in the world until a Call: not drawn, no word for it; a Call finds it (outlined); he walks up to it, the check button reads
// "Dig up the pod" (CHECK_DIG_POD), he digs it up and carries it (the Case holds one pod, buried).
// usage: node parity/play-buried.mjs [--stills <folder>]      PW_DIR names the folder with node_modules/playwright
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright'));
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const stills = flag('--stills');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_DIG_POD = 31;
let bad = 0;
const say = (what, want, got) => { if (JSON.stringify(want) !== JSON.stringify(got)) { bad += 1; console.error(`${what}: want ${JSON.stringify(want)}; got ${JSON.stringify(got)}`); } else console.log(`ok ${what}`); };
if (stills) mkdirSync(stills, { recursive: true });

const server = await serve(root, 0);
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 450, height: 800 } });
const errors = [];
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/src/index.html`);
await page.waitForSelector('body[data-ready="1"]', { timeout: 30000 });
const look = () => page.evaluate(() => window.__mbw.look());
const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(260); };
const shot = async (name) => { if (stills) await page.screenshot({ path: join(stills, name + '.png') }); };

for (const k of ['Enter', 'Enter']) await key(k);
const start = await look();
for (const k of ['ArrowUp', 'ArrowUp', 'ArrowUp']) await key(k);
let st = await look();
say('he walked up three tiles', start.y - 3, st.y);
await page.evaluate(([x, y]) => window.__mbw.bury(x, y), [start.x, start.y]);
st = await look();
say('the buried pod lies hidden and buried', [[start.x, start.y, 0, 1, 1]], st.pods);
await shot('1-hidden');
await key('c');
st = await look();
say('a Call finds it: in sight, outlined, still buried', [[start.x, start.y, 1, 0, 1]], st.pods);
await shot('2-found');
let n = 0;
while (st.check !== CHECK_DIG_POD && n < 8) { await key('ArrowDown'); st = await look(); n += 1; }
say('he stands before it: Dig up the pod', CHECK_DIG_POD, st.check);
await shot('3-dig');
await key('Enter');
st = await look();
say('the pod is in the Case', 1, st.hold_pods);
await shot('4-dug');
say('no page errors', [], errors);
await browser.close();
server.close();
process.exit(bad === 0 ? 0 : 1);
