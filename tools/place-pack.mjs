// The bridge from today's JSON place files (docs/place-format.md) to place format 2 (docs/place-format-3.md): each place file is read and
// its records handed to the writer, land/place-pack.mjs. The tool lives only while the JSON files do (docs/place-format-3.md, 'The order').
// Three ways to run it:
//   node tools/place-pack.mjs --out <folder> <place.json | folder of place files> ...    each place to <folder>/<cell>.bin
//   node tools/place-pack.mjs --land [seed[:across,down] ...] [--slot across,down] [--ring1 <biome>]   every seed of the land in force
//   (or the lands named: tools/land-slot.mjs): places/<id>.json to places/<cell>.bin beside it
//   node tools/place-pack.mjs --land --check          packs again and compares with the .bin there, byte for byte; exit 1 on a difference
// Only --land writes into baked/land/. A place file made before the layouts were fitted has no `fits`: the bridge reads it as one fit, the
// grid's own, with sixteen zeros in fit_by (fit 0 in force for every set of shut sides). A place file made before raised land has no
// `raised`: the bridge gives it a layer of zeros. The writer asks for both and has no such rules.
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { placepack_new, place_pack, PLACE_PACK_OK } from '../src/land/place-pack.mjs';
import { PLACE_BY_N, PLACE_W, PLACE_H } from '../src/data/place-file.mjs';
import { is_home, land_dir, land_targets } from './land-slot.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');

// The place file's grid with its fits and its raised land as the writer needs them.
export function grid_for_pack(grid) {
  const out = { ...grid };
  if (out.fits === undefined || out.fits === null) out.fits = { by: new Array(PLACE_BY_N).fill(0), list: [] };
  if (out.raised === undefined) out.raised = new Array(PLACE_W * PLACE_H).fill(0);
  return out;
}

// Packs the JSON place `rec` with the record `p` of land/place-pack.mjs. Returns the writer's code; on
// PLACE_PACK_OK the bytes are p.out[0 .. p.size).
export function place_json_pack(place, rec) {
  return place_pack(place, rec.place, grid_for_pack(rec.grid), rec.cell, rec.seed);
}

const shared = placepack_new();

// The JSON place's record as its own fresh Uint8Array (it starts on a multiple of 4 in its buffer, as place_view needs). A tool may throw:
// an Error names the place and the writer's field when the writer refuses.
export function place_json_bytes(rec) {
  const code = place_json_pack(shared, rec);
  if (code !== PLACE_PACK_OK) throw new Error('place ' + rec.id + ': the writer refused it, code ' + code + ', field ' + shared.field);
  return Uint8Array.from(shared.out.subarray(0, shared.size));
}

// The place files an argument names: the file itself, or the .json files of a folder.
function files_of(arg) {
  if (!statSync(arg).isDirectory()) return [arg];
  return readdirSync(arg).filter((name) => name.endsWith('.json')).sort().map((name) => join(arg, name));
}

function out_run(out, inputs) {
  mkdirSync(out, { recursive: true });
  let written = 0;
  let refused = 0;
  for (const input of inputs) {
    for (const file of files_of(input)) {
      const rec = JSON.parse(readFileSync(file, 'utf8'));
      try { writeFileSync(join(out, rec.cell + '.bin'), place_json_bytes(rec)); written += 1; } catch (error) { console.error(file + ': '
        + error.message); refused += 1; }
    }
  }
  console.log('place-pack: ' + written + ' places written to ' + out + ', ' + refused + ' refused');
  return refused === 0 ? 0 : 1;
}

// Each seed of the land in force (or the targets the arguments name: tools/land-slot.mjs): writes places/<cell>.bin beside the JSON, or
//   with `check` compares with the file there.
function land_run(check, targets) {
  let done = 0;
  let refused = 0;
  let differ = 0;
  let missing = 0;
  for (const { seed, slot } of targets) {
    const dir = join(land_dir(BAKED, seed, slot), 'places');
    let count = 0;
    for (const name of readdirSync(dir).filter((name) => name.endsWith('.json')).sort()) {
      const rec = JSON.parse(readFileSync(join(dir, name), 'utf8'));
      let bytes = null;
      try { bytes = place_json_bytes(rec); } catch (error) { console.error(error.message); refused += 1; continue; }
      const file = join(dir, rec.cell + '.bin');
      if (!check) writeFileSync(file, bytes);
      else if (!existsSync(file)) missing += 1;
      else if (Buffer.compare(readFileSync(file), bytes) !== 0) differ += 1;
      count += 1;
    }
    done += count;
    console.log('seed ' + seed + (is_home(slot) ? '' : ' land ' + slot.join('-')) + ': ' + count + ' places');
  }
  if (check) console.log('place-pack --land --check: ' + done + ' packed, ' + refused + ' refused, ' + differ + ' differ, ' + missing
    + ' missing');
  else console.log('place-pack --land: ' + done + ' written, ' + refused + ' refused');
  return refused + differ + missing === 0 ? 0 : 1;
}

function main(args) {
  if (args.includes('--land')) {
    const { targets } = land_targets(args.filter((arg) => arg !== '--land' && arg !== '--check'));
    return land_run(args.includes('--check'), targets);
  }
  const at = args.indexOf('--out');
  if (at < 0 || at + 1 >= args.length) {
    console.error('usage: node tools/place-pack.mjs --out <folder> <place.json | folder> ... | --land [--check]');
    return 2;
  }
  const inputs = args.filter((_, i) => i !== at && i !== at + 1);
  if (inputs.length === 0) { console.error('no place file or folder given'); return 2; }
  return out_run(args[at + 1], inputs);
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exitCode = main(process.argv.slice(2));
