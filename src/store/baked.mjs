// The reader of baked places and tile sets (docs/place-format.md). The bytes come in from the caller (the platform reads files, a test reads them from disk);
// nothing here touches a file or the page. Plain records and typed arrays; a bad file comes back as an error code, not a throw.

import { FIT_SETS, FIT_MAX } from '../data/fit.mjs';

export const BAKED_FORMAT = 1;

export const BAKED_OK = 0;
export const BAKED_ERR_FORMAT = 1;     // not a file of this format version
export const BAKED_ERR_SIZE = 2;       // an array is not the length its width and height give
export const BAKED_ERR_FIELD = 3;      // a field is missing
export const BAKED_ERR_ATLAS = 4;      // an atlas is not the length the tile table says

// The fields of the page's layout that are one byte a tile, w * h of them.
const GRID_BYTES = ['tiles', 'terr', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId'];

function bytes_of(list) {
  return Uint8Array.from(list);
}

function has_fields(rec, names) {
  for (let i = 0; i < names.length; i++) if (rec[names[i]] === undefined) return 0;
  return 1;
}

// A baked place: { err, place }. place.grid is what the walk reads (w x h tiles of the page's layout); place.terrain, place.ground are the drawn layers (place.w x place.h, with the apron).
export function baked_place_load(rec) {
  const out = { err: BAKED_OK, place: null };
  if (!rec || rec.format !== BAKED_FORMAT) { out.err = BAKED_ERR_FORMAT; return out; }
  if (!has_fields(rec, ['id', 'seed', 'cell', 'origin', 'place', 'grid', 'mbplaceSha256'])) { out.err = BAKED_ERR_FIELD; return out; }
  const g = rec.grid, p = rec.place, n = g.w * g.h, pn = p.w * p.h;
  for (let i = 0; i < GRID_BYTES.length; i++) if (!g[GRID_BYTES[i]] || g[GRID_BYTES[i]].length !== n) { out.err = BAKED_ERR_SIZE; return out; }
  if (p.terrain.length !== pn || p.rimSteps.length !== pn) { out.err = BAKED_ERR_SIZE; return out; }
  if (g.fits !== undefined && (!g.fits.by || g.fits.by.length !== FIT_SETS || !g.fits.list || g.fits.list.length >= FIT_MAX)) { out.err = BAKED_ERR_SIZE; return out; }   // land f901589-2 and after; an older place has none
  const layer_n = (p.w + 1) * (p.h + 1);
  for (let i = 0; i < p.ground.length; i++) if (p.ground[i].tiles.length !== layer_n) { out.err = BAKED_ERR_SIZE; return out; }

  const grid = { w: g.w, h: g.h, name: g.name, spawn_x: g.spawnPt.x, spawn_y: g.spawnPt.y, main_comp: g.mainComp, openings: g.openings, spawns: g.spawns, feats: g.feats, stamps: g.stamps,
    strikes: g.strikes, signs: g.signs, traces: g.traces, find_slots: g.findSlots, pod_slots: g.podSlots,
    comp_side: Uint8Array.from([g.compOfSide.N ?? g.mainComp, g.compOfSide.S ?? g.mainComp, g.compOfSide.W ?? g.mainComp, g.compOfSide.E ?? g.mainComp]) };   // the ground a way in by each side leads to (north, south, west, east)
  grid.fits = g.fits === undefined ? null : { by: bytes_of(g.fits.by), list: g.fits.list };   // the layout for each set of shut sides (docs/layout-fit.md); null reads as one fit, the grid's own
  for (let i = 0; i < GRID_BYTES.length; i++) grid[GRID_BYTES[i]] = bytes_of(g[GRID_BYTES[i]]);
  grid.raised = g.raised && g.raised.length === n ? bytes_of(g.raised) : new Uint8Array(n);   // raised land: a place baked before raised land has none
  const ground = [];
  for (let i = 0; i < p.ground.length; i++) ground.push(Uint16Array.from(p.ground[i].tiles));
  out.place = { id: rec.id, seed: rec.seed, cell: rec.cell, origin_x: rec.origin.x, origin_y: rec.origin.y, sha256: rec.mbplaceSha256,
    w: p.w, h: p.h, type: p.type, terrain: bytes_of(p.terrain), ground: ground, decals: p.decals, props: p.props, canopy: p.canopy, finds: p.finds, openings: p.openings,
    spawns: p.spawns, block_mask: bytes_of(p.blockMask), rim_steps: bytes_of(p.rimSteps), grid: grid };
  return out;
}

// The tile kinds that block a step (the reference's T_BLOCK): { err, blocked } with one byte a kind.
export function baked_walk_load(rec) {
  const out = { err: BAKED_OK, blocked: null };
  if (!rec || rec.format !== BAKED_FORMAT) { out.err = BAKED_ERR_FORMAT; return out; }
  if (!has_fields(rec, ['T', 'T_BLOCK'])) { out.err = BAKED_ERR_FIELD; return out; }
  out.blocked = bytes_of(rec.T_BLOCK);
  return out;
}

// A tile set: the tables (rec) and its two atlases (Uint8Array, one byte a pixel, 48 x 48 a frame). { err, set }.
export function baked_tiles_load(rec, atlas, sprite_atlas) {
  const out = { err: BAKED_OK, set: null };
  if (!rec || rec.format !== BAKED_FORMAT) { out.err = BAKED_ERR_FORMAT; return out; }
  if (!has_fields(rec, ['id', 'tile', 'palette', 'lightTables', 'tiles', 'pairs', 'sprites', 'cycles'])) { out.err = BAKED_ERR_FIELD; return out; }
  if (atlas.length !== rec.atlas48Bytes || sprite_atlas.length !== rec.spriteAtlas48Bytes) { out.err = BAKED_ERR_ATLAS; return out; }
  for (const name in rec.sprites) rec.sprites[name].cliff = rec.sprites[name].kind.startsWith('cliff-') || rec.sprites[name].kind.startsWith('way-up') ? 1 : 0;   // the cliff's own pieces, told once: render/ground.mjs asks the number at every draw
  const light = [];
  for (let i = 0; i < rec.lightTables.length; i++) light.push({ name: rec.lightTables[i].name, map: bytes_of(rec.lightTables[i].map) });
  out.set = { id: rec.id, tile: rec.tile, palette: Uint32Array.from(rec.palette), light: light, tiles: rec.tiles, pairs: rec.pairs, sprites: rec.sprites, cycles: rec.cycles,
    atlas: atlas, sprite_atlas: sprite_atlas };
  return out;
}

// Is the step onto grid tile (x, y) blocked by its kind? Off the grid counts as blocked. (The set pieces and who stands there are the walk rules' own.)
export function baked_tile_blocked(grid, blocked, x, y) {
  if (x < 0 || y < 0 || x >= grid.w || y >= grid.h) return 1;
  return blocked[grid.tiles[y * grid.w + x]];
}
