// Opens the rewrite's page at its public URL in headless Chromium, presses the button once with the
// mouse, and saves two stills of the whole page.
//   node tools/shoot-url.mjs <folder that holds node_modules/playwright> <page URL> <output folder>
// Prints the page's build.json as the server answers it, and any console error or failed request.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

const [pw_home, url, out] = process.argv.slice(2);
if (!pw_home || !url || !out) throw new Error('usage: node tools/shoot-url.mjs <playwright folder> <page URL> <output folder>');
const { chromium } = createRequire(join(pw_home, 'package.json'))('playwright');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 450, height: 600 } });
const problems = [];
page.on('console', (message) => { if (message.type() === 'error') problems.push('console: ' + message.text()); });
page.on('pageerror', (error) => problems.push('page error: ' + error.message));
page.on('requestfailed', (request) => problems.push('request failed: ' + request.url()));
page.on('response', (response) => { if (response.status() >= 400) problems.push(response.status() + ' ' + response.url()); });

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: join(out, 'page-1-loaded.png') });
await page.mouse.move(225, 358);
await page.mouse.down();
await page.waitForTimeout(150);
await page.mouse.up();
await page.waitForTimeout(400);
await page.screenshot({ path: join(out, 'page-2-pressed.png') });

const build = await page.request.get(new URL('build.json', url).href);
console.log('build.json', build.status(), (await build.text()).trim());
console.log('problems', problems.length ? problems.join('\n') : 'none');
await browser.close();
