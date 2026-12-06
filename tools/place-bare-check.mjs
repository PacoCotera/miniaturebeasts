// The bare tiles of place format 4 (docs/place-format-3.md, 'Format 4'), checked against the page's own terrain, for every place of the
// land in force:
//   node tools/place-bare-check.mjs [--seeds 1,2,3] [--old <the land folder before>]
// A tile's bit must equal "the terrain there is 3, 5 or 7" (sand, path, earth: the reference's `bare` set in freshStrike, index.html
// f901589 :1381), read straight from the place file's own terrain by the page's index, ((y + 1) * place.w + x + 1), not from the writer.
// With --old it also proves that nothing else of the record moved: the old record, with the 84 bytes of the new one's bare section put
// in at the fits, the format 4 in its header and every offset after the insert moved by 84, is the new record byte for byte.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';
import {
  PLACE_BARE_BYTES, PLACE_START_FIT, PLACE_AT_BYTES, PLACE_AT_FORMAT, PLACE_FIT_ENTRY, PLACE_AT_FIT_N,
} from '../src/data/place-file.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const BARE_TERRAIN = [3, 5, 7];

function u32(bytes, at) {
  return bytes[at] + bytes[at + 1] * 256 + bytes[at + 2] * 65536 + bytes[at + 3] * 16777216;
}
function put32(bytes, at, value) {
  for (let byte = 0; byte < 4; byte++) bytes[at + byte] = (value >>> (8 * byte)) & 0xff;
}

// The old record made into what format 4 should be, from the new record's own bare bytes.
function old_as_new(old, bare) {
  const at_fit = u32(old, PLACE_START_FIT);
  const out = new Uint8Array(old.length + PLACE_BARE_BYTES);
  out.set(old.subarray(0, at_fit), 0);
  out.set(bare, at_fit);
  out.set(old.subarray(at_fit), at_fit + PLACE_BARE_BYTES);
  out[PLACE_AT_FORMAT] = 4;
  put32(out, PLACE_AT_BYTES, out.length);
  put32(out, PLACE_START_FIT, at_fit + PLACE_BARE_BYTES);
  const table = at_fit + PLACE_BARE_BYTES;
  for (let fit = 0; fit < out[PLACE_AT_FIT_N]; fit++) {
    const entry = table + fit * PLACE_FIT_ENTRY;
    put32(out, entry, u32(out, entry) + PLACE_BARE_BYTES);
  }
  return out;
}

// How many tiles of the place file `rec` and its bytes `bin` have a bit that is not the terrain's, and how many are bare.
function tiles_check(rec, bin) {
  const at = u32(bin, PLACE_START_FIT) - PLACE_BARE_BYTES;
  const across = rec.place.w;
  const out = { wrong: 0, bare: 0, tiles: rec.grid.w * rec.grid.h };
  for (let tile = 0; tile < out.tiles; tile++) {
    const col = tile % rec.grid.w;
    const row = (tile - col) / rec.grid.w;
    const want = BARE_TERRAIN.includes(rec.place.terrain[(row + 1) * across + col + 1]) ? 1 : 0;
    if (((bin[at + (tile >> 3)] >> (tile & 7)) & 1) !== want) out.wrong += 1;
    out.bare += want;
  }
  return out;
}

// Is the new record `bin` the old file's record with the bare section put in?
function only_bare_added(old_file, bin) {
  const at = u32(bin, PLACE_START_FIT) - PLACE_BARE_BYTES;
  const old = new Uint8Array(readFileSync(old_file));
  return Buffer.compare(Buffer.from(old_as_new(old, bin.subarray(at, at + PLACE_BARE_BYTES))), Buffer.from(bin)) === 0;
}

function arg_of(argv, name) {
  const at = argv.indexOf(name);
  return at < 0 ? '' : argv[at + 1];
}

function main(argv) {
  const seeds = arg_of(argv, '--seeds') === '' ? SET_SEEDS : arg_of(argv, '--seeds').split(',').map(Number);
  const old_dir = arg_of(argv, '--old');
  const sum = { places: 0, tiles: 0, bare: 0, wrong: 0, moved: 0 };
  for (const seed of seeds) {
    const dir = join(ROOT, 'baked', 'land', SET_LAND_VERSION, 'seeds', String(seed), 'places');
    for (const name of readdirSync(dir).filter((file) => file.endsWith('.json'))) {
      const rec = JSON.parse(readFileSync(join(dir, name), 'utf8'));
      const bin = new Uint8Array(readFileSync(join(dir, rec.cell + '.bin')));
      const one = tiles_check(rec, bin);
      sum.tiles += one.tiles;
      sum.bare += one.bare;
      sum.wrong += one.wrong;
      if (old_dir !== '' && !only_bare_added(join(old_dir, 'seeds', String(seed), 'places', rec.cell + '.bin'), bin)) sum.moved += 1;
      sum.places += 1;
    }
  }
  const moved_said = old_dir === '' ? '' : ', ' + sum.moved + ' records changed anywhere but the bare section';
  console.log('place-bare-check: ' + sum.places + ' places, ' + sum.tiles + ' tiles, ' + sum.bare + ' bare, ' + sum.wrong
    + ' bits differ from the page\'s terrain' + moved_said);
  return sum.wrong + sum.moved === 0 ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
