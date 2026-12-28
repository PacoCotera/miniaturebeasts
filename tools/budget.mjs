// Prints the build's memory budget: the bytes of every fixed array (typed array) the game holds, against the plan's budget for the
// ESP32-P4 (docs/ram-plan.md "The budget"; the plan's section "How the device's size and memory shape this"). The board has two memories.
// INTERNAL is the chip's own 768 KB: after the L2 cache, the system's share and headroom the game has 256 KB of it, for what every
// press and every frame touch. PSRAM (32 MB in the chip's package) holds the rest: the view picture and the other large rows named
// in IN_PSRAM below. A row is internal unless it is named there.
// RAM is what the game writes while it runs. Two figures: what ONE place in play holds (every module's own arrays, the records, one level
// with its distance fields at their most), and what GROWS with the
// places kept (a level, a place's facts, a camera: bytes a place and how many the page may keep). The save's record is a peak, a line of
// its own. LVGL's heap is the played measure's (parity/play-mem.mjs,
// tools/budget-lvgl.json) beside the heap's fixed size (spike/lv_conf.h). Read-only is what is read from files and
// never written (flash or PSRAM on the device).
// Every `new <Type>Array` of src/ is found by reading the source (tools/budget-scan.mjs): at a module's top level it is counted by its own
// size; in a record maker it is counted through the record made;
// a size the scan cannot work out is listed as not counted, never dropped.
// The ratchet: tools/budget-floor.json holds the total, the internal rows' sum and the largest rows; the exit code is the ratchet's alone:
// 1 when the total, the internal sum or a row has grown past it
// (the line "the P4's budget" is printed every run and does not fail). A job that cuts RAM lowers the file in its commit. --write-floor
// refuses a total, an internal sum or a row above the floor's;
// a raise needs --raise "<why>", and is kept in the file's list "raises".
// usage: node tools/budget.mjs [--all] [--write-floor [--raise "<why>"]]     --all: every row and every site; --write-floor:
// lowers tools/budget-floor.json to what is held now
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { set_files } from '../parity/set-files.mjs';
import { set_build } from '../src/store/set.mjs';
import { tiles_load } from '../src/store/tiles.mjs';
import { walkart_load } from '../src/store/walkart.mjs';
import { holdart_load } from '../src/store/holdart.mjs';
import { creatureart_load } from '../src/store/creatureart.mjs';
import { light_load } from '../src/store/light.mjs';
import { game_new } from '../src/state/game.mjs';
import { place_new } from '../src/state/place.mjs';
import { status_new } from '../src/rules/status.mjs';
import { peek_new } from '../src/rules/peek.mjs';
import { probe_new } from '../src/rules/probe.mjs';
import { her_record_new } from '../src/rules/her.mjs';
import { front_new } from '../src/rules/front.mjs';
import { doings_new } from '../src/rules/haunts.mjs';
import { left_new } from '../src/rules/left.mjs';
import { pan_new } from '../src/input/pan.mjs';
import { sound_new } from '../src/sound/sound.mjs';
import { sites_new } from '../src/state/sites.mjs';
import { dock_out_new, dock_in_new } from '../src/state/dock.mjs';
import { veil_new } from '../src/render/veil.mjs';
import { world_new } from '../src/render/world-fill.mjs';
import { placepic_new } from '../src/render/placepic.mjs';
import { mapland_new } from '../src/render/mapland.mjs';
import { mapfile_new } from '../src/store/mapfile.mjs';
import { cornermap_new } from '../src/render/cornermap.mjs';
import { camera_new } from '../src/rules/camera.mjs';
import { fx_new } from '../src/render/fx.mjs';
import { cut_new } from '../src/render/blit.mjs';
import { light_new } from '../src/render/light.mjs';
import { save_new } from '../src/store/save/record.mjs';
import { VIEW_W, VIEW_H } from '../src/data/walk.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../src/data/mapfile.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';
import { FIELD_CACHE_MAX } from '../src/data/creatures.mjs';
import { scan } from './budget-scan.mjs';
import { require_rebased } from './rebased-tree.mjs';

