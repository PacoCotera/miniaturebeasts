// Preloaded into a played test (`node --import tools/played-coverage-hook.mjs parity/play-X.mjs`): the test is not edited.
// Every page a test opens gets Chromium's JS coverage started before its first navigation, and when the test closes its
// browser the pages' coverage is written as one JSON file under $MB_V8_DIR: [{ url, source, functions }] per script,
// V8's own block counts (read by tools/check-coverage-played.mjs).
// The pages are tracked through the context's newPage; a page the test makes another way (a popup) is not covered.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.env.MB_V8_DIR;
if (!dir) throw new Error('played-coverage-hook: MB_V8_DIR names the folder the coverage files go to');
mkdirSync(dir, { recursive: true });

const require = createRequire(import.meta.url);
const playwright = join(process.env.PW_DIR || '/home/mb/pw156', 'node_modules/playwright');
const { chromium } = require(playwright);

let written = 0;

async function dump(pages) {
  const scripts = [];
  for (const page of pages) {
    try { scripts.push(...(await page.coverage.stopJSCoverage())); } catch { /* the page is gone: its coverage went with it */ }
  }
  writeFileSync(join(dir, `${process.pid}-${written++}.json`), JSON.stringify(scripts));
}

const launch = chromium.launch.bind(chromium);
chromium.launch = async (...launch_args) => {
  const browser = await launch(...launch_args);
  const pages = [];
  const new_context = browser.newContext.bind(browser);
  browser.newContext = async (...context_args) => {
    const context = await new_context(...context_args);
    const new_page = context.newPage.bind(context);
    context.newPage = async (...page_args) => {
      const page = await new_page(...page_args);
      await page.coverage.startJSCoverage({ resetOnNavigation: false });
      pages.push(page);
      return page;
    };
    return context;
  };
  const close = browser.close.bind(browser);
  browser.close = async (...close_args) => {
    await dump(pages);
    return close(...close_args);
  };
  return browser;
};
