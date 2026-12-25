// The stone family's baked pictures: node --test src/store/piecesart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { piecesart_load } from './piecesart.mjs';
import { PACK_OK } from './pack.mjs';

const art = () => piecesart_load(Uint8Array.from(readFileSync(new URL('../../baked/pack/pieces.pack', import.meta.url))));

test('the pictures load with the sizes and foot offsets the page keeps them at', () => {
  const a = art();
  assert.equal(a.err, PACK_OK);
  const s = a.art.small;
  assert.deepEqual([s.plain.width, s.plain.height, s.plain.dx, s.plain.dy], [48, 48, -8, -16]);
  assert.equal(s.charged.length, 2);
  assert.equal(s.warm.length, 2);
  assert.deepEqual([a.art.shadow.width, a.art.shadow.height, a.art.shadow.dx, a.art.shadow.dy], [42, 8, -5, 24]);
  assert.deepEqual([a.art.shadow_b.width, a.art.shadow_b.height, a.art.shadow_b.dx, a.art.shadow_b.dy], [48, 10, -8, 22]);
  assert.deepEqual([a.art.cup_full.width, a.art.cup_full.height], [32, 32]);
  assert.deepEqual([a.art.mark_read.width, a.art.mark_read.height], [16, 16]);
  assert.deepEqual([a.art.shard.width, a.art.shard.height], [16, 12]);
  assert.deepEqual([a.art.tuft.width, a.art.tuft.height], [14, 10]);
  assert.deepEqual(a.art.paws.map((pic) => [pic.width, pic.height]), [[16, 15], [16, 15], [16, 15]]);
  assert.equal(a.art.shadow.blend.length, 4);
  assert.ok(a.art.shadow.pixels.every((v) => v <= 2) && a.art.shadow.pixels.some((v) => v === 1) && a.art.shadow.pixels.some((v) => v === 2));
});

test('the two bodies and the charged and warm frames differ, and every picture has pixels', () => {
  const a = art().art;
  const sum = (p) => p.pixels.reduce((n, v) => n + (v ? 1 : 0), 0);
  assert.ok(sum(a.small.plain) > 100 && sum(a.small_b.plain) > 100 && sum(a.tall.plain) > 100);
  assert.notDeepEqual(Array.from(a.small.plain.pixels), Array.from(a.small_b.plain.pixels));
  assert.notDeepEqual(Array.from(a.small.charged[0].pixels), Array.from(a.small.charged[1].pixels));
  assert.notDeepEqual(Array.from(a.small.warm[0].pixels), Array.from(a.small.warm[1].pixels));
  assert.notDeepEqual(Array.from(a.small_b.charged[0].pixels), Array.from(a.small_b.charged[1].pixels));
  assert.notDeepEqual(Array.from(a.small_b.charged[0].pixels), Array.from(a.small.charged[0].pixels));
  assert.equal(a.tall.still, a.tall.plain);
  assert.ok(sum(a.tuft) > 20 && sum(a.shard) > 10 && sum(a.cup_full) > 100);
});
