// The decor's checker (docs/land-maker-port.md, rule 7): for a seed the reference's `decorOf(seed)` (gen7/place.mjs) and the port's
// decor (src/land/decor.mjs), made on the reference's own `land` (its five readers
// wrapped), are asked the same things and every number of every answer is compared:
//   - for 40 cells, the rectangles decorIR asks (place.mjs 1194-1203): props (x0 - 2 .. x0 + w + 1, y0 .. y0 + h + 2), decals, reed
// banks, reed clumps: every list whole and in order;
//   - the Hollow Tree's sites, reach and slots of every region slot, and the sites of a box;
//   - `flags`, `plain`, `stands` (each family), `free`, `isLip`, `grassTile`, `shoreCorner`, `memberOf` and `footprint` on 20,000
// seeded tiles a seed, inside the cells' windows.
// equal by arithmetic: decor-decals.mjs `ab >= ac` to `>` in the rock row (a tie of two distances); decor-k.mjs `TAG.POS` 200 to 201 and
// decor-scatter.mjs `Z.top = q(0.995)` to `q(0.99)`
// (a tag and a field that nothing reads: no value of either changes an answer).
//   node tools/land/check-decor.mjs [--all] [--seeds N] [--cells N] [--tiles N] [--rim]    the default seeds
//   (tools/land/ref.mjs), 40 cells and 20,000 tiles each;
// --all: the 48 seeds, four side by side; --rim: the four corner cells and every fourth cell of the outer ring
// instead of seeded cells (run it with --seeds 1)
// The weekly run adds one whole seed: node tools/land/check-decor.mjs --seeds 1 --cells 8000 (every cell once is
// 8,000: the 40 of a default run are 0.5% of a seed)
//   node tools/land/check-decor.mjs --worker <seed> <cells> <tiles>                 one seed, prints one RESULT line (used by --all)
// The reference tree is LAND_REF (a private copy made by bash tools/land/ref-make.sh <dir>), never .scratch/refx: its
// gen7/place.mjs needs the one line `export { landOf };` at its end (the page does not export
// it); the checker stops and says so when the line is missing. Nothing else is added to the copy. The reference's `presetSites` is not
// used: both sides make each site when asked.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { seeds_of, run_module, parts_line, ref_root } from './ref.mjs';
import { decor_rules } from '../../src/land/decor-rules.mjs';
import { FAM_WORDS, FAM_N } from '../../src/land/decor-k.mjs';
import {
  land_decor_make, decor_new, ways_new, sites_list, slots_list, decor_props_in, decor_decals_in, decor_reeds_in, decor_reed_clumps_in,
      decor_footprint, decor_shore_corner, decor_hollow_site_of, decor_hollow_reach,
  decor_hollow_sites_in, decor_hollow_slots, decor_is_lip, decor_flags, decor_plain, decor_stands, decor_free, decor_grass_tile,
      decor_member_of,
} from '../../src/land/decor.mjs';
import { props_list, decals_list, banks_list, clumps_list } from '../../src/land/decor-out.mjs';

const CELLS = 40;
const TILES = 20000;
const PARALLEL = 4;
const RULES_DIR = new URL('../../baked/land-rules/', import.meta.url).pathname;

const json = (name) => JSON.parse(readFileSync(RULES_DIR + name, 'utf8'));

function stream(seed) {
  let state = (seed * 2654435761 + 12345) >>> 0;
  return (limit) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * limit);
  };
}

// The land record of the port over the reference's `land` (the five readers wrapped; the slots by number).
function land_over(land, words) {
  const rec = { land, words, near: null }, count = land.slots.length, readers = { rec, w: land.W, h: land.H, nslots: count, sax
    : new Int32Array(count),
      say: new Int32Array(count), sbiome: new Int32Array(count), sx0: new Int32Array(count), sy0: new Int32Array(count), sx1
        : new Int32Array(count),
      sy1: new Int32Array(count) };
  readers.t = (rec, x, y) => rec.land.T(x, y);
  readers.g = (rec, x, y) => rec.land.G(x, y);
  readers.biome = (rec, x, y) => rec.words.indexOf(rec.land.biome(x, y));
  readers.mask = (rec, x, y) => rec.land.mask(x, y);
  readers.ways = (rec, x, y, out) => {
    const list = rec.land.wayupsNear(x, y);
    out.n = list.length;
    list.forEach((way, i) => { out.x[i] = way.x; out.y[i] = way.y; out.w[i] = way.w; out.h[i] = way.h; });
    return out.n;
  };
  land.slots.forEach((slot, i) => {
    readers.sax[i] = slot.ax;
    readers.say[i] = slot.ay;
    readers.sbiome[i] = words.indexOf(slot.biome);
    readers.sx0[i] = slot.x0;
    readers.sy0[i] = slot.y0;
    readers.sx1[i] = slot.x1;
    readers.sy1[i] = slot.y1;
  });
  return readers;
}

