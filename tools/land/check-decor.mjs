// The decor's checker (docs/land-maker-port.md, rule 7): for a seed the reference's `decorOf(seed)` (gen7/place.mjs) and the port's
// decor (src/land/decor.mjs), made on the reference's own `land` (its five readers
// wrapped), are asked the same things and every number of every answer is compared:
//   - for 40 cells, the rectangles decorIR asks (place.mjs 1194-1203): props (x0 - 2 .. x0 + w + 1, y0 .. y0 + h + 2), decals, reed
// banks, reed clumps: every list whole and in order;
//   - the Hollow Tree's sites, reach and slots of every region slot, and the sites of a box;
//   - `flags`, `plain`, `stands` (each family), `free`, `isLip`, `grassTile`, `shoreCorner`, `memberOf` and `footprint` on 20,000
// seeded tiles a seed, inside the cells' windows.
// equal by arithmetic: decor-decals.mjs `ab >= ac` to `>` in the rock row (a tie of two distances); decor-k.mjs `TAG.POS` 200 to 201 and decor-scatter.mjs `Z.top = q(0.995)` to `q(0.99)`
// (a tag and a field that nothing reads: no value of either changes an answer).
//   node tools/land/check-decor.mjs [--all] [--seeds N] [--cells N] [--tiles N] [--rim]    the default seeds (tools/land/ref.mjs), 40 cells and 20,000 tiles each;
// --all: the 48 seeds, four side by side; --rim: the four corner cells and every fourth cell of the outer ring instead of seeded cells (run it with --seeds 1)
// The weekly run adds one whole seed: node tools/land/check-decor.mjs --seeds 1 --cells 8000 (every cell once is 8,000: the 40 of a default run are 0.5% of a seed)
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
  let s = (seed * 2654435761 + 12345) >>> 0;
  return (n) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 4294967296) * n);
  };
}

// The land record of the port over the reference's `land` (the five readers wrapped; the slots by number).
function land_over(land, words) {
  const rec = { land, words, near: null }, n = land.slots.length, L = { rec, w: land.W, h: land.H, nslots: n, sax: new Int32Array(n),
      say: new Int32Array(n), sbiome: new Int32Array(n), sx0: new Int32Array(n), sy0: new Int32Array(n), sx1: new Int32Array(n),
      sy1: new Int32Array(n) };
  L.t = (r, x, y) => r.land.T(x, y);
  L.g = (r, x, y) => r.land.G(x, y);
  L.biome = (r, x, y) => r.words.indexOf(r.land.biome(x, y));
  L.mask = (r, x, y) => r.land.mask(x, y);
  L.ways = (r, x, y, out) => {
    const list = r.land.wayupsNear(x, y);
    out.n = list.length;
    list.forEach((a, i) => { out.x[i] = a.x; out.y[i] = a.y; out.w[i] = a.w; out.h[i] = a.h; });
    return out.n;
  };
  land.slots.forEach((s, i) => {
    L.sax[i] = s.ax;
    L.say[i] = s.ay;
    L.sbiome[i] = words.indexOf(s.biome);
    L.sx0[i] = s.x0;
    L.sy0[i] = s.y0;
    L.sx1[i] = s.x1;
    L.sy1[i] = s.y1;
  });
  return L;
}

const same = (a, b) => Object.is(a, b);
const fail = (key, index) => ({ key, index });

// ---- the lists ----
function props_diff(ref, mine, R) {
  if (ref.length !== mine.n) return fail('props length ' + ref.length + ' vs ' + mine.n, -1);
  for (let i = 0; i < ref.length; i++) {
    const p = ref[i];
    if (p.kind !== R.words[mine.kind[i]] || p.x !== mine.x[i] || p.y !== mine.y[i] || p.fam !== FAM_WORDS[mine.fam[i]] ||
        !same(p.cluster, mine.cluster[i])) return fail('props', i);
  }
  return null;
}

