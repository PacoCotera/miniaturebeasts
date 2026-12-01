// Prints the build's memory budget: the bytes of every fixed array (typed array) the game holds, against the plan's budget (docs/rewrite-plan-2.md, "How the device's size and memory shape this").
// RAM is what the game writes while it runs: the state records, the view picture, the veil's grids, the lists of the place in play and the levels the rules hold. Read-only is what is read from files and never
// written: the veil's dither table, the tile set, the art, the realm, the places' ground, the light tables (flash or PSRAM on the device). Until a board is named the rewrite holds itself to the ESP32-S3's
// 512 KB of RAM. Not counted: what LVGL holds (the module's plat_mem_max measures it in the browser) and what the file loaders keep as lists.
// usage: node tools/budget.mjs      exit code 1 when RAM is over the budget
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { set_files } from '../parity/set-files.mjs';
import { set_build } from '../src/store/set.mjs';
import { baked_tiles_load } from '../src/store/baked.mjs';
import { walkart_load } from '../src/store/walkart.mjs';
import { holdart_load } from '../src/store/holdart.mjs';
import { creatureart_load } from '../src/store/creatureart.mjs';
import { light_load } from '../src/store/light.mjs';
import { game_new } from '../src/state/game.mjs';
import { status_new } from '../src/rules/status.mjs';
import { veil_new } from '../src/render/veil.mjs';
import { world_new } from '../src/render/world.mjs';
import { camera_new } from '../src/render/camera.mjs';
import { VIEW_W, VIEW_H } from '../src/data/walk.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';

const BUDGET = 512 * 1024;
const baked = (rel) => new URL('../baked/' + rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(baked(rel), 'utf8'));
const bin = (rel) => new Uint8Array(readFileSync(baked(rel)));

// The bytes of the typed arrays reachable from value, each counted once.
function typed_bytes(value, seen) {
  if (value === null || typeof value !== 'object' || seen.has(value)) return 0;
  seen.add(value);
  if (ArrayBuffer.isView(value)) return value.byteLength;
  let sum = 0;
  for (const k of Object.keys(value)) sum += typed_bytes(value[k], seen);
  return sum;
}

// The rows of one record, field by field.
function fields(name, rec) {
  const rows = [];
  for (const k of Object.keys(rec)) {
    const n = typed_bytes(rec[k], new Set());
    if (n > 0) rows.push([name + '.' + k, n]);
  }
  return rows;
}

function show(title, rows) {
  rows.sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, r) => s + r[1], 0);
  console.log(title + ': ' + total + ' bytes (' + (total / 1024).toFixed(1) + ' KB)');
  for (const r of rows.slice(0, 6)) console.log('  ' + r[0].padEnd(36) + String(r[1]).padStart(10));
  if (rows.length > 6) console.log('  ' + ('(' + (rows.length - 6) + ' smaller)').padEnd(36) + String(rows.slice(6).reduce((s, r) => s + r[1], 0)).padStart(10));
  return total;
}

const set = set_build(set_files(1));
if (set.err !== 0) throw new Error('the set is not whole: ' + set.err);
const tiles = baked_tiles_load(json('tiles/ninja-test.json'), bin('tiles/ninja-test.atlas48.bin'), bin('tiles/ninja-test.sprites48.bin')).set;
const art = walkart_load(json('walk-art.json')).art;
const hold = holdart_load(json('hold-art.json')).art;
const cr = creatureart_load(json('creature-art.json'), art.palette).art;
const light = light_load(json('light.json')).tables;

const ram_rows = fields('game', game_new())
  .concat(fields('status', status_new()))
  .concat(fields('veil', veil_new()))
  .concat(fields('world (one place)', world_new()))
  .concat([['cameras (' + MAP_CELLS + ')', MAP_CELLS * typed_bytes(camera_new(), new Set())], ['the view picture', VIEW_W * VIEW_H]]);
for (let i = 0; i < set.world.lv.length; i++) if (set.world.lv[i] !== null) ram_rows.push(['level of place ' + i, typed_bytes(set.world.lv[i], new Set())]);
const ram = show('RAM', ram_rows);

const rom_rows = [
  ['the veil\'s dither table', bin('veil-cover.bin').length], ['the tile set', typed_bytes(tiles, new Set())],
  ['the walk, hold and creature art', typed_bytes(art, new Set()) + typed_bytes(hold, new Set()) + typed_bytes(cr, new Set())],
  ['the realm', typed_bytes(set.world.realm, new Set())], ['the light tables', typed_bytes(light, new Set())],
];
for (let i = 0; i < set.places.length; i++) if (set.places[i] !== null) rom_rows.push(['place ' + i + ' as read', typed_bytes(set.places[i], new Set())]);
show('read-only (flash on the device)', rom_rows);

const names = readdirSync(baked('places/'));
console.log('files: ' + names.length + ' baked places, the first ' + statSync(baked('places/' + names[0])).size + ' bytes of JSON');
console.log('RAM ' + ram + ' bytes (' + (ram / 1024).toFixed(1) + ' KB) against the budget of ' + BUDGET + ' (' + (BUDGET / 1024) + ' KB): ' + (ram <= BUDGET ? 'within' : 'OVER'));
process.exit(ram <= BUDGET ? 0 : 1);
