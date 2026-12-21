// Bakes each seed's map.bin once, from the place files already baked (places/<cell>.bin) (docs/map.md, 'Who writes it'):
// baked/land/<version>/seeds/<seed>/map.bin. For each cell of the seed's manifest the place is viewed (store/place.mjs,
// store/level.mjs) and drawn whole at 48 px a tile with the game's own drawer (render/placepic.mjs: the ground, and apart from it the
// props and crowns) in the day's clear light with no fruit, stone, pod or creature,
// reduced to the three levels (land/map-shrink.mjs), and packed (land/map-pack.mjs) with its landmark and the landmark's name. The flag
// stands where the place's spawn point is; every place is told. A cell with no place has a picture of no bytes.
//   node tools/bake-map.mjs [--check] [seed[:across,down] ...] [--slot across,down] [--ring1 <biome>]     no seeds: all the set's seeds
//   (tools/land-slot.mjs); --check bakes
//   again and compares with the file that is there
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { land_dir, land_targets } from './land-slot.mjs';
import { APRON, TILE, VIEW_W } from '../src/data/walk.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../src/store/place.mjs';
import { tiles_load } from '../src/store/tiles.mjs';
import { PACK_OK } from '../src/store/pack.mjs';
import { level_make } from '../src/store/level.mjs';
import { placepic_new, placepic_begin, placepic_cut } from '../src/render/placepic.mjs';
import { shrink_new, shrink_level } from '../src/land/map-shrink.mjs';
import { LM_WORDS } from '../src/land/landmarks-k.mjs';
import { mappack_new, mappack_start, mappack_cell, mappack_bytes } from '../src/land/map-pack.mjs';
import { MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_TILE_PX, MAPFILE_SCALE, MAPFILE_LEVELS } from '../src/data/mapfile.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');
const PIC_W = MAPFILE_TILES_W * MAPFILE_TILE_PX;
const PIC_H = MAPFILE_TILES_H * MAPFILE_TILE_PX;
// the drawer's piece is VIEW_W x VIEW_H pixels; a piece of whole tiles that fits is 8 across and 11 down, so each of the three
// levels' blocks lies inside one piece
const CHUNK_TILES_W = 8;
const CHUNK_TILES_H = 11;
const all_lifted = () => 1;

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const bin = (path) => new Uint8Array(readFileSync(path));

// What every seed's bake shares, made once: the tile set, the walk table, the rules, the drawer and the file's
// record, and the buffers a place goes through.
function context_make() {
  const tiles = tiles_load(bin(join(ROOT, 'baked/pack/tiles.pack')));
  if (tiles.err !== PACK_OK) throw new Error('the tile set is not whole (code ' + tiles.err + ')');
  const pic = [];
  for (let level = 0; level < MAPFILE_LEVELS; level++)
    pic.push(new Uint8Array(MAPFILE_TILES_W * MAPFILE_SCALE[level] * MAPFILE_TILES_H * MAPFILE_SCALE[level]));
  return {
    set: tiles.set, blocked: tiles.set.blocked, shrink: shrink_new(json(join(BAKED, 'land-rules/map-shrink.json'))),
    drawer: placepic_new(), file: mappack_new(),
      whole: { pixels: new Uint8Array(PIC_W * PIC_H), props: new Uint8Array(PIC_W * PIC_H), w: PIC_W, h: PIC_H },
    entry: { told: 1, flag_x: 0, flag_y: 0, landmark: null, pic },
  };
}

// The place drawn whole into ctx.whole (a picture: palette numbers, and apart from them the props layer, non-zero
// where a prop or crown is), a piece at a time.
function place_draw(ctx, place, lv) {
  const drawer = ctx.drawer;
  placepic_begin(drawer, place, lv, ctx.set);
  for (let ty = 0; ty < MAPFILE_TILES_H; ty += CHUNK_TILES_H) {
    for (let tx = 0; tx < MAPFILE_TILES_W; tx += CHUNK_TILES_W) {
      placepic_cut(drawer, all_lifted, (APRON + tx) * TILE, (APRON + ty) * TILE);
      chunk_copy(ctx, tx * TILE, ty * TILE);
    }
  }
}

// The part of the piece that is this chunk's own (its whole tiles) copied into the place's picture at (x0, y0).
function chunk_copy(ctx, x0, y0) {
  const drawer = ctx.drawer;
  for (let y = 0; y < CHUNK_TILES_H * TILE && y0 + y < PIC_H; y++) {
    for (let x = 0; x < CHUNK_TILES_W * TILE; x++) {
      const prop = drawer.sprites[y * VIEW_W + x];
      ctx.whole.pixels[(y0 + y) * PIC_W + x0 + x] = prop !== 0 ? prop : drawer.ground[y * VIEW_W + x];
      ctx.whole.props[(y0 + y) * PIC_W + x0 + x] = prop !== 0 ? 1 : 0;
    }
  }
}

