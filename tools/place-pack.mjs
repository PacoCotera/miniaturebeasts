// The bridge from today's JSON place files (docs/place-format.md) to place format 2 (docs/place-format-2.md): each place file is read and
// its records handed to the writer, land/place-pack.mjs, and the bytes are written as <cell>.bin in the folder named by --out. The tool
// lives only while the JSON files do (docs/place-format-2.md, 'The order', step 4). It never writes into baked/land/ by itself.
//   node tools/place-pack.mjs --out <folder> <place.json | folder of place files> ...
// A place file made before the layouts were fitted has no `fits`: the bridge reads it as one fit, the grid's own, with sixteen zeros in
// fit_by, which is how store/level.mjs reads it today (fit 0 in force for every set of shut sides). The writer asks for fits and has no such rule.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { placepack_new, place_pack, PLACE_PACK_OK } from '../src/land/place-pack.mjs';
import { PLACE_BY_N } from '../src/data/place-file.mjs';

// The place file's grid with its fits as the writer needs them.
export function grid_with_fits(grid) {
  if (grid.fits !== undefined && grid.fits !== null) return grid;
  return { ...grid, fits: { by: new Array(PLACE_BY_N).fill(0), list: [] } };
}

// Packs the JSON place `rec` with the record `p` of land/place-pack.mjs. Returns the writer's code; on PLACE_PACK_OK the bytes are p.out[0 .. p.size).
export function place_json_pack(p, rec) {
  return place_pack(p, rec.place, grid_with_fits(rec.grid), rec.cell, rec.seed);
}

// The place files an argument names: the file itself, or the .json files of a folder.
function files_of(arg) {
  if (!statSync(arg).isDirectory()) return [arg];
  return readdirSync(arg).filter((name) => name.endsWith('.json')).sort().map((name) => join(arg, name));
}

function main(args) {
  const at = args.indexOf('--out');
  if (at < 0 || at + 1 >= args.length) { console.error('usage: node tools/place-pack.mjs --out <folder> <place.json | folder> ...'); return 2; }
  const out = args[at + 1];
  const inputs = args.filter((_, i) => i !== at && i !== at + 1);
  if (inputs.length === 0) { console.error('no place file or folder given'); return 2; }
  mkdirSync(out, { recursive: true });
  const p = placepack_new();
  let written = 0;
  let refused = 0;
  for (const input of inputs) {
    for (const file of files_of(input)) {
      const rec = JSON.parse(readFileSync(file, 'utf8'));
      const code = place_json_pack(p, rec);
      if (code !== PLACE_PACK_OK) { console.error(file + ': refused, code ' + code + ', field ' + p.field); refused += 1; continue; }
      writeFileSync(join(out, rec.cell + '.bin'), p.out.subarray(0, p.size));
      written += 1;
    }
  }
  console.log('place-pack: ' + written + ' places written to ' + out + ', ' + refused + ' refused');
  return refused === 0 ? 0 : 1;
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exitCode = main(process.argv.slice(2));
