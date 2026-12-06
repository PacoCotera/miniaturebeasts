// Serves the spike on localhost, opens it in headless Chromium, takes the stills, clicks the button with a real
// mouse press, runs the measuring page (plain and at a 4x CPU slowdown) and checks the hashes against the native C run.
// usage: node tools/shoot.mjs <folder that holds node_modules/playwright>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const spike = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = join(spike, 'shots');
const pw_home = process.argv[2];
if (!pw_home) throw new Error('usage: node tools/shoot.mjs <folder that holds node_modules/playwright>');
const { chromium } = createRequire(join(pw_home, 'package.json'))('playwright');
mkdirSync(shots, { recursive: true });

const server = await serve(0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 450, height: 600 }, deviceScaleFactor: 1 });
const errors = [];

async function open(path) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${path}: ${m.text()}`); });
  await page.goto(base + path);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 60000 });
  return page;
}

async function measure(dist, slowdown) {
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`measure ${dist}: ${e.message}`));
  if (slowdown > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slowdown });
  }
  await page.goto(`${base}/measure.html?dist=${dist}`);
  await page.waitForSelector('body[data-ready="1"]', { timeout: 120000 });
  const result = JSON.parse(await page.locator('#out').textContent());
  if (slowdown === 1 && dist === 'dist') await page.locator('#screen').screenshot({ path: join(shots, 'view-test.png') });
  await page.close();
  return result;
}

// the live page, a real mouse press on the button
const live = await open('/index.html');
await live.waitForTimeout(300);
await live.locator('#screen').screenshot({ path: join(shots, 'hello.png') });
await live.mouse.move(225, 358);
await live.mouse.down();
await live.waitForTimeout(150);
await live.locator('#screen').screenshot({ path: join(shots, 'hello-pressed.png') });
await live.mouse.up();
await live.waitForTimeout(300);
await live.locator('#screen').screenshot({ path: join(shots, 'hello-clicked.png') });
await live.close();

const results = { chromium: browser.version(), runs: [] };
for (const dist of ['dist', 'dist32']) {
  if (!existsSync(join(spike, 'web', dist, 'lvgl.wasm'))) continue;
  const native = JSON.parse(readFileSync(join(spike, 'web', dist, 'native.json'), 'utf8'));
  const plain = await measure(dist, 1);
  const slow = await measure(dist, 4);
  const same = ['initial', 'pressed', 'clicked'].every((k) => plain[k] === native[k]);
  results.runs.push({ dist, native, browser: plain, browser_4x_slowdown: slow, js_screen_equals_c_screen: same });
}
results.errors = errors;
writeFileSync(join(shots, 'results.json'), JSON.stringify(results, null, 2) + '\n');

await browser.close();
server.close();

for (const run of results.runs) {
  const b = run.browser, s = run.browser_4x_slowdown;
  console.log(`${run.dist} depth ${b.depth}: JS screen equals C screen: ${run.js_screen_equals_c_screen}`);
  console.log(`  full redraw: lvgl ${b.full_redraw.lvgl_ms.mean} ms + canvas ${b.full_redraw.canvas_ms.mean} ms; at 4x slowdown ${s.full_redraw.lvgl_ms.mean} + ${s.full_redraw.canvas_ms.mean} ms`);
  console.log(`  press and label: lvgl ${b.label_change.lvgl_ms.mean} ms, ${b.label_change.pixels_a_frame} px a frame; idle ${b.idle.lvgl_ms.mean} ms`);
  console.log(`  full-view indexed picture: lvgl ${b.view_redraw.lvgl_ms.mean} ms + canvas ${b.view_redraw.canvas_ms.mean} ms (+ ${b.view_redraw.fill_ms.mean} ms to write its pixels in JS); at 4x slowdown ${s.view_redraw.lvgl_ms.mean} + ${s.view_redraw.canvas_ms.mean} (+ ${s.view_redraw.fill_ms.mean}) ms; heap peak ${b.view_mem_max}`);
  console.log(`  build: ${b.build_calls} calls, JS ${b.build_js_ms} ms, C ${b.build_c_ms} ms; LVGL heap ${b.mem_used} used, ${b.mem_max} peak`);
}
if (errors.length) { console.log('errors:\n' + errors.join('\n')); process.exit(1); }
