// The bridge from the seed's four JSON files (realm.json, creatures.json, roam.json, stones.json) to their packs (docs/place-format-2.md,
// 'The seed's other files'): each file is read and its record handed to the writer, land/seed-pack.mjs, which makes realm.bin,
// manifest.bin, roam.bin and stones.bin beside it. The tool lives only while the JSON does: the job which makes the bakers hand their
// records to land/seed-pack.mjs (docs/place-format-2.md, 'The order') deletes it with the four JSON files. Two ways to run it:
//   node tools/seed-pack.mjs --land [seed[:across,down] ...] [--slot across,down] [--ring1 <biome>]   every seed of the land in force
//   (or the lands named: tools/land-slot.mjs): the four packs beside the JSON of each
//   node tools/seed-pack.mjs --land --check          packs again and compares with the .bin there, byte for byte; exit 1 on a difference
// Only --land writes into baked/land/. A manifest made before the sides were baked (the tracked baked/creatures.json, land f901589-1's) has
// no `sides`: the bridge reads it as all open, four zeros a place. The writer asks for them and has no such rule.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  seedpack_new, realm_pack, manifest_pack, roam_pack, stones_pack, SEED_PACK_OK,
} from '../src/land/seed-pack.mjs';
import { is_home, land_dir, land_targets } from './land-slot.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');
const shared = seedpack_new();

// The manifest as the writer asks for it: a place with no `sides` gets four open ones.
function manifest_with_sides(rec) {
  const places = {};
  for (const id of Object.keys(rec.places)) places[id] = { ...rec.places[id], sides: rec.places[id].sides || [0, 0, 0, 0] };
  return { ...rec, places };
}

// The pack of a JSON record as its own fresh Uint8Array (it starts on a multiple of 4 in its buffer, as pack_open needs). A tool may
// throw: an Error names the file and the writer's field when the writer refuses.
function bytes_of(name, writer, rec) {
  const code = writer(shared, rec);
  if (code !== SEED_PACK_OK) throw new Error(name + ': the writer refused it, code ' + code + ', field ' + shared.field);
  return Uint8Array.from(shared.out.subarray(0, shared.size));
}

export function realm_json_bytes(rec) {
  return bytes_of('realm', realm_pack, rec);
}

export function manifest_json_bytes(rec) {
  return bytes_of('manifest', manifest_pack, manifest_with_sides(rec));
}

export function roam_json_bytes(rec) {
  return bytes_of('roam', roam_pack, rec);
}

export function stones_json_bytes(rec) {
  return bytes_of('stones', stones_pack, rec);
}

// The four files: the JSON's name, the pack's name, the maker of the pack's bytes.
const FILES = [
  ['realm.json', 'realm.bin', realm_json_bytes], ['creatures.json', 'manifest.bin', manifest_json_bytes],
  ['roam.json', 'roam.bin', roam_json_bytes], ['stones.json', 'stones.bin', stones_json_bytes],
];

// One seed folder: writes the four packs beside the JSON, or with `check` compares with the file there. Returns the counts of the
// files done, refused, differing and missing.
function seed_run(dir, check) {
  const count = { done: 0, refused: 0, differ: 0, missing: 0 };
  for (const [json, pack, maker] of FILES) {
    let bytes = null;
    try { bytes = maker(JSON.parse(readFileSync(join(dir, json), 'utf8'))); } catch (error) {
      console.error(dir + ': ' + error.message);
      count.refused += 1;
      continue;
    }
    const file = join(dir, pack);
    if (!check) writeFileSync(file, bytes);
    else if (!existsSync(file)) count.missing += 1;
    else if (Buffer.compare(readFileSync(file), bytes) !== 0) count.differ += 1;
    count.done += 1;
  }
  return count;
}

// Each seed of the land in force (or the targets the arguments name: tools/land-slot.mjs).
function land_run(check, targets) {
  const total = { done: 0, refused: 0, differ: 0, missing: 0 };
  for (const { seed, slot } of targets) {
    const count = seed_run(land_dir(BAKED, seed, slot), check);
    for (const key of Object.keys(total)) total[key] += count[key];
    console.log('seed ' + seed + (is_home(slot) ? '' : ' land ' + slot.join('-')) + ': ' + count.done + ' files');
  }
  const head = check ? 'seed-pack --land --check: ' + total.done + ' packed, ' : 'seed-pack --land: ' + total.done + ' written, ';
  console.log(head + total.refused + ' refused' + (check ? ', ' + total.differ + ' differ, ' + total.missing + ' missing' : ''));
  return total.refused + total.differ + total.missing === 0 ? 0 : 1;
}

function main(args) {
  if (!args.includes('--land')) { console.error('usage: node tools/seed-pack.mjs --land [--check]'); return 2; }
  return land_run(args.includes('--check'), land_targets(args.filter((arg) => arg !== '--land' && arg !== '--check')).targets);
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exitCode = main(process.argv.slice(2));
