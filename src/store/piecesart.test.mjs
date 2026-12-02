// The stone family's baked pictures: node --test src/store/piecesart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { piecesart_load, PIECESART_OK, PIECESART_ERR_FORMAT, PIECESART_ERR_SIZE } from './piecesart.mjs';

const FILE = new URL('../../baked/pieces-art.json', import.meta.url);
const rec = () => JSON.parse(readFileSync(FILE, 'utf8'));

test('the file is the one the baker wrote, and lists the hash of every source picture', () => {
  const r = rec();
  assert.equal(Object.keys(r.sources).length, 27);
  assert.ok(Object.values(r.sources).every((h) => /^[0-9a-f]{64}$/.test(h)));
  const sha = createHash('sha256').update(readFileSync(FILE)).digest('hex');
  assert.equal(sha, '1e06abd751ad52ca9fb243e61c69168cd8a991ff0e56653acc4144452aa5b066');
});

test('the pictures load with the sizes and foot offsets the page keeps them at', () => {
  const a = piecesart_load(rec());
  assert.equal(a.err, PIECESART_OK);
  const s = a.art.small;
  assert.deepEqual([s.plain.w, s.plain.h, s.plain.dx, s.plain.dy], [48, 48, -8, -16]);
  assert.equal(s.charged.length, 2);
  assert.equal(s.warm.length, 2);
  assert.deepEqual([a.art.shadow.w, a.art.shadow.h, a.art.shadow.dx, a.art.shadow.dy], [42, 8, -5, 24]);
  assert.deepEqual([a.art.cup_full.w, a.art.cup_full.h], [32, 32]);
  assert.deepEqual([a.art.mark_read.w, a.art.mark_read.h], [16, 16]);
  assert.deepEqual([a.art.shard.w, a.art.shard.h], [16, 12]);
  assert.deepEqual([a.art.tuft.w, a.art.tuft.h], [14, 10]);
  assert.equal(a.art.shadow.blend.length, 4);
  assert.ok(a.art.shadow.pixels.every((v) => v <= 2) && a.art.shadow.pixels.some((v) => v === 1) && a.art.shadow.pixels.some((v) => v === 2));
});

test('the two bodies and the charged and warm frames differ, and every picture has pixels', () => {
  const a = piecesart_load(rec()).art;
  const sum = (p) => p.pixels.reduce((n, v) => n + (v ? 1 : 0), 0);
  assert.ok(sum(a.small.plain) > 100 && sum(a.small_b.plain) > 100 && sum(a.tall.plain) > 100);
  assert.notDeepEqual(Array.from(a.small.plain.pixels), Array.from(a.small_b.plain.pixels));
  assert.notDeepEqual(Array.from(a.small.charged[0].pixels), Array.from(a.small.charged[1].pixels));
  assert.notDeepEqual(Array.from(a.small.warm[0].pixels), Array.from(a.small.warm[1].pixels));
  assert.equal(a.small_b.charged, null);
  assert.ok(sum(a.tuft) > 20 && sum(a.shard) > 10 && sum(a.cup_full) > 100);
});

test('a file of another format or with a picture the wrong size is refused with a code', () => {
  assert.equal(piecesart_load(null).err, PIECESART_ERR_FORMAT);
  assert.equal(piecesart_load({ format: 2 }).err, PIECESART_ERR_FORMAT);
  const bad = rec();
  bad.tuft.pixels.pop();
  assert.equal(piecesart_load(bad).err, PIECESART_ERR_SIZE);
  const none = rec();
  delete none.cups;
  assert.equal(piecesart_load(none).err, PIECESART_ERR_SIZE);
});
