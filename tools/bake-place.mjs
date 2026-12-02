// Bakes one place of the reference's realm into the rewrite's data format (docs/place-format.md).
//   node tools/bake-place.mjs --ref <reference tree> --seed 1 [--cell N] [--out baked]      write the files
//   node tools/bake-place.mjs --ref <reference tree> --seed 1 [--cell N] [--out baked] --check   bake again and compare with the files
// <reference tree> is the game repo's commit f901589 unpacked into scratch (docs/place-format.md says how); this tool never writes there.
// The land is the reference's own: bakedCell makes the place, layout7 reads it as the page does, writeBaked gives the .mbplace bytes whose hash goes in the file.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { canon } from './canon.mjs';

const REF_COMMIT = 'f901589';
const HOME_SLOT = [2, 2];   // the home region's slot (logic/regions.mjs CENTER); the first world of a seed lives there
const BIOME_V = 3;   // the playtest seeds' kind version (data/playtest-seeds.mjs PLAYTEST_BIOME_V)
const FORMAT = 1;

function args(argv) {
  const a = { ref: '', seed: 1, cell: -1, out: 'baked', check: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') a.check = true;
    else if (argv[i] === '--ref') a.ref = argv[++i];
    else if (argv[i] === '--seed') a.seed = Number(argv[++i]);
    else if (argv[i] === '--cell') a.cell = Number(argv[++i]);
    else if (argv[i] === '--out') a.out = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!a.ref) throw new Error('--ref <reference tree> is needed');
  return a;
}

// Typed arrays become plain arrays and functions go; the result is what JSON.stringify writes.
function plain(x) {
  if (typeof x === 'function') return undefined;
  if (ArrayBuffer.isView(x)) return Array.from(x);
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') {
    const o = {};
    for (const k of Object.keys(x)) { const v = plain(x[k]); if (v !== undefined) o[k] = v; }
    return o;
  }
  return x;
}

export async function openReference(ref) {
  const P = ref.replace(/\/$/, '') + '/prototypes/';
  const w7 = await import(pathToFileURL(P + 'exploration/src/gen7/world7.mjs').href);
  const fmt = await import(pathToFileURL(P + 'places/src/format/read.mjs').href);
  const baked = await import(pathToFileURL(P + 'places/src/format/baked.mjs').href);
  const world = await import(pathToFileURL(P + 'exploration/src/logic/world.mjs').href);
  const bytes = (n) => new Uint8Array(readFileSync(P + 'places/baked/' + n));
  const ts = fmt.readTileSet(bytes('ninja-test.mbtiles'));
  const terrains = JSON.parse(readFileSync(P + 'places/baked/terrain.json', 'utf8')).terrains;
  const desc = w7.reviveLayers(JSON.parse(readFileSync(P + 'exploration/art/gen7/layers.json', 'utf8')));
  return { w7, baked, fmt, world, ts, ctx: { ts, terrains, desc } };
}

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

// What the walk reads of the page's layout: the tiles of the place as the page lays them (24 x 28), who can reach which, and the set pieces.
const GRID_KEYS = ['w', 'h', 'name', 'cave', 'shade', 'tiles', 'terr', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId', 'mainComp', 'compOfSide',
  'spawnPt', 'openings', 'spawns', 'feats', 'stamps', 'strikes', 'signs', 'traces', 'findSlots', 'podSlots'];

export function bakePlace(R, seed, cell) {
  const G = R.w7.genWorld7(seed, HOME_SLOT);
  const c = cell < 0 ? G.spawns[0] : cell;
  const b = R.w7.bakedCell(R.ctx, seed, HOME_SLOT, c, BIOME_V);
  // The bytes are taken before the page's layout touches the cell (a layout may add to it).
  const mbplace = R.baked.writeBaked(b.ir, b.place, { seed, cell: c });
  // The live game plays a place read from these bytes (a package cell), so the file holds what the bytes hold, and the grid is the layout the game lays from them.
  const read = R.baked.readBaked(mbplace);
  const grid = gridOf(R.w7.layout7(R.ctx, G, seed, HOME_SLOT, String(c), () => false, BIOME_V, read));
  const made = gridOf(R.w7.layout7(R.ctx, G, seed, HOME_SLOT, String(c), () => false, BIOME_V, b));
  grid.fits = fitsOf(R, G, seed, c, mbplace, grid);
  return { id: b.place.id, seed, cell: c, grid, place: plain(R.fmt.readPlace(mbplace)), origin: plain(read.ir.origin), mbplaceSha: sha(mbplace), mbplaceBytes: mbplace.length,
    layoutDiffers: differing(made, grid) };
}

// The reference lays a place against the sides shut at play time (index.html layout(): layout7In(..., side => crossReason(...))), which moves set pieces off the band along a shut side.
// Only the shut sides that have a way in change the layout; each such set is laid by the reference's own layout7 from freshly read bytes, as bakePlace does (docs/layout-fit.md).
// fits = { by, list }: by[set] (the set as bits, SHUT_BIT) is 0 where the grid's own lists hold, else 1 + the index of the fit in list; each fit is the four keys that change, whole.
const SHUT_BIT = { N: 1, S: 2, W: 4, E: 8 };
const FIT_KEYS = ['feats', 'findSlots', 'podSlots', 'strikes'];