function decals_diff(ref, mine, R) {
  if (ref.length !== mine.n) return fail('decals length ' + ref.length + ' vs ' + mine.n, -1);
  for (let i = 0; i < ref.length; i++) {
    const d = ref[i], pxs = d.mx !== undefined;
    if (d.kind !== R.words[mine.kind[i]] || d.x !== mine.x[i] || d.y !== mine.y[i] || d.dx !== 0 || d.dy !== 0 ||
        pxs !== (mine.px[i] === 1)) return fail('decals', i);
    if (pxs && (d.mx !== mine.mx[i] || d.my !== mine.my[i])) return fail('decals mx, my', i);
  }
  return null;
}

function banks_diff(ref, mine) {
  if (ref.length !== mine.n) return fail('reed banks length', -1);
  for (let i = 0; i < ref.length; i++) if (ref[i].bx !== mine.bx[i] || ref[i].by !== mine.by[i]) return fail('reed banks', i);
  return null;
}

function clumps_diff(ref, mine, R) {
  if (ref.length !== mine.n) return fail('reed clumps length ' + ref.length + ' vs ' + mine.n, -1);
  for (let i = 0; i < ref.length; i++) {
    const c = ref[i];
    if (c.kind !== R.words[mine.kind[i]] || c.tx !== mine.tx[i] || c.ty !== mine.ty[i] || !same(c.px, mine.px[i]) ||
        !same(c.py, mine.py[i]) || c.water !== (mine.water[i] === 1)) return fail('reed clumps', i);
  }
  return null;
}

// The rectangles of a cell (place.mjs decorIR) on both sides.
export function cell_diff(Dr, Dm, R, rect, W) {
  const { x0, y0, w, h } = rect;
  decor_props_in(Dm, x0 - 2, y0, x0 + w + 1, y0 + h + 2, W.props);
  let d = props_diff(Dr.propsIn(x0 - 2, y0, x0 + w + 1, y0 + h + 2), W.props, R);
  if (d) return d;
  decor_decals_in(Dm, x0, y0, x0 + w - 1, y0 + h - 1, W.decals);
  d = decals_diff(Dr.decalsIn(x0, y0, x0 + w - 1, y0 + h - 1), W.decals, R);
  if (d) return d;
  decor_reeds_in(Dm, x0, y0, x0 + w, y0 + h, W.banks);
  d = banks_diff(Dr.reedsIn(x0, y0, x0 + w, y0 + h), W.banks);
  if (d) return d;
  decor_reed_clumps_in(Dm, x0, y0, x0 + w - 1, y0 + h - 1, W.clumps);
  return clumps_diff(Dr.reedClumpsIn(x0, y0, x0 + w - 1, y0 + h - 1), W.clumps, R);
}

// ---- the Hollow Tree ----
function site_diff(a, b, ok, ax, ay) {
  if (!a) return ok ? fail('site of ' + ax + ',' + ay + ' (the port has one, the reference none)', -1) : null;
  return ok && a.x === b.x && a.y === b.y && a.slot[0] === b.ax && a.slot[1] === b.ay ? null : fail('site of ' + ax + ',' + ay, -1);
}

function hollow_diff(Dr, Dm, land) {
  const one = { x: 0, y: 0, ax: 0, ay: 0 }, reach = { x0: 0, y0: 0, x1: 0, y1: 0 }, slots = slots_list();
  decor_hollow_slots(Dm, slots);
  const rs = Dr.hollowSlots();
  if (rs.length !== slots.n || rs.some((s, i) => s[0] !== slots.ax[i] || s[1] !== slots.ay[i])) return fail('hollow slots', -1);
  for (const s of land.slots) {
    const d = site_diff(Dr.hollowSiteOf(s.ax, s.ay), one, decor_hollow_site_of(Dm, s.ax, s.ay, one), s.ax, s.ay);
    if (d) return d;
    const r = Dr.hollowReach(s.ax, s.ay), ok = decor_hollow_reach(Dm, s.ax, s.ay, reach) === 1;
    if (!!r !== ok || (r && (r.x0 !== reach.x0 || r.y0 !== reach.y0 || r.x1 !== reach.x1 ||
        r.y1 !== reach.y1))) return fail('reach of ' + s.ax + ',' + s.ay, -1);
  }
  const box = [0, 0, land.W - 1, land.H - 1], list = sites_list(), rl = Dr.hollowSitesIn(...box);
  decor_hollow_sites_in(Dm, ...box, list);
  if (rl.length !== list.n || rl.some((h, i) => h.x !== list.x[i] || h.y !== list.y[i])) return fail('hollowSitesIn', -1);
  return null;
}