const same = (left, right) => Object.is(left, right);
const fail = (key, index) => ({ key, index });

// ---- the lists ----
function props_diff(ref, mine, rules) {
  if (ref.length !== mine.n) return fail('props length ' + ref.length + ' vs ' + mine.n, -1);
  for (let i = 0; i < ref.length; i++) {
    const prop = ref[i];
    if (prop.kind !== rules.words[mine.kind[i]] || prop.x !== mine.x[i] || prop.y !== mine.y[i] || prop.fam !== FAM_WORDS[mine.fam[i]] ||
        !same(prop.cluster, mine.cluster[i])) return fail('props', i);
  }
  return null;
}

function decals_diff(ref, mine, rules) {
  if (ref.length !== mine.n) return fail('decals length ' + ref.length + ' vs ' + mine.n, -1);
  for (let i = 0; i < ref.length; i++) {
    const decal = ref[i], pxs = decal.mx !== undefined;
    if (decal.kind !== rules.words[mine.kind[i]] || decal.x !== mine.x[i] || decal.y !== mine.y[i] || decal.dx !== 0 || decal.dy !== 0 ||
        pxs !== (mine.px[i] === 1)) return fail('decals', i);
    if (pxs && (decal.mx !== mine.mx[i] || decal.my !== mine.my[i])) return fail('decals mx, my', i);
  }
  return null;
}

function banks_diff(ref, mine) {
  if (ref.length !== mine.n) return fail('reed banks length', -1);
  for (let i = 0; i < ref.length; i++) if (ref[i].bx !== mine.bx[i] || ref[i].by !== mine.by[i]) return fail('reed banks', i);
  return null;
}

function clumps_diff(ref, mine, rules) {
  if (ref.length !== mine.n) return fail('reed clumps length ' + ref.length + ' vs ' + mine.n, -1);
  for (let i = 0; i < ref.length; i++) {
    const clump = ref[i];
    if (clump.kind !== rules.words[mine.kind[i]] || clump.tx !== mine.tx[i] || clump.ty !== mine.ty[i] || !same(clump.px, mine.px[i]) ||
        !same(clump.py, mine.py[i]) || clump.water !== (mine.water[i] === 1)) return fail('reed clumps', i);
  }
  return null;
}

// The rectangles of a cell (place.mjs decorIR) on both sides.
export function cell_diff(Dr, Dm, rules, rect, work) {
  const { x0, y0, w: width, h: height } = rect;
  decor_props_in(Dm, x0 - 2, y0, x0 + width + 1, y0 + height + 2, work.props);
  let difference = props_diff(Dr.propsIn(x0 - 2, y0, x0 + width + 1, y0 + height + 2), work.props, rules);
  if (difference) return difference;
  decor_decals_in(Dm, x0, y0, x0 + width - 1, y0 + height - 1, work.decals);
  difference = decals_diff(Dr.decalsIn(x0, y0, x0 + width - 1, y0 + height - 1), work.decals, rules);
  if (difference) return difference;
  decor_reeds_in(Dm, x0, y0, x0 + width, y0 + height, work.banks);
  difference = banks_diff(Dr.reedsIn(x0, y0, x0 + width, y0 + height), work.banks);
  if (difference) return difference;
  decor_reed_clumps_in(Dm, x0, y0, x0 + width - 1, y0 + height - 1, work.clumps);
  return clumps_diff(Dr.reedClumpsIn(x0, y0, x0 + width - 1, y0 + height - 1), work.clumps, rules);
}

// ---- the Hollow Tree ----
function site_diff(want, got, ok, ax, ay) {
  if (!want) return ok ? fail('site of ' + ax + ',' + ay + ' (the port has one, the reference none)', -1) : null;
  return ok && want.x === got.x && want.y === got.y && want.slot[0] === got.ax && want.slot[1] === got.ay ? null : fail('site of ' + ax
    + ',' + ay, -1);
}