// The ESP32-P4's budget (docs/ram-plan.md "The budget"): the game's line in internal
// memory, and the PSRAM of the boards shortlisted.
const INTERNAL = 256 * 1024;
const PSRAM = 32 * 1024 * 1024;
// The rows planned into PSRAM, by the start of their name: large, and touched a part at a time or only during an effect. Moving a row here
// or out of here is the architect's call, with the doc.
const IN_PSRAM = ['the tables by creature id', 'the view picture', 'the cover picture', 'render/scratch.mjs Uint8Array(VIEW_W * VIEW_H)',
  'the map file\'s tables',
  'the veil of the place in play', 'the peek\'s veil over nine places', 'render/peek.mjs Uint8Array(WIN * MAPFILE_TILES_W',
  'the creatures\' walking-distance fields', 'rules/sites.mjs Uint8Array(SITE_MAX * SITE_MAX)',
  'a place\'s facts x', 'a level x', 'a camera x', 'a place\'s creature fields',
  'render/decals-small.mjs Uint8Array(FULL_MAX)', 'render/peek.mjs Uint8Array(DECALS_SMALL_BYTES)',
  'store/heather.mjs'];   // the heather's working lists: used once, when a place of a Hills land loads, never on a press or a frame
const in_psram = (name) => IN_PSRAM.some((prefix) => name.startsWith(prefix));
const here = (rel) => new URL(rel, import.meta.url).pathname;
const baked = (rel) => here('../baked/' + rel);
const bin = (rel) => new Uint8Array(readFileSync(baked(rel)));
const args = process.argv.slice(2);
const kb = (bytes) => (bytes / 1024).toFixed(1) + ' KB';

// The bytes of the typed arrays reachable from value, each counted once.
function typed_bytes(value, seen) {
  if (value === null || typeof value !== 'object' || seen.has(value)) return 0;
  seen.add(value);
  if (ArrayBuffer.isView(value)) return value.byteLength;
  let sum = 0;
  for (const k of Object.keys(value)) sum += typed_bytes(value[k], seen);
  return sum;
}
const bytes_of = (value) => typed_bytes(value, new Set());

const set = set_build(set_files(1));
if (set.err !== 0) throw new Error('the set is not whole: ' + set.err);
const tiles = tiles_load(bin('pack/tiles.pack')).set;
const art = walkart_load(bin('pack/walk.pack')).art;
const hold = holdart_load(bin('pack/hold.pack')).art;
const cr = creatureart_load(bin('pack/creature.pack'), art.palette).art;
const light = light_load(bin('pack/light.pack')).tables;

