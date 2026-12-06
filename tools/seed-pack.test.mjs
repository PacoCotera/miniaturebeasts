import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { manifest_json_bytes, roam_json_bytes } from './seed-pack.mjs';
import { pack_new, pack_open, pack_table, PACK_OK } from '../src/store/pack.mjs';
import { PACK_MANIFEST } from '../src/data/pack-file.mjs';
import { MANIFEST_T_HAS, MANIFEST_T_SIDES } from '../src/data/seed-file.mjs';

// The manifest kept in git (baked/creatures.json) is older than the sides: its places have none.
const OLD_MANIFEST = JSON.parse(readFileSync(new URL('../baked/creatures.json', import.meta.url), 'utf8'));

test('a manifest with no sides is all open, and the bytes start on a multiple of 4', () => {
  const some = Object.values(OLD_MANIFEST.places)[0];
  assert.equal(some.sides, undefined);
  const bytes = manifest_json_bytes(OLD_MANIFEST);
  assert.equal(bytes.byteOffset % 4, 0);
  const pack = pack_new();
  assert.equal(pack_open(bytes, PACK_MANIFEST, pack), PACK_OK);
  assert.ok(pack_table(pack, MANIFEST_T_HAS)[some.cell] === 1);
  assert.ok(pack_table(pack, MANIFEST_T_SIDES).every((side) => side === 0));
});

test('a refusal throws in a tool, naming the file and the writer\'s field', () => {
  assert.throws(() => roam_json_bytes({ seed: 1, gate: 2, edge: [], cr: [] }), /roam: the writer refused it, code 1, field edge/);
});
