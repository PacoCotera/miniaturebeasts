// The reference's own baker, held as the proof (tools/bake-place.mjs --ref <tree>): it makes a place by the reference's modules, so
// the port's place can be compared with it a cell.
// <reference tree> is the game repo's commit f901589 unpacked into scratch (docs/place-format.md says how); nothing here writes there.
// bakedCell makes the place, layout7 reads it as the page does, writeBaked gives the .mbplace bytes the place file's grid is read back
// from. This path also makes the tile set's sources (assets/tiles/, tools/tileset-source.mjs): the port does not make them,
// they stay the reference's bytes in git.
import { readFileSync } from 'node:fs';
import { canon } from './canon.mjs';
import { openReference } from './land/ref.mjs';
import { tileset_made } from './tileset-source.mjs';
import { REF_COMMIT, HOME_SLOT, BIOME_V, GRID_KEYS, plain, placeFile } from './bake-place.mjs';

// The reference lays a place against the sides shut at play time (index.html layout(): layout7In(..., side => crossReason(...))), which
// moves set pieces off the band along a shut side.
// Only the shut sides that have a way in change the layout; each such set is laid by the reference's own layout7
// from freshly read bytes (docs/layout-fit.md).
// fits = { by, list }: by[set] (the set as bits, SHUT_BIT) is 0 where the grid's own lists hold, else 1 + the index of the fit in list;
// each fit is the four keys that change, whole.
const SHUT_BIT = { N: 1, S: 2, W: 4, E: 8 };
const FIT_KEYS = ['feats', 'findSlots', 'podSlots', 'strikes'];

function gridOf(lay) {
  const grid = {};
  for (const k of GRID_KEYS) grid[k] = plain(lay[k]);
  // raised land (where a walk lifts the veil six tiles round, not four): the page asks a function; the file holds one byte a tile
  grid.raised = Array.from({ length: lay.w * lay.h }, (_, i) => (lay.raisedFn && lay.raisedFn(i % lay.w, (i / lay.w) | 0) ? 1 : 0));
  return grid;
}

// The grid keys whose content differs between the layout of the cell the generator made and the layout of the cell read from its bytes
// (the order of a record's fields does not count).
function differing(made, read) {
  return GRID_KEYS.filter((k) => canon(made[k]) !== canon(read[k]));
}

function wayBits(grid) {
  let bits = 0;
  for (const side of new Set(grid.openings.map((opening) => opening.side))) bits |= SHUT_BIT[side];
  return bits;
}

function fitsOf(ref, world, seed, cell, mbplace, grid) {
  const ways = wayBits(grid);
  const by = new Array(16).fill(0); const list = [];
  const index = new Map();   // canon of a fit -> its number in by
  const own = canon(FIT_KEYS.map((k) => grid[k]));
  const done = new Map();    // the set masked to the sides with a way in -> its number in by
  for (let set = 1; set < 16; set++) {
    const mask = set & ways;
    if (mask === 0) continue;
    if (!done.has(mask)) {
      const read = ref.baked.readBaked(mbplace);
      const lay = gridOf(ref.w7.layout7(ref.ctx, world, seed, HOME_SLOT, String(cell), (side) => (mask & SHUT_BIT[side]) !== 0, BIOME_V,
        read));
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

// One place by the reference: the record bakePlace of tools/bake-place.mjs makes, and layoutDiffers (the keys whose layout from the
// bytes is not the layout of the cell as made).
export function bakePlaceRef(ref, seed, cell) {
  const world = ref.w7.genWorld7(seed, HOME_SLOT);
  const chosen = cell < 0 ? world.spawns[0] : cell;
  const baked = ref.w7.bakedCell(ref.ctx, seed, HOME_SLOT, chosen, BIOME_V);
  // The bytes are taken before the page's layout touches the cell (a layout may add to it).
  const mbplace = ref.baked.writeBaked(baked.ir, baked.place, { seed, cell: chosen });
  // The live game plays a place read from these bytes (a package cell), so the file holds what the bytes hold, and
  // the grid is the layout the game lays from them.
  const read = ref.baked.readBaked(mbplace);
  const grid = gridOf(ref.w7.layout7(ref.ctx, world, seed, HOME_SLOT, String(chosen), () => false, BIOME_V, read));
  const made = gridOf(ref.w7.layout7(ref.ctx, world, seed, HOME_SLOT, String(chosen), () => false, BIOME_V, baked));
  grid.fits = fitsOf(ref, world, seed, chosen, mbplace, grid);
  return { id: baked.place.id, seed, cell: chosen, slot: HOME_SLOT, grid, place: plain(ref.fmt.readPlace(mbplace)),
    origin: plain(read.ir.origin),
    layoutDiffers: differing(made, grid) };
}

// The tile set's sources by the reference (tools/tileset-source.mjs): the binary the atlases are read from, the set folder's DESK.json (who
// made each piece), the terrain list and the tile kinds' table.
function tileSources(ref, reference) {
  const prefix = ref.replace(/\/$/, '') + '/';
  const read = (path) => readFileSync(prefix + path);
  return tileset_made({ ts: reference.ts, world: reference.world, reference: REF_COMMIT, terrains: reference.ctx.terrains,
    mbtiles: read('prototypes/places/baked/ninja-test.mbtiles'),
    desk: JSON.parse(read('art/places/sets/' + reference.ts.id + '/DESK.json').toString('utf8')) });
}

// The files of one place by the reference, [path, bytes] each; the tile set's sources, [{ row, file, bytes | text }] each, which the
// tool saves to assets/tiles/ (or compares with them); and bad: 1 when the layout read from the bytes
// is not the layout of the cell as made.
export async function bakeFiles(ref, seed, cell, out) {
  const reference = await openReference(ref);
  const baked = bakePlaceRef(reference, seed, cell);
  console.log((baked.layoutDiffers.length ? 'DIFF  ' : 'same  ')
    + 'the layout read from the .mbplace bytes against the layout of the cell as made'
    + (baked.layoutDiffers.length ? ': ' + baked.layoutDiffers.join(', ') : ''));
  return { p: baked, files: [[`${out}/places/${baked.id}.json`, placeFile(baked)]], tiles: tileSources(ref, reference),
    bad: baked.layoutDiffers.length ? 1 : 0 };
}