// What the game holds once, whatever the place: each record is made as the module that holds it makes it (the source named).
const game = game_new();
const place_n = game.place.length;
const place_bytes = bytes_of(place_new());
const records = [
  ['the game record, without its places', 'main.mjs:74',
    bytes_of(game) - place_n * place_bytes - bytes_of(game.night) - bytes_of(game.her)],
  ['the tables by creature id (the night\'s record and her pages)', 'state/night.mjs, state/her.mjs',
    bytes_of(game.night) + bytes_of(game.her)],
  ['the status', 'main.mjs:75', bytes_of(status_new())],
  ['the drawing lists of the place in play', 'main.mjs:77', bytes_of(world_new())],
  ['the things the peek marks', 'main.mjs:81', bytes_of(peek_new())],
  ['the veil of the place in play', 'main.mjs:85', bytes_of(veil_new())],
  ['the peek\'s veil over nine places', 'render/peek.mjs veil_new', bytes_of(veil_new(3 * MAPFILE_TILES_W, 3 * MAPFILE_TILES_H))],
  ['the edge peek', 'main.mjs:89', bytes_of(pan_new())],
  ['the effects', 'main-fx.mjs:23', bytes_of(fx_new())],
  ['the sound queue', 'main-fx.mjs:23', bytes_of(sound_new())],
  ['the probe\'s record', 'main-faces.mjs:19', bytes_of(probe_new())],
  ['her page\'s record', 'main-faces.mjs:20', bytes_of(her_record_new())],
  ['the dock link (out and in)', 'main-dock.mjs:20', bytes_of(dock_out_new()) + bytes_of(dock_in_new())],
  ['the light of the scene', 'main-load.mjs:119', bytes_of(light_new(light))],
  ['the walk\'s front', 'rules/walk.mjs:23, status.mjs:32, finds.mjs:30', 3 * bytes_of(front_new())],
  ['the creatures\' doings', 'rules/creatures.mjs:24', bytes_of(doings_new())],
  ['the left-to-take scans', 'rules/status.mjs:16, call.mjs:15', 2 * bytes_of(left_new())],
  ['the sites of the walk (all, keep)', 'rules/sites.mjs:21-22', 2 * bytes_of(sites_new())],
  ['the dither disc', 'render/world.mjs:321', bytes_of(cut_new())],
  ['the panview\'s drawing lists', 'render/panview.mjs:12', bytes_of(world_new())],
  ['the peek\'s drawing lists', 'render/placepic.mjs placepic_new (the peek\'s own)', bytes_of(placepic_new().things)],
  ['the map\'s one place, unpacked', 'render/mapland.mjs mapland_new', bytes_of(mapland_new())],
  ['the map file\'s tables', 'store/mapfile.mjs mapfile_new (read only: flash on the device)', bytes_of(mapfile_new())],
  ['the top bar\'s corner map (its record: one place unpacked, the answers\' tables, the rows it drew)',
    'render/cornermap.mjs cornermap_new', bytes_of(cornermap_new())],
  ['the top bar\'s corner picture and its 256-entry palette', 'main-load.mjs corner_image (24 x 28 palette numbers)', 24 * 28 + 256 * 4],
  ['the view picture', 'main (VIEW_W x VIEW_H)', VIEW_W * VIEW_H],
  ['the cover picture', 'main (VIEW_W x VIEW_H palette numbers and a 256-entry palette)', VIEW_W * VIEW_H + 256 * 4],
  ['the world\'s own table (the held places\' cells)', 'state/world.mjs', bytes_of({ ...set.world, lv: null, realm: null, map: null })],
];

// What a level writes. Its grid is the place's record, and the find and pod slots look into it:
// the file's own bytes, read only (the rules never
// write them), counted with the read-only data below and not here.
const level_ram = (lv) => bytes_of({ ...lv, grid: null, find_x: null, find_y: null, find_pearl: null, pod_x: null, pod_y: null });

// One level, as the set loads them: each of the loaded ones, and the distance fields of the creatures at their most on it.
const levels = [];
for (let i = 0; i < set.world.lv.length; i++) if (set.world.lv[i] !== null) levels.push([i, level_ram(set.world.lv[i]),
  set.world.lv[i].grid.width * set.world.lv[i].grid.height * 2]);
const level_one = levels[0];
const fields_max = FIELD_CACHE_MAX * level_one[2];
const camera_bytes = bytes_of(camera_new());

// The module-level arrays, found by reading the source.
const sites = await scan();
const READ_ONLY = (site) => site.file.startsWith('data/') || site.file === 'input/keys.mjs';
const top = sites.filter((site) => site.fn === null && site.bytes !== null && site.bytes > 0);
const module_ram = [];
const name_count = {};
for (const site of top.filter((x) => !READ_ONLY(x))) {
  // No line number in the name: the row keeps its name when the file is edited above it.
  const base = site.file + ' ' + site.type + 'Array(' + site.arg + ')';
  name_count[base] = (name_count[base] || 0) + 1;
  module_ram.push([base + (name_count[base] > 1 ? ' #' + name_count[base] : ''), site.bytes, site.file + ':' + site.line]);
}
const module_ro = top.filter(READ_ONLY).reduce((sum, site) => sum + site.bytes, 0);
// What is made in a function that no record above is made by, and the module's own arrays its sizes
// could not be worked out for: listed, not counted.
const MAKERS = new Set(['camera_new', 'fx_new', 'light_new', 'veil_new', 'world_new', 'peek_new', 'probe_new', 'status_new', 'sound_new',
  'her_record_new', 'left_new', 'sites_new', 'placepic_new', 'mapland_new', 'mapfile_new', 'cornermap_new',
  'dock_out_new', 'dock_in_new', 'cut_new', 'pan_new', 'front_new', 'doings_new', 'place_new', 'level_new', 'fit_new']);
