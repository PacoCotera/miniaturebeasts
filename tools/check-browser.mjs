// Lists every read of the browser (page, clock, storage, timers) in src/ outside platform/: the layer table gives the browser to platform/ alone (rewrite-ways.md, control 1).
// A ratchet: the count of reads may only fall. When it falls, lower RATCHET to the new number in this file; when it is above, the check fails.
// Tests (*.test.mjs) and generated files (src/lvgl/dist, src/lvgl/gen) are not read. Comment lines and the text after // are skipped.
// usage: node tools/check-browser.mjs      prints each read as file:line and the count; exit code 1 when the count is above RATCHET
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { relative } from 'node:path';

// Recorded 2026-12-02 on main: 15 reads, all in main.mjs (6), main-page.mjs (7) and main-fx.mjs (1); none in the layers below main.
const RATCHET = 15;

const root = new URL('../src/', import.meta.url).pathname;
const READ = /\b(?:document|window|localStorage|sessionStorage|navigator|location)\s*[.[]|\bDate\.now\s*\(|\bnew Date\b|\bperformance\.now\b|\b(?:setTimeout|setInterval|requestAnimationFrame)\s*\(|\b(?:fetch|alert|prompt)\s*\(/;

function files(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = dir + name;
    if (statSync(path).isDirectory()) {
      if (path.endsWith('/lvgl/dist') || path.endsWith('/lvgl/gen') || path.endsWith('/src/platform')) continue;
      files(path + '/', out);
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs') && !path.endsWith('/store/save/test.mjs')) out.push(path);
  }
  return out;
}

let found = 0;
for (const path of files(root, [])) {
  const lines = readFileSync(path, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const code = lines[i].replace(/\/\/.*$/, '');
    if (/^\s*\*/.test(code) || !READ.test(code)) continue;
    found += 1;
    console.log(`${relative(root, path)}:${i + 1}: ${lines[i].trim().slice(0, 100)}`);
  }
}
console.log(`${found} browser reads outside platform/ (ratchet ${RATCHET})`);
process.exit(found > RATCHET ? 1 : 0);
