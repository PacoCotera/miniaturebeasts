// Bakes what the map needs of a seed's realm, by the land maker's port (src/land/): the size, each cell's land, whether it can be stood
//   on, the picture of the land as 4 x 4 blocks of palette
// numbers a cell (the sector's blocks through the page's colour tables), the faded table, the places a first start offers and the cells
//   each of them reaches.
// Where each key of realm.json comes from (rewrite-land-page-1-3):
//   mw, mh, cell_px, seed, format, reference, about      the realm's size (src/land/realm-k.mjs) and constants (src/land/sector-
//   colour-k.mjs REALM_CELL_PX)
//   land, island                                          the home region's record (land_region: G.land, G.island)
//   pass                                                  passable_in(G, cell, false), the rule the rewrite's maker has (src/land/edge.mjs)
//   water                                                 the home region's land code is water (src/land/realm-level-k.mjs L_WATER)
//   blocks                                                land_sector_region's blocks (class and level bit) through SEC_COLOUR, SEC_SEA
//   and SEC_TINT (src/land/sector-colour-k.mjs)
//   fade, colours                                         constants of the page's palette (src/land/sector-colour-k.mjs REALM_FADE,
//   REALM_COLOURS)
//   start_places                                          the home region's spawns in the region's own order (G.spawns: the page's
//   startPlaces() only reorders and filters them once every
//                                                         place is aboard, which the page's on-demand land never reaches; a probe of
//   the 48 seeds found its first offered start G.spawns[0])
//   reach, named, range                                   still the page's (tools/bake-page-ref.mjs: setOutReach, reachWaterIn,
//   tierOf), read behind --ref
//   sec_ok                                                true: the sector of the realm exists (the port makes it)
// usage: node parity/bake-realm.mjs --ref <reference tree> [--out <folder>] [seed ...]    writes <folder>/<seed>/realm.json; no seeds:
//   the set's seeds; no --out: the land folder of the set
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { MW, MH } from '../src/land/realm-k.mjs';
import { NC } from '../src/land/region-k.mjs';
import { L_WATER } from '../src/land/realm-level-k.mjs';
import { passable_in } from '../src/land/edge.mjs';
import { land_sector_region_new, land_sector_region } from '../src/land/sector.mjs';
import { SEC_NB, SEC_DEEP, SEC_CLASS_MASK } from '../src/land/sector-k.mjs';
import { SEC_COLOUR, SEC_SEA, SEC_TINT, REALM_FADE, REALM_COLOUR_WORDS, REALM_COLOURS, REALM_CELL_PX } from '../src/land/sector-colour-k.mjs';
import { portOpen } from '../tools/bake-place.mjs';
import { land_ctx } from '../src/land/ctx.mjs';
import { open_page, page_answers } from '../tools/bake-page-ref.mjs';
import { HOME_SLOT, region_index } from '../tools/land-slot.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
export const REALM_FORMAT = 1;
export const REALM_ABOUT = 'the realm of one seed: land per cell (the reference L codes), pass (1 where a place can be stood in), blocks (4 x 4 palette numbers a cell, row by row, cell by cell), fade (the faded table of the 48 core colours), start_places and the cells each start reaches';

// The record of the page's own files: the sector record of the home region, made once a process.
export function realm_new() {
  return { sector: land_sector_region_new() };
}

// The colour of a block: its class's colour (the deep sea's when the class has the deep bit), one step tinted when the block is raised.
function block_colour(cls, raised) {
  const colour = cls & SEC_DEEP ? SEC_SEA : SEC_COLOUR[cls & SEC_CLASS_MASK];
  return raised ? SEC_TINT[colour] : colour;
}

// The record of the region at `slot` (the home region's when none is given) of the seed in the context (land_ctx has been called for it).
export function home_region(ctx, slot = HOME_SLOT) {
  return ctx.W.regions[region_index(slot)];
}

// The cell's key lists: the reach and the named cells by start cell, as the objects realm.json holds (a whole-number key lists in
//   ascending order, as the page's own object did).
function by_start(starts, lists) {
  const out = {};
  for (let at = 0; at < starts.length; at++) out[starts[at]] = lists[at];
  return out;
}

// The keys of realm.json in the order the page's file listed them, as a record.
export function realm_record(ctx, seed, rec, answers, slot = HOME_SLOT) {
  const region = home_region(ctx, slot);
  land_sector_region(ctx, slot[0], slot[1], rec.sector);
  const sector = rec.sector;
  const blocks = [];
  for (let at = 0; at < NC * SEC_NB; at++) blocks.push(block_colour(sector.cls[at], sector.lv[at]));
  const land = Array.from(region.land.subarray(0, NC));
  const pass = [];
  for (let cell = 0; cell < NC; cell++) pass.push(passable_in(region, cell, false) ? 1 : 0);
  const starts = Array.from(region.spawns.subarray(0, region.nsp));
  const colours = {};
  REALM_COLOUR_WORDS.forEach((word, at) => { colours[word] = REALM_COLOURS[at]; });
  return {
    format: REALM_FORMAT, reference: 'f901589', about: REALM_ABOUT, seed, mw: MW, mh: MH, cell_px: REALM_CELL_PX, land, pass, island: Array.from(region.island.subarray(0, NC)),
    water: land.map((code) => (code === L_WATER ? 1 : 0)), blocks, fade: Array.from(REALM_FADE), start_places: starts, reach: by_start(answers.starts, answers.reach),
    named: by_start(answers.starts, answers.named), range: answers.range, sec_ok: true, colours,
  };
}

// The file's text: one key a line, the values in one line each.
export function realm_text(ctx, seed, rec, answers, slot = HOME_SLOT) {
  const record = realm_record(ctx, seed, rec, answers, slot);
  if (JSON.stringify(record.start_places) !== JSON.stringify(answers.starts)) throw new Error(`seed ${seed}: the page's start places are not the region's spawns`);
  return '{\n' + Object.keys(record).map((key) => JSON.stringify(key) + ':' + JSON.stringify(record[key])).join(',\n') + '\n}\n';
}

async function main(argv) {
  const seeds = [];
  let tree = '';
  let out = join(ROOT, 'baked', 'land', SET_LAND_VERSION, 'seeds');
  for (let at = 0; at < argv.length; at++) {
    if (argv[at] === '--ref') tree = argv[++at];
    else if (argv[at] === '--out') out = argv[++at];
    else seeds.push(Number(argv[at]));
  }
  if (!tree) throw new Error('--ref <reference tree> is needed: reach, named and range are the page\'s still');
  const W = await portOpen();
  const make_page = await open_page(tree);
  const rec = realm_new();
  for (const seed of seeds.length > 0 ? seeds : SET_SEEDS) {
    if (W.E.C.seed !== seed) land_ctx(seed, W.E.C);
    mkdirSync(join(out, String(seed)), { recursive: true });
    writeFileSync(join(out, String(seed), 'realm.json'), realm_text(W.E.C, seed, rec, page_answers(make_page, seed)));
    console.log(JSON.stringify({ seed, file: join(out, String(seed), 'realm.json') }));
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) await main(process.argv.slice(2));