function hollow_diff(Dr, Dm, land) {
  const one = { x: 0, y: 0, ax: 0, ay: 0 }, reach = { x0: 0, y0: 0, x1: 0, y1: 0 }, slots = slots_list();
  decor_hollow_slots(Dm, slots);
  const rs = Dr.hollowSlots();
  if (rs.length !== slots.n || rs.some((slot, i) => slot[0] !== slots.ax[i] || slot[1] !== slots.ay[i])) return fail('hollow slots', -1);
  for (const slot of land.slots) {
    const difference = site_diff(Dr.hollowSiteOf(slot.ax, slot.ay), one, decor_hollow_site_of(Dm, slot.ax, slot.ay, one), slot.ax, slot.ay);
    if (difference) return difference;
    const want_reach = Dr.hollowReach(slot.ax, slot.ay), ok = decor_hollow_reach(Dm, slot.ax, slot.ay, reach) === 1;
    if (!!want_reach !== ok || (want_reach && (want_reach.x0 !== reach.x0 || want_reach.y0 !== reach.y0 || want_reach.x1 !== reach.x1 ||
        want_reach.y1 !== reach.y1))) return fail('reach of ' + slot.ax + ',' + slot.ay, -1);
  }
  const box = [0, 0, land.W - 1, land.H - 1], list = sites_list(), rl = Dr.hollowSitesIn(...box);
  decor_hollow_sites_in(Dm, ...box, list);
  if (rl.length !== list.n || rl.some((site, i) => site.x !== list.x[i] || site.y !== list.y[i])) return fail('hollowSitesIn', -1);
  return null;
}

// ---- the tile questions ----
function tile_diff(Dr, Dm, rules, x, y) {
  if (Dr.flags(x, y) !== decor_flags(Dm, x, y)) return fail('flags', x);
  if (Dr.plain(x, y) !== decor_plain(Dm, x, y)) return fail('plain', x);
  if (Dr.isLip(x, y) !== decor_is_lip(Dm, x, y)) return fail('isLip', x);
  if (Dr.grassTile(x, y) !== decor_grass_tile(Dm, x, y)) return fail('grassTile', x);
  if (Dr.shoreCorner(x, y) !== decor_shore_corner(Dm, x, y)) return fail('shoreCorner', x);
  for (let fi = 0; fi < FAM_N; fi++) {
    if (Dr.stands(fi, x, y) !== decor_stands(Dm, fi, x, y, true) ||
        Dr.stands(fi, x, y, false) !== decor_stands(Dm, fi, x, y, false)) return fail('stands ' + fi, x);
    if (Dr.free(fi, x, y) !== decor_free(Dm, fi, x, y)) return fail('free ' + fi, x);
    const want_member = Dr.memberOf(fi, x, y), got_member = decor_member_of(Dm, fi, x, y);
    if ((want_member || null) !== (got_member >= 0 ? rules.words[got_member] : null)) return fail('memberOf ' + fi, x);
  }
  return null;
}

function footprint_diff(Dr, rules, props) {
  const fp = { n: 0, x: new Int32Array(8), y: new Int32Array(8) };
  for (const prop of Dr.propsIn(props.x0, props.y0, props.x1, props.y1)) {
    decor_footprint(rules.words.indexOf(prop.kind), FAM_WORDS.indexOf(prop.fam), prop.x, prop.y, fp);
    const ref = Dr.footprint(prop);
    if (ref.length !== fp.n || ref.some(([ref_x, ref_y], i) => ref_x !== fp.x[i] || ref_y !== fp.y[i])) return fail('footprint', prop.x);
  }
  return null;
}

function cell_at(ref, slot_x, slot_y) {
  return { X: slot_x, Y: slot_y, x0: slot_x * ref.CW - 1, y0: slot_y * ref.CH - 1, w: ref.CW + 2, h: ref.CH + 2 };
}

// --rim: the four corner cells and every fourth cell of the outer ring, where a cell's window runs off the
// map (decor-k.mjs in_map); else n seeded cells.
export function cells_of(ref, seed, count, rim) {
  const out = [];
  if (rim) {
    for (const [slot_x, slot_y] of [[0, 0], [ref.RW - 1, 0], [0, ref.RH - 1], [ref.RW - 1, ref.RH - 1]]) out.push(cell_at(ref, slot_x,
      slot_y));
    for (let slot_x = 4; slot_x < ref.RW - 1; slot_x += 4) out.push(cell_at(ref, slot_x, 0), cell_at(ref, slot_x, ref.RH - 1));
    for (let slot_y = 4; slot_y < ref.RH - 1; slot_y += 4) out.push(cell_at(ref, 0, slot_y), cell_at(ref, ref.RW - 1, slot_y));
    return out;
  }
  const next = stream(seed);
  for (let i = 0; i < count; i++) {
    const cell = next(ref.RW * ref.RH);
    out.push(cell_at(ref, cell % ref.RW, Math.floor(cell / ref.RW)));
  }
  return out;
}

async function open_ref() {
  const root = ref_root() + '/prototypes/exploration/src/gen7/', place = await import(pathToFileURL(root + 'place.mjs').href);
  if (typeof place.landOf !== 'function') {
    throw new Error('the reference has no export of landOf: add the line `export { landOf };` at the end of ' + root
      + 'place.mjs in your private copy (LAND_REF)');
  }
  return place;
}

