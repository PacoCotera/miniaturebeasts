// Plays the kept tab and the build line on a served page (the live /rewrite/ or a local one), at the two phone sizes the owner looks at:
// opens on the Companion, goes to the Station, reloads and must reopen on the Station; goes back, reloads and must reopen on the Companion.
//   node tools/play-kept-tab.mjs <folder that holds node_modules/playwright> <page URL> <output folder>
// Prints the build line and each reopened tab; exits 1 where a tab was not kept. Whole-screen stills go in the output folder.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

const [pw_home, url, out] = process.argv.slice(2);
if (!pw_home || !url || !out) throw new Error('usage: node tools/play-kept-tab.mjs <playwright folder> <page URL> <output folder>');
const { chromium } = createRequire(join(pw_home, 'package.json'))('playwright');
mkdirSync(out, { recursive: true });

async function tab_in_view(page) {
  return (await page.getAttribute('#tab-station', 'aria-selected')) === 'true' ? 'station' : 'companion';
}

async function reload(page) {
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
}

const browser = await chromium.launch();
let failed = 0;
for (const [width, height] of [[390, 844], [522, 800]]) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const first = await tab_in_view(page);
  console.log(width + 'x' + height, 'first open:', first, '| build line:', await page.textContent('#stamp'));
  await page.screenshot({ path: join(out, 'tab-' + width + '-1-companion.png') });
  await page.click('#tab-station');
  await page.waitForTimeout(500);
  await reload(page);
  const kept = await tab_in_view(page);
  console.log(width + 'x' + height, 'after a reload from the Station:', kept);
  await page.screenshot({ path: join(out, 'tab-' + width + '-2-reopened-station.png') });
  await page.click('#tab-companion');
  await page.waitForTimeout(300);
  await reload(page);
  const back = await tab_in_view(page);
  console.log(width + 'x' + height, 'after a reload from the Companion:', back);
  await page.screenshot({ path: join(out, 'tab-' + width + '-3-reopened-companion.png') });
  if (first !== 'companion' || kept !== 'station' || back !== 'companion') failed = 1;
}
await browser.close();
process.exit(failed);