const state_fn = (site) => site.file.startsWith('state/') && site.fn.endsWith('_new');
const SAVE_FN = (site) => site.file === 'store/save/record.mjs';
const made = sites.filter((site) => site.fn !== null);
const through_record = made.filter((site) => MAKERS.has(site.fn) || state_fn(site));
const not_counted = [];
for (const site of sites) {
  if (site.bytes === null && site.fn === null) not_counted.push([site, 'the size could not be worked out: ' + site.why]);
}
const elsewhere = made.filter((site) => !through_record.includes(site) && !SAVE_FN(site));
for (const site of elsewhere) {
  if (site.file === 'rules/flight.mjs' && site.fn === 'field_for') continue;   // the distance fields, counted above
  const size = site.bytes === null ? 'size set by the file read' : site.bytes + ' bytes';
  let why = 'a call\'s own scratch, gone when it returns';
  if (/^(store|ui\/boot)|^main-(load|faces)|^render\/veil-cover/.test(site.file))
    why = 'read-only data a loader reads (art, tables, the level\'s parts counted in "one level"; flash on the device)';
  if (site.file.startsWith('platform/')) {
    why = 'browser only (a view onto the module\'s memory or a look-up table); the device has none of it';
  }
  not_counted.push([site, 'in ' + site.fn + '(): ' + why + '; ' + size]);
}

// The save's record: made whole each time a save is written (store/save/record.mjs save_new), a peak.
const save_peak = bytes_of(save_new());

// The rows of what one place in play holds.
const play_rows = records.map((record) => ({ name: record[0], src: record[1], bytes
  : record[2] })).concat(module_ram.map((ram_row) => ({ name: ram_row[0], src: ram_row[2], bytes: ram_row[1] })));
play_rows.push({ name: 'one level (place ' + level_one[0] + ')', src: 'state/level.mjs level_new', bytes: level_one[1] });
play_rows.push({ name: 'the creatures\' walking-distance fields, ' + FIELD_CACHE_MAX + ' at most', src: 'rules/creatures.mjs:132',
  bytes: fields_max });
