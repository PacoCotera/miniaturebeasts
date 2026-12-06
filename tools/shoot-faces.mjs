// Opens the rewrite's page at a URL in headless Chromium at the owner's phone size (522 x 935, touch) and wide (1600 x 900), and saves
// the whole screen of each face, the Companion and the Station:
//   node tools/shoot-faces.mjs <folder that holds node_modules/playwright> <page URL> <output folder> <name> [x,y]
// With x,y (a point on the Station's 1024 x 600 face) it also clicks there and saves <name>-<size>-station-click.png.
// Files: <name>-phone-companion.png, <name>-phone-station.png, <name>-wide-companion.png, <name>-wide-station.png
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

const [pw_home, url, out, name, click] = process.argv.slice(2);   // click: optional "x,y" on the Station's face (1024 x 600)
if (!pw_home || !url || !out || !name) throw new Error('usage: shoot-faces.mjs <playwright folder> <page URL> <output folder> <name>');
const { chromium } = createRequire(join(pw_home, 'package.json'))('playwright');
mkdirSync(out, { recursive: true });

const SIZES = [
  { key: 'phone', width: 522, height: 935, touch: true },
  { key: 'wide', width: 1600, height: 900, touch: false }
];
const browser = await chromium.launch();
for (const size of SIZES) {
  const viewport = { width: size.width, height: size.height };
  const context = await browser.newContext({ viewport, hasTouch: size.touch, isMobile: size.touch });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, name + '-' + size.key + '-companion.png') });
  await page.click('#tab-station');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, name + '-' + size.key + '-station.png') });
  const box = await page.evaluate(() => {
    const face = document.getElementById('station-view').getBoundingClientRect();
    return { x: face.x, y: face.y, width: face.width, height: face.height, keys: document.querySelectorAll('#station-view button').length };
  });
  console.log(size.key, 'station face', JSON.stringify(box));
  if (click) {
    const [fx, fy] = click.split(',').map(Number);
    await page.mouse.click(box.x + fx * box.width / 1024, box.y + fy * box.height / 600);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(out, name + '-' + size.key + '-station-click.png') });
  }
  await context.close();
}
await browser.close();
