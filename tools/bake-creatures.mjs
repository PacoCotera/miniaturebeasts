// Bakes who lives in each baked place (docs/place-format.md, step 5), by the land maker's port: the ids of the cell's wild Loikas in the
// realm's order, which of the place's openings are ways in
// (the reference's openingKind is not 'closed' on a fresh game), and the code of each side (N, S, W, E). The land itself is the place
// file's; this is what a realm holds on top of it.
// Where each key of a place's row comes from (rewrite-land-page-1-3):
//   cell    the place's cell
//   loika   the ids of the realm's creatures of kind 0 (the Loika) in the cell, in the list's order: the creature list of
//   tools/bake-roam.mjs (roam_rows, from land_life), the realm's order
//   ways    one for each opening of the place file (its `grid.openings`, in the file's order): 1 unless the side the
//   opening is on is closed (a code of CLOSED_CODES)
//   sides   still the page's crossReason (tools/bake-page-ref.mjs page_answers): the rewrite has no rule for why a
//   side is shut, so the codes are read behind --ref
// The file: baked/land/<version>/seeds/<seed>/creatures.json, the places by their id in the order of their cells.
//   node tools/bake-creatures.mjs --ref <reference tree> [--out <folder>] [seed ...]   makes the files from the place files already baked
//   in <folder>/<seed>/places (default: the land folder of the set)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import { land_ctx } from '../src/land/ctx.mjs';
import { roam_new, roam_rows } from './bake-roam.mjs';
import { open_page, page_answers, CLOSED_CODES } from './bake-page-ref.mjs';
import { portOpen } from './bake-place.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
export const CREATURES_FORMAT = 1;
const REF_COMMIT = 'f901589';
const LOIKA = 0;   // the creature kind of a Loika
const SIDE_LETTERS = ['N', 'S', 'W', 'E'];

// The ids of the realm's Loikas in each cell, by cell, from the creature list's rows [id, kind, cell, ...].
export function loika_by_cell(rows) {
  const by_cell = [];
  for (const row of rows) {
    if (row[1] !== LOIKA) continue;
    if (!by_cell[row[2]]) by_cell[row[2]] = [];
    by_cell[row[2]].push(row[0]);
  }
  return by_cell;
}

// One place's row: the ids of its Loikas, which openings are ways in, its sides. `openings` is the place file's
// grid.openings, `sides` the four codes N, S, W, E.
export function creature_row(cell, loika, openings, sides) {
  const ways = openings.map((opening) => (CLOSED_CODES.includes(sides[SIDE_LETTERS.indexOf(opening.side)]) ? 0 : 1));
  return { cell, loika: loika || [], ways, sides: Array.from(sides) };
}

// The file's text: the rows by place id, in the order of their cells.
export function creatures_text(seed, rows_by_id) {
  const places = {};
  for (const id of Object.keys(rows_by_id).sort((first, second) => rows_by_id[first].cell - rows_by_id[second].cell))
    places[id] = rows_by_id[id];
  return JSON.stringify({ format: CREATURES_FORMAT, reference: REF_COMMIT, seed, places }, null, 1) + '\n';
}

// The rows of the places { id, cell, openings } of a seed: the creature list's Loikas of the cell, the page's sides, by place id.
export function rows_of_places(places, roam, answers) {
  const loika = loika_by_cell(roam);
  const rows = {};
  for (const place of places) {
    rows[place.id] = creature_row(place.cell, loika[place.cell], place.openings,
      answers.sides.subarray(place.cell * 4, place.cell * 4 + 4));
  }
  return rows;
}

// The same for the place files baked in a seed's folder (dir/places).
export function rows_of_folder(dir, roam, answers) {
  const places = [];
  for (const name of readdirSync(join(dir, 'places')).filter((file) => file.endsWith('.json'))) {
    const place = JSON.parse(readFileSync(join(dir, 'places', name), 'utf8'));
    places.push({ id: place.id, cell: place.cell, openings: place.grid.openings });
  }
  return rows_of_places(places, roam, answers);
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
  if (!tree) throw new Error('--ref <reference tree> is needed: the sides of a place are the page\'s still');
  const env = await portOpen();
  const make_page = await open_page(tree);
  const rec = roam_new();
  for (const seed of seeds.length > 0 ? seeds : SET_SEEDS) {
    if (env.E.C.seed !== seed) land_ctx(seed, env.E.C);
    const dir = join(out, String(seed));
    writeFileSync(join(dir, 'creatures.json'),
      creatures_text(seed, rows_of_folder(dir, roam_rows(env.E.C, seed, rec), page_answers(make_page, seed))));
    console.log('wrote ' + join(dir, 'creatures.json'));
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main(process.argv.slice(2));