// The cell's entry of the file from its place record (places/<cell>.bin, viewed): the three levels and the flag.
function entry_make(ctx, bytes, cell) {
  const place = place_new();
  const code = place_view(bytes, place);
  if (code !== PLACE_VIEW_OK) throw new Error('place of cell ' + cell + ' is not whole (code ' + code + ')');
  if (place.width !== MAPFILE_TILES_W || place.height !== MAPFILE_TILES_H)
    throw new Error('place of cell ' + cell + ' is ' + place.width + ' x ' + place.height + ' tiles, the map file holds '
    + MAPFILE_TILES_W + ' x ' + MAPFILE_TILES_H);
  place_draw(ctx, place, level_make(place, ctx.blocked));
  for (let level = 0; level < MAPFILE_LEVELS; level++) shrink_level(ctx.shrink, level, ctx.whole, ctx.entry.pic[level]);
  ctx.entry.flag_x = place.spawn_x;
  ctx.entry.flag_y = place.spawn_y;
}

// The cell's landmark, as the place's own file keeps it. The place's .bin (viewed above) does not
// carry it (docs/place-format-3.md): it is read
// from the place's JSON (places/<id>.json, `place.holdLandmark`) the way
// tools/bake-creatures.mjs reads a place's JSON, until the land's own
// places carry it. Null for a place with none.
function landmark_read(dir, id) {
  const landmark = json(join(dir, 'places', id + '.json')).place.holdLandmark;
  if (!landmark) return null;
  const kind = LM_WORDS.indexOf(landmark.kind);
  if (kind < 0) throw new Error('place ' + id + ' has a landmark of the kind "' + landmark.kind + '", which the land does not know');
  return { kind, x: landmark.x, y: landmark.y, name: landmark.name };
}

// One seed's map.bin: the bytes (a view into the context's file record, good until the next seed) and the figures of the bake.
export function bake_seed(ctx, seed, slot) {
  const dir = land_dir(BAKED, seed, slot);
  const man = json(join(dir, 'creatures.json'));
  const ids = new Array(MAPFILE_CELLS).fill(null);
  for (const id of Object.keys(man.places)) ids[man.places[id].cell] = id;
  mappack_start(ctx.file, seed);
  let largest = 0;
  for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
    if (ids[cell] === null) { mappack_cell(ctx.file, null); continue; }
    entry_make(ctx, bin(join(dir, 'places', cell + '.bin')), cell);
    ctx.entry.landmark = landmark_read(dir, ids[cell]);
    const before = ctx.file.end[0] + ctx.file.end[1] + ctx.file.end[2];
    mappack_cell(ctx.file, ctx.entry);
    largest = Math.max(largest, ctx.file.end[0] + ctx.file.end[1] + ctx.file.end[2] - before);
  }
  return { bytes: mappack_bytes(ctx.file), by_level: Array.from(ctx.file.end), largest, path: join(dir, 'map.bin') };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const { targets: seeds } = land_targets(args.filter((argument) => argument !== '--check'));
  const ctx = context_make();
  let stale = 0, total = 0, smallest = Infinity, biggest = 0, largest = 0;
  const started = performance.now();
  for (const { seed, slot } of seeds) {
    const result = bake_seed(ctx, seed, slot);
    total += result.bytes.length;
    smallest = Math.min(smallest, result.bytes.length);
    biggest = Math.max(biggest, result.bytes.length);
    largest = Math.max(largest, result.largest);
    if (check) {
      if (!existsSync(result.path) || Buffer.compare(Buffer.from(result.bytes),
        readFileSync(result.path)) !== 0) { stale += 1; console.log('seed ' + seed + ': map.bin differs from a new bake'); }
    } else writeFileSync(result.path, result.bytes);
    if (seeds.length === 1) console.log('seed ' + seed + ': ' + result.bytes.length + ' bytes, pictures by level '
      + result.by_level.join(' / ') + ', largest place packed ' + result.largest);
  }
  const secs = (performance.now() - started) / 1000;
  console.log(seeds.length + ' seeds: ' + total + ' bytes (smallest file ' + smallest + ', largest ' + biggest + ', largest place packed '
    + largest + '), ' + secs.toFixed(1) + ' s, ' + (secs / seeds.length).toFixed(1) + ' s a seed, peak '
    + Math.round(process.resourceUsage().maxRSS / 1024) + ' MB' + (check ? ', ' + stale + ' differ' : ''));
  process.exitCode = stale === 0 ? 0 : 1;
}