const grow_rows = [
  { name: 'a place\'s facts (g.place), ' + place_n + ' made', per: place_bytes, n: place_n, held: place_n },
  { name: 'a camera, one a map cell', per: camera_bytes, n: MAP_CELLS, held: MAP_CELLS },
  { name: 'a level (its creatures\' part, the lists in force, masks), the page keeps every one it fetched',
    per: Math.round(levels.reduce((sum, level) => sum + level[1], 0) / levels.length), n: MAP_CELLS, held: levels.length - 1 },
  { name: 'a place\'s creature fields at their most', per: fields_max, n: MAP_CELLS, held: 0 },
];
const play = play_rows.reduce((sum, budget_row) => sum + budget_row.bytes, 0);
const grown = grow_rows.reduce((sum, budget_row) => sum + budget_row.per * budget_row.held, 0);
const total = play + grown;
const all_rows = play_rows.concat(grow_rows.map((grow_row) => ({ name: grow_row.name.replace(/[,(].*$/, '').trim() + ' x ' + grow_row.held,
  src: '', bytes: grow_row.per * grow_row.held }))).sort((left, right) => right.bytes - left.bytes);
const internal = all_rows.filter((budget_row) => !in_psram(budget_row.name)).reduce((sum, budget_row) => sum + budget_row.bytes, 0);

const lvgl_file = here('budget-lvgl.json');
const lvgl = existsSync(lvgl_file) ? JSON.parse(readFileSync(lvgl_file, 'utf8')) : null;
const heap_fixed = Number(/LV_MEM_SIZE\s*\((\d+)\s*\*\s*(\d+)\)/.exec(readFileSync(here('../spike/lv_conf.h'),
  'utf8')).slice(1).reduce((product, factor) => product * factor, 1));

const row = (name, bytes) => '  ' + name.slice(0, 74).padEnd(74) + String(bytes).padStart(10);
console.log('ONE PLACE IN PLAY: ' + play + ' bytes (' + kb(play) + ')');
for (const budget_row of play_rows.slice().sort((left, right) => right.bytes - left.bytes).slice(0, args.includes('--all') ? 999 : 25))
  console.log(row(budget_row.name, budget_row.bytes));
console.log('GROWS WITH THE PLACES KEPT (bytes a place, how many the page may keep, how many are held in this measure):');
for (const grown_row of grow_rows) {
  const kept = ' x ' + grown_row.n + ' may be kept, ' + grown_row.held + ' held = ' + grown_row.per * grown_row.held;
  console.log(row(grown_row.name, grown_row.per) + kept);
}
console.log('  a place kept in full: ' + (levels.length ? Math.round(levels.reduce((sum, level) => sum + level[1], 0) / levels.length) : 0)
  + ' + ' + place_bytes + ' + ' + camera_bytes + ' bytes; the whole map: '
  + kb(MAP_CELLS * (Math.round(levels.reduce((sum, level) => sum + level[1], 0) / levels.length) + camera_bytes) + place_n * place_bytes));
console.log('THE SAVE\'S RECORD (a peak, made whole each time a save is written): ' + save_peak + ' bytes (' + kb(save_peak) + ')');
console.log('LVGL: heap fixed ' + heap_fixed + ' bytes (' + kb(heap_fixed) + ', spike/lv_conf.h)'
  + (lvgl ? '; peak measured over the screens ' + lvgl.peak + ' bytes (' + kb(lvgl.peak)
  + ', tools/budget-lvgl.json), the page\'s whole module ' + lvgl.wasm_bytes
  + ' bytes' : '; no played measure yet (node parity/play-mem.mjs)'));
console.log('ALL ROWS, largest first, and the memory each is planned into'
  + (args.includes('--all') ? '' : ' (top 40; --all for every one)') + ':');
for (const budget_row of all_rows.slice(0, args.includes('--all') ? 999 : 40))
  console.log(row(budget_row.name, budget_row.bytes) + (in_psram(budget_row.name) ? '  PSRAM' : '  internal'));
console.log('READ-ONLY tables at module level (flash on the device): ' + module_ro + ' bytes; art and the realm as loaded: '
  + (bytes_of(tiles) + bytes_of(art) + bytes_of(hold) + bytes_of(cr) + bytes_of(set.world.realm) + bytes_of(light))
  + ' bytes; the places\' records as fetched: ' + set.places.reduce((sum, place) => sum + (place === null ? 0 : place.bytes), 0)
  + ' bytes');
console.log('NOT COUNTED: ' + not_counted.length + ' sites ('
  + not_counted.filter((entry) => entry[0].bytes === null && entry[0].fn === null).length
  + ' module-level with no worked-out size); the full list with --all');
for (const [site, why] of not_counted.filter((entry) => entry[0].fn === null || args.includes('--all')))
  console.log('  ' + site.file + ':' + site.line + ' ' + site.type + 'Array(' + site.arg.slice(0, 40) + '): ' + why);
const sum_lvgl = lvgl ? lvgl.peak : heap_fixed;
console.log('TOTAL RAM: ' + total + ' bytes (' + kb(total) + ') without LVGL; with the heap as set ' + (total + heap_fixed) + ' ('
  + kb(total + heap_fixed) + '); with the heap at its measured peak ' + (total + sum_lvgl) + ' (' + kb(total + sum_lvgl) + ')');
const psram = total - internal + heap_fixed;
console.log('the P4\'s budget: internal ' + internal + ' bytes (' + kb(internal) + ') of the game\'s ' + INTERNAL + ' (' + (INTERNAL / 1024)
  + ' KB): ' + (internal <= INTERNAL ? 'within' : 'OVER') + ' by '
  + Math.abs(INTERNAL - internal) + '; PSRAM ' + psram + ' bytes (' + kb(psram) + ', the rows planned there and LVGL\'s heap as set) of '
    + (PSRAM / 1048576) + ' MB: ' + (100 * psram / PSRAM).toFixed(1) + ' %');

// The ratchet.
const floor_file = here('budget-floor.json');
const now = { total, rows: {} };
for (const budget_row of all_rows.slice(0, 12)) now.rows[budget_row.name] = budget_row.bytes;
now.internal = internal;   // after the rows, so a raise of the total and a change here do not meet on one line of the file
if (args.includes('--write-floor')) {
  require_rebased(floor_file);
  const old = existsSync(floor_file) ? JSON.parse(readFileSync(floor_file, 'utf8')) : null;
  const grew = [];
  if (old) {
    if (now.total > old.total) grew.push(['the total', old.total, now.total]);
    if ('internal' in old && internal > old.internal) grew.push(['the internal rows', old.internal, internal]);
    for (const name of Object.keys(now.rows)) if (name in old.rows && now.rows[name] > old.rows[name])
      grew.push([name, old.rows[name], now.rows[name]]);
  }
  const why = args.includes('--raise') ? args[args.indexOf('--raise') + 1] : undefined;
  if (grew.length > 0 && (why === undefined || why.startsWith('--'))) {
    console.log('REFUSED: the floor never rises without --raise "<why>"; the lead decides a raise:');
    for (const grown_row of grew) console.log('  ' + grown_row[0] + ': ' + grown_row[1] + ' -> ' + grown_row[2]);
    process.exit(1);
  }
  if (grew.length > 0) {
    const commit = spawnSync('git', ['-C', here('..'), 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
    now.raises = (old.raises || []).concat([{ before: old.total, after: now.total,
      rows: grew.map((grown_row) => grown_row[0] + ': ' + grown_row[1] + ' -> ' + grown_row[2]), why, commit }]);
  } else if (old && old.raises) now.raises = old.raises;
  writeFileSync(floor_file, JSON.stringify(now, null, 1) + '\n');
  console.log('floor written: ' + floor_file + (grew.length > 0 ? ' (a raise, kept in "raises")' : ''));
  process.exit(0);
}
let bad = 0;
if (existsSync(floor_file)) {
  const floor = JSON.parse(readFileSync(floor_file, 'utf8'));
  if (total > floor.total) { bad = 1; console.log('RATCHET: the total rose from ' + floor.total + ' to ' + total + ' bytes'); }
  if ('internal' in floor && internal > floor.internal) { bad = 1; console.log('RATCHET: the internal rows rose from ' + floor.internal
    + ' to ' + internal + ' bytes (of the game\'s ' + INTERNAL + ')'); }
  for (const name of Object.keys(floor.rows)) {
    const was = floor.rows[name];
    const is = all_rows.find((budget_row) => budget_row.name === name);
    if (is && is.bytes > was) { bad = 1; console.log('RATCHET: row "' + name + '" grew from ' + was + ' to ' + is.bytes); }
  }
  for (const budget_row of all_rows) if (!(budget_row.name in floor.rows) && budget_row.bytes >= 1024 && total > floor.total)
    console.log('RATCHET: (a row not in the floor: ' + budget_row.name + ' ' + budget_row.bytes + ')');
  const lower = total < floor.total || ('internal' in floor && internal < floor.internal);
  if (bad === 0) console.log('ratchet: at or under tools/budget-floor.json (' + floor.total + ' bytes'
    + ('internal' in floor ? ', internal ' + floor.internal : '') + ')'
    + (lower ? '; lower it with --write-floor in the same commit' : ''));
} else console.log('ratchet: no tools/budget-floor.json yet (node tools/budget.mjs --write-floor)');
process.exit(bad);
