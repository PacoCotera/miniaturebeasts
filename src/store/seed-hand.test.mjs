// Packs for the tests of the seed's four files: a record written in the test, in the shape the bakers make, through the writer
// (land/seed-pack.mjs) into the bytes the loaders read, as store/mapfile.test.mjs does with land/map-pack.mjs. A record the writer refuses
// stops the test with the code and the field.
// Run: node --test src/store/seed-hand.test.mjs     (it holds no test of its own; the tests that need a pack import it)
import { seedpack_new, realm_pack, manifest_pack, roam_pack, stones_pack, SEED_PACK_OK } from '../land/seed-pack.mjs';
import { manifest_load, CREATURES_OK } from './creatures.mjs';

const packer = seedpack_new();

// The packed bytes as their own array, which starts on a multiple of 4 in its buffer as pack_open needs.
function bytes_of(writer, rec) {
  const code = writer(packer, rec);
  if (code !== SEED_PACK_OK) throw new Error('the writer refused the record: code ' + code + ', field ' + packer.field);
  return Uint8Array.from(packer.out.subarray(0, packer.size));
}

export function realm_bytes(rec) {
  return bytes_of(realm_pack, rec);
}

// A manifest made before the sides were baked (the tracked baked/creatures.json) has none: every place of it is all open.
export function manifest_bytes(rec) {
  const places = {};
  for (const id of Object.keys(rec.places)) places[id] = { sides: [0, 0, 0, 0], ...rec.places[id] };
  return bytes_of(manifest_pack, { ...rec, places });
}

// The manifest record (store/creatures.mjs manifest_load) of a manifest as the baker made it.
export function manifest_record(rec) {
  const made = manifest_load(manifest_bytes(rec));
  if (made.err !== CREATURES_OK) throw new Error('the manifest did not load: code ' + made.err);
  return made.manifest;
}

export function roam_bytes(rec) {
  return bytes_of(roam_pack, rec);
}

export function stones_bytes(rec) {
  return bytes_of(stones_pack, rec);
}
