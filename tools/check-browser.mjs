// Lists every read of the browser (page, clock, storage, timers) in src/ outside platform/: the layer table gives the browser to
// platform/ alone (rewrite-ways.md, control 1).
// A ratchet: the count of reads may only fall. When it falls, lower RATCHET to the new number in
// this file; when it is above, the check fails.
// Tests (*.test.mjs) and generated files (src/lvgl/dist, src/lvgl/gen) are not read. Comment lines,
// the text after // and import lines are skipped
// (an import path such as './levels-window.mjs' is a file name, not a read of window).
// usage: node tools/check-browser.mjs [src-dir]      prints each read as file:line and the
// count; exit code 1 when the count is above RATCHET
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { relative } from 'node:path';

// Recorded 2026-12-02 on main: 15 reads, all in main.mjs (6), main-page.mjs (7) and main-fx.mjs (1); rewrite-main-1
// moved them into platform/browser.mjs: none now.
const RATCHET = 0;

const root = process.argv[2] ?? new URL('../src/', import.meta.url).pathname;
const READ = new RegExp([
  String.raw`\b(?:document|window|localStorage|sessionStorage|navigator|location)\s*[.[]`,
  String.raw`\bDate\.now\s*\(`,
  String.raw`\bnew Date\b`,
  String.raw`\bperformance\.now\b`,
  String.raw`\b(?:setTimeout|setInterval|requestAnimationFrame)\s*\(`,
  String.raw`\b(?:fetch|alert|prompt)\s*\(`,
].join('|'));

function files(dir, out) {
  for (const name of readdirSync(dir)) {
    const path = dir + name;
    if (statSync(path).isDirectory()) {
      if (path.endsWith('/lvgl/dist') || path.endsWith('/lvgl/gen') || path.endsWith('/src/platform')) continue;
      files(path + '/', out);
    } else if (name.endsWith('.mjs') && !name.endsWith('.test.mjs')) out.push(path);
  }
  return out;
}

let found = 0;
for (const path of files(root, [])) {
  const lines = readFileSync(path, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const code = lines[i].replace(/\/\/.*$/, '');
    if (/^\s*\*/.test(code) || /^\s*import\b/.test(code) || !READ.test(code)) continue;
    found += 1;
    console.log(`${relative(root, path)}:${i + 1}: ${lines[i].trim().slice(0, 100)}`);
  }
}
console.log(`${found} browser reads outside platform/ (ratchet ${RATCHET})`);
process.exit(found > RATCHET ? 1 : 0);