function fitsOf(R, G, seed, cell, mbplace, grid) {
  const ways = new Set(grid.openings.map((o) => o.side));
  let wayBits = 0;
  for (const s of ways) wayBits |= SHUT_BIT[s];
  const by = new Array(16).fill(0);
  const list = [];
  const index = new Map();   // canon of a fit -> its number in by
  const own = canon(FIT_KEYS.map((k) => grid[k]));
  const done = new Map();    // the set masked to the sides with a way in -> its number in by
  for (let set = 1; set < 16; set++) {
    const mask = set & wayBits;
    if (mask === 0) continue;
    if (!done.has(mask)) {
      const read = R.baked.readBaked(mbplace);
      const lay = gridOf(R.w7.layout7(R.ctx, G, seed, HOME_SLOT, String(cell), (side) => (mask & SHUT_BIT[side]) !== 0, BIOME_V, read));
      for (const k of GRID_KEYS) {
        if (FIT_KEYS.includes(k)) continue;
        if (canon(lay[k]) !== canon(grid[k])) throw new Error('shut sides ' + mask + ' change the grid key ' + k);
      }
      if (canon(lay.raised) !== canon(grid.raised)) throw new Error('shut sides ' + mask + ' change the grid key raised');
      const fit = FIT_KEYS.map((k) => lay[k]);
      const text = canon(fit);
      if (text === own) done.set(mask, 0);
      else {
        if (!index.has(text)) { index.set(text, list.length + 1); list.push(Object.fromEntries(FIT_KEYS.map((k, i) => [k, fit[i]]))); }
        done.set(mask, index.get(text));
      }
    }
    by[set] = done.get(mask);
  }
  return { by, list };
}

function gridOf(lay) {
  const grid = {};
  for (const k of GRID_KEYS) grid[k] = plain(lay[k]);
  // raised land (where a walk lifts the veil six tiles round, not four): the page asks a function; the file holds one byte a tile
  grid.raised = Array.from({ length: lay.w * lay.h }, (_, i) => (lay.raisedFn && lay.raisedFn(i % lay.w, (i / lay.w) | 0) ? 1 : 0));
  return grid;
}

// The grid keys whose content differs between the layout of the cell the generator made and the layout of the cell read from its bytes (the order of a record's fields does not count).
function differing(made, read) {
  return GRID_KEYS.filter((k) => canon(made[k]) !== canon(read[k]));
}

// The file: a record, one top-level key to a line, so a change reads in a diff.
export function placeFile(p) {
  const rec = { format: FORMAT, id: p.id, seed: p.seed, cell: p.cell, slot: HOME_SLOT, biomeV: BIOME_V, reference: REF_COMMIT, mbplaceSha256: p.mbplaceSha, mbplaceBytes: p.mbplaceBytes,
    origin: p.origin, place: p.place, grid: p.grid };
  return '{\n' + Object.keys(rec).map((k) => JSON.stringify(k) + ':' + JSON.stringify(rec[k])).join(',\n') + '\n}\n';
}

// The tile set: JSON for the tables, the two 8-bit atlases raw (48 px frames, one byte a pixel, indexes into the palette).
function tileFiles(ts) {
  const meta = { format: FORMAT, reference: REF_COMMIT, id: ts.id, tile: ts.tile, palette: ts.palette, lightTables: ts.lightTables.map((l) => ({ name: l.name, map: Array.from(l.map) })),
    tiles: ts.tiles, pairs: ts.pairs, sprites: ts.sprites, cycles: ts.cycles, atlas48Bytes: ts.atlas48.length, spriteAtlas48Bytes: ts.spriteAtlas48.length,
    atlas48Sha256: sha(ts.atlas48), spriteAtlas48Sha256: sha(ts.spriteAtlas48) };
  const text = '{\n' + Object.keys(meta).map((k) => JSON.stringify(k) + ':' + JSON.stringify(meta[k])).join(',\n') + '\n}\n';
  return { meta: text, atlas: ts.atlas48, sprites: ts.spriteAtlas48 };
}

// The reference's own tile-kind table: which kinds block a step (logic/world.mjs T and T_BLOCK).
function walkFile(world) {
  const rec = { format: FORMAT, reference: REF_COMMIT, T: world.T, T_BLOCK: world.T_BLOCK };
  return '{\n' + Object.keys(rec).map((k) => JSON.stringify(k) + ':' + JSON.stringify(rec[k])).join(',\n') + '\n}\n';
}

function sameFile(path, want) {
  try { return Buffer.compare(readFileSync(path), Buffer.from(want)) === 0; } catch { return false; }
}

async function main() {
  const a = args(process.argv.slice(2));
  const R = await openReference(a.ref);
  const p = bakePlace(R, a.seed, a.cell), t = tileFiles(R.ts);
  const files = [[`${a.out}/places/${p.id}.json`, placeFile(p)], [`${a.out}/tiles/${R.ts.id}.json`, t.meta], [`${a.out}/tiles/${R.ts.id}.atlas48.bin`, t.atlas],
    [`${a.out}/tiles/${R.ts.id}.sprites48.bin`, t.sprites], [`${a.out}/walk.json`, walkFile(R.world)]];
  let bad = 0;
  console.log((p.layoutDiffers.length ? 'DIFF  ' : 'same  ') + 'the layout read from the .mbplace bytes against the layout of the cell as made' + (p.layoutDiffers.length ? ': ' + p.layoutDiffers.join(', ') : ''));
  if (p.layoutDiffers.length) bad++;
  for (const [path, body] of files) {
    if (a.check) {
      const ok = sameFile(path, body);
      console.log((ok ? 'same  ' : 'DIFF  ') + path);
      if (!ok) bad++;
    } else {
      mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
      writeFileSync(path, body);
      console.log('wrote ' + path + ' (' + Buffer.byteLength(body) + ' bytes)');
    }
  }
  console.log(`place ${p.id}: seed ${p.seed}, cell ${p.cell}, .mbplace ${p.mbplaceBytes} bytes, sha256 ${p.mbplaceSha}`);
  if (bad) process.exit(1);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main();   // run as a tool; importing it (tools/bake-all.mjs) runs nothing