export function work_lists() {
  return { props: props_list(32768), decals: decals_list(32768), banks: banks_list(4096), clumps: clumps_list(4096) };
}

async function check_seed(place, rules, seed, nCells, nTiles, rim) {
  const land = place.landOf(seed), Dr = place.decorOf(seed), readers = land_over(land, rules.biomeWords), Dm = land_decor_make(seed,
    readers, rules,
      decor_new());
  const cells = cells_of(place, seed, nCells, rim), work = work_lists(), next = stream(seed + 1), res = { seed, cells: cells.length, equal
    : 0,
      first: null, tiles: 0, props: 0, decals: 0, banks: 0, clumps: 0, sites: 0 };
  const note = (difference, what) => { if (difference && !res.first) res.first = { what, key: difference.key, index: difference.index };
    return difference === null; };
  const per = Math.ceil(nTiles / cells.length);
  for (const cell of cells) {
    let ok = note(cell_diff(Dr, Dm, rules, cell, work), 'cell ' + cell.X + ',' + cell.Y);
    res.props += work.props.n;
    res.decals += work.decals.n;
    res.banks += work.banks.n;
    res.clumps += work.clumps.n;
    ok = note(footprint_diff(Dr, rules, { x0: cell.x0, y0: cell.y0, x1: cell.x0 + cell.w - 1, y1: cell.y0 + cell.h - 1 }),
        'footprint of cell ' + cell.X + ',' + cell.Y) && ok;
    for (let i = 0; i < per; i++) {
      const x = cell.x0 + next(cell.w), y = cell.y0 + next(cell.h);
      res.tiles++;
      if (!note(tile_diff(Dr, Dm, rules, x, y), 'tile ' + x + ',' + y)) { ok = false; break; }
    }
    if (ok) res.equal++;
  }
  note(hollow_diff(Dr, Dm, land), 'hollow');
  res.sites = Dr.hollowSites().length;
  return res;
}

function rules_of() {
  return decor_rules(json('map-rules.json'), json('set.json'), json('pieces.json'));
}

function run_worker(seed, cells, tiles, rim) {
  return new Promise((resolve) => {
    const prop = spawn(process.execPath, ['--max-old-space-size=6000', new URL(import.meta.url).pathname, '--worker', String(seed),
        String(cells), String(tiles), rim ? 'rim' : 'cells'], { env: process.env });
    let out = '';
    prop.stdout.on('data', (difference) => { out += difference; });
    prop.stderr.on('data', (difference) => { out += difference; });
    prop.on('close', () => {
      const line = out.split('\n').find((line) => line.startsWith('RESULT '));
      resolve(line ? JSON.parse(line.slice(7)) : { seed, cells: 0, equal: 0, tiles: 0, first: { what: 'worker failed',
          key: out.slice(-400), index: -1 } });
    });
  });
}

async function run_parallel(seeds, cells, tiles, rim) {
  const results = [];
  let next = 0;
  const lane = async () => {
    while (next < seeds.length) {
      const seed = seeds[next++], result = await run_worker(seed, cells, tiles, rim);
      results.push(result);
      const counts = `props ${result.props}, decals ${result.decals}, reed banks ${result.banks}, `
        + `reed clumps ${result.clumps}, hollow sites ${result.sites}`;
      const diff = result.first ? `; first difference at ${result.first.what}: ${result.first.key} ${result.first.index}` : '';
      console.log(`seed ${seed}: ${result.equal} of ${result.cells} cells equal, ${result.tiles} tiles (${counts})${diff}`);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, lane));
  return results;
}

async function main() {
  const argv = process.argv.slice(2), all = argv.includes('--all');
  const arg = (name, dflt) => (argv.includes(name) ? Number(argv[argv.indexOf(name) + 1]) : dflt);
  if (argv[0] === '--worker') {
    const result = await check_seed(await open_ref(), rules_of(), Number(argv[1]), Number(argv[2]), Number(argv[3]), argv[4] === 'rim');
    console.log('RESULT ' + JSON.stringify(result));
    return 0;
  }
  const seeds = seeds_of(all, 'decor').slice(0, arg('--seeds', all ? 48 : 3)), cells = arg('--cells', CELLS), tiles = arg('--tiles', TILES);
  const results = await run_parallel(seeds, cells, tiles, argv.includes('--rim'));
  const by = Object.fromEntries(results.map((result) => [result.seed, result.first ? { key: result.first.what + ': ' + result.first.key,
      index: result.first.index } : null]));
  const code = await run_module('decor', seeds, (seed) => by[seed]);
  parts_line('decor', ['cells', 'hollow', 'tiles']);
  return code;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await main();