// ---- the tile questions ----
function tile_diff(Dr, Dm, R, x, y) {
  if (Dr.flags(x, y) !== decor_flags(Dm, x, y)) return fail('flags', x);
  if (Dr.plain(x, y) !== decor_plain(Dm, x, y)) return fail('plain', x);
  if (Dr.isLip(x, y) !== decor_is_lip(Dm, x, y)) return fail('isLip', x);
  if (Dr.grassTile(x, y) !== decor_grass_tile(Dm, x, y)) return fail('grassTile', x);
  if (Dr.shoreCorner(x, y) !== decor_shore_corner(Dm, x, y)) return fail('shoreCorner', x);
  for (let fi = 0; fi < FAM_N; fi++) {
    if (Dr.stands(fi, x, y) !== decor_stands(Dm, fi, x, y, true) ||
        Dr.stands(fi, x, y, false) !== decor_stands(Dm, fi, x, y, false)) return fail('stands ' + fi, x);
    if (Dr.free(fi, x, y) !== decor_free(Dm, fi, x, y)) return fail('free ' + fi, x);
    const m = Dr.memberOf(fi, x, y), c = decor_member_of(Dm, fi, x, y);
    if ((m || null) !== (c >= 0 ? R.words[c] : null)) return fail('memberOf ' + fi, x);
  }
  return null;
}

function footprint_diff(Dr, R, props) {
  const fp = { n: 0, x: new Int32Array(8), y: new Int32Array(8) };
  for (const p of Dr.propsIn(props.x0, props.y0, props.x1, props.y1)) {
    decor_footprint(R.words.indexOf(p.kind), FAM_WORDS.indexOf(p.fam), p.x, p.y, fp);
    const ref = Dr.footprint(p);
    if (ref.length !== fp.n || ref.some(([a, b], i) => a !== fp.x[i] || b !== fp.y[i])) return fail('footprint', p.x);
  }
  return null;
}

function cell_at(ref, X, Y) {
  return { X, Y, x0: X * ref.CW - 1, y0: Y * ref.CH - 1, w: ref.CW + 2, h: ref.CH + 2 };
}

// --rim: the four corner cells and every fourth cell of the outer ring, where a cell's window runs off the map (decor-k.mjs in_map); else n seeded cells.
export function cells_of(ref, seed, n, rim) {
  const out = [];
  if (rim) {
    for (const [X, Y] of [[0, 0], [ref.RW - 1, 0], [0, ref.RH - 1], [ref.RW - 1, ref.RH - 1]]) out.push(cell_at(ref, X, Y));
    for (let X = 4; X < ref.RW - 1; X += 4) out.push(cell_at(ref, X, 0), cell_at(ref, X, ref.RH - 1));
    for (let Y = 4; Y < ref.RH - 1; Y += 4) out.push(cell_at(ref, 0, Y), cell_at(ref, ref.RW - 1, Y));
    return out;
  }
  const next = stream(seed);
  for (let i = 0; i < n; i++) {
    const c = next(ref.RW * ref.RH);
    out.push(cell_at(ref, c % ref.RW, Math.floor(c / ref.RW)));
  }
  return out;
}

