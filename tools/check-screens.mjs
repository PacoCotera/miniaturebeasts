// Row "*_is_open in one place" of docs/maintainability.md: which screen is up is asked in one file, src/main-screen.mjs.
// A call of a function that is defined under src/ui/ or in src/main-*.mjs and is named `*_is_open`, `*_is_end`, `*_is_up` or is
// `boot_active` may sit only in src/main-screen.mjs or in the file that defines the function (tests and the rig src/main-test.mjs are not
// read). Every other call is an ask outside its place and counts; the floor tools/screens-floor.json only falls.
// A function defined elsewhere (input/, platform/, state/) is not a screen's and is never counted: the rule's own words excuse it, no list.
// The second row is hard: no file under src/render/ or src/rules/ calls any of them.
// usage: node tools/check-screens.mjs [--write-floor]     exit code 1 when the count is over the floor or a render/rules file asks
import { readFileSync, writeFileSync } from 'node:fs';
import { parse_text, walk, functions_of, source_files, SRC_ROOT } from './src-parse.mjs';

const FLOOR_FILE = new URL('./screens-floor.json', import.meta.url).pathname;
const ASK_NAME = /(_is_open|_is_end|_is_up)$|^boot_active$/;
const HOME = 'main-screen.mjs';
const RIG = 'main-test.mjs';

// Paths are relative to src/. A screen's function is defined in a ui/ file or a main-*.mjs file.
const defines_screens = (path) => path.startsWith('ui/') || /^main-[^/]*\.mjs$/.test(path);

// The screen asks that are defined, as a map from name to the set of files that define it.
function defined_asks(parsed) {
  const defined = new Map();
  for (const { path, parsed: tree } of parsed) {
    if (!defines_screens(path)) continue;
    for (const fn of functions_of(tree)) {
      if (!ASK_NAME.test(fn.name)) continue;
      if (!defined.has(fn.name)) defined.set(fn.name, new Set());
      defined.get(fn.name).add(path);
    }
  }
  return defined;
}

// The asks outside their place, as { path, line, name }, for files given as [{ path, text }] with paths relative to src/.
export function asks_outside(files) {
  const parsed = files.map((file) => ({ path: file.path, parsed: parse_text(file.text) }));
  const defined = defined_asks(parsed);
  const out = [];
  for (const { path, parsed: tree } of parsed) {
    if (path === HOME || path === RIG) continue;
    walk(tree.ast, (node) => {
      if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier') return;
      const name = node.callee.name;
      if (defined.has(name) && !defined.get(name).has(path)) out.push({ path, line: node.loc.start.line, name });
    });
  }
  return out;
}

// The asks that sit under src/render/ or src/rules/ (the hard row).
export const in_render_or_rules = (asks) => asks.filter((ask) => ask.path.startsWith('render/') || ask.path.startsWith('rules/'));

function read_game() {
  return source_files().map((path) => ({ path: path.slice(SRC_ROOT.length), text: readFileSync(path, 'utf8') }));
}

function main() {
  const asks = asks_outside(read_game());
  const by_file = {};
  for (const ask of asks) by_file[ask.path] = (by_file[ask.path] ?? 0) + 1;
  for (const ask of asks) console.log(`src/${ask.path}:${ask.line}: ${ask.name}() asked outside ${HOME}`);
  const hard = in_render_or_rules(asks);
  const per_file = Object.entries(by_file).map(([path, count]) => `${path} ${count}`).join(', ') || 'none';
  console.log(`screen asks outside ${HOME}: ${asks.length} (${per_file})`);
  console.log(`asks under render/ or rules/: ${hard.length}`);
  if (process.argv.includes('--write-floor')) {
    writeFileSync(FLOOR_FILE, JSON.stringify({ asks_outside_main_screen: asks.length }, null, 1) + '\n');
    console.log(`floor written: ${asks.length}`);
    return 0;
  }
  const floor = JSON.parse(readFileSync(FLOOR_FILE, 'utf8')).asks_outside_main_screen;
  if (asks.length < floor) console.log(`under the floor of ${floor}: run with --write-floor and commit it`);
  return asks.length > floor || hard.length ? 1 : 0;
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exitCode = main();