async function open_ref() {
  const root = ref_root() + '/prototypes/exploration/src/gen7/', place = await import(pathToFileURL(root + 'place.mjs').href);
  if (typeof place.landOf !== 'function') {
    throw new Error('the reference has no export of landOf: add the line `export { landOf };` at the end of ' + root + 'place.mjs in your private copy (LAND_REF)');
  }
  return place;
}

export function work_lists() {
  return { props: props_list(32768), decals: decals_list(32768), banks: banks_list(4096), clumps: clumps_list(4096) };
}

async function check_seed(place, R, seed, nCells, nTiles, rim) {
  const land = place.landOf(seed), Dr = place.decorOf(seed), L = land_over(land, R.biomeWords), Dm = land_decor_make(seed, L, R,
      decor_new());
  const cells = cells_of(place, seed, nCells, rim), W = work_lists(), next = stream(seed + 1), res = { seed, cells: cells.length, equal: 0,
      first: null, tiles: 0, props: 0, decals: 0, banks: 0, clumps: 0, sites: 0 };
  const note = (d, what) => { if (d && !res.first) res.first = { what, key: d.key, index: d.index }; return d === null; };
  const per = Math.ceil(nTiles / cells.length);
  for (const c of cells) {
    let ok = note(cell_diff(Dr, Dm, R, c, W), 'cell ' + c.X + ',' + c.Y);
    res.props += W.props.n;
    res.decals += W.decals.n;
    res.banks += W.banks.n;
    res.clumps += W.clumps.n;
    ok = note(footprint_diff(Dr, R, { x0: c.x0, y0: c.y0, x1: c.x0 + c.w - 1, y1: c.y0 + c.h - 1 }),
        'footprint of cell ' + c.X + ',' + c.Y) && ok;
    for (let i = 0; i < per; i++) {
      const x = c.x0 + next(c.w), y = c.y0 + next(c.h);
      res.tiles++;
      if (!note(tile_diff(Dr, Dm, R, x, y), 'tile ' + x + ',' + y)) { ok = false; break; }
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
    const p = spawn(process.execPath, ['--max-old-space-size=6000', new URL(import.meta.url).pathname, '--worker', String(seed),
        String(cells), String(tiles), rim ? 'rim' : 'cells'], { env: process.env });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    p.on('close', () => {
      const line = out.split('\n').find((l) => l.startsWith('RESULT '));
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
      const seed = seeds[next++], r = await run_worker(seed, cells, tiles, rim);
      results.push(r);
      const counts = `props ${r.props}, decals ${r.decals}, reed banks ${r.banks}, reed clumps ${r.clumps}, hollow sites ${r.sites}`;
      const diff = r.first ? `; first difference at ${r.first.what}: ${r.first.key} ${r.first.index}` : '';
      console.log(`seed ${seed}: ${r.equal} of ${r.cells} cells equal, ${r.tiles} tiles (${counts})${diff}`);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, lane));
  return results;
}

async function main() {
  const argv = process.argv.slice(2), all = argv.includes('--all');
  const arg = (name, dflt) => (argv.includes(name) ? Number(argv[argv.indexOf(name) + 1]) : dflt);
  if (argv[0] === '--worker') {
    const r = await check_seed(await open_ref(), rules_of(), Number(argv[1]), Number(argv[2]), Number(argv[3]), argv[4] === 'rim');
    console.log('RESULT ' + JSON.stringify(r));
    return 0;
  }
  const seeds = seeds_of(all, 'decor').slice(0, arg('--seeds', all ? 48 : 3)), cells = arg('--cells', CELLS), tiles = arg('--tiles', TILES);
  const results = await run_parallel(seeds, cells, tiles, argv.includes('--rim'));
  const by = Object.fromEntries(results.map((r) => [r.seed, r.first ? { key: r.first.what + ': ' + r.first.key,
      index: r.first.index } : null]));
  const code = await run_module('decor', seeds, (s) => by[s]);
  parts_line('decor', ['cells', 'hollow', 'tiles']);
  return code;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await main();
