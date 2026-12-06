import test from 'node:test';
import assert from 'node:assert/strict';
import { pack_write, pack_size, PACK_WRITE_OK, PACK_WRITE_ERR_ENTRY, PACK_WRITE_ERR_NUMBER, PACK_WRITE_ERR_ROOM } from './pack-write.mjs';
import { PACK_MAGIC, PACK_HEADER, PACK_ENTRY, PACK_KIND_TABLE, PACK_KIND_PICTURE, PACK_HUD, PACK_FAMILIES } from '../data/pack-file.mjs';

const table = (wide, numbers) => ({ kind: PACK_KIND_TABLE, wide, w: 0, h: 0, dx: 0, dy: 0, numbers });
const picture = (wide, w, h, numbers) => ({ kind: PACK_KIND_PICTURE, wide, w, h, dx: -2, dy: 3, numbers });

function written(entries) {
  const out = new Uint8Array(pack_size(entries));
  return { code: pack_write(PACK_HUD, entries, out), out };
}

test('the size is the header, the directory and each entry padded to 4', () => {
  assert.equal(pack_size([]), PACK_HEADER);
  assert.equal(pack_size([table(1, [1, 2, 3]), picture(2, 2, 3, [1, 2, 3, 4, 5, 6])]), PACK_HEADER + 2 * PACK_ENTRY + 4 + 12);
});

test('a pack starts with its letters, and says its length', () => {
  const { code, out } = written([table(1, [7])]);
  assert.equal(code, PACK_WRITE_OK);
  assert.deepEqual([...out.subarray(0, 4)], PACK_MAGIC);
  assert.equal(new DataView(out.buffer).getUint32(12, true), out.length);
});

test('the padding is 0 even where the bytes were not', () => {
  const entries = [table(1, [7])];
  const out = new Uint8Array(pack_size(entries)).fill(255);
  assert.equal(pack_write(PACK_HUD, entries, out), PACK_WRITE_OK);
  assert.deepEqual([...out.subarray(out.length - 4)], [7, 0, 0, 0]);
});

test('a number that is not whole or does not fit its width is refused', () => {
  assert.equal(written([table(1, [256])]).code, PACK_WRITE_ERR_NUMBER);
  assert.equal(written([table(2, [65536])]).code, PACK_WRITE_ERR_NUMBER);
  assert.equal(written([table(4, [4294967296])]).code, PACK_WRITE_ERR_NUMBER);
  assert.equal(written([table(1, [-1])]).code, PACK_WRITE_ERR_NUMBER);
  assert.equal(written([table(1, [1.5])]).code, PACK_WRITE_ERR_NUMBER);
  assert.equal(written([table(4, [4294967295])]).code, PACK_WRITE_OK);
});

test('an entry that is not one of the format\'s is refused', () => {
  assert.equal(written([table(3, [1])]).code, PACK_WRITE_ERR_ENTRY);
  assert.equal(written([picture(1, 2, 2, [1, 2, 3])]).code, PACK_WRITE_ERR_ENTRY);
  assert.equal(written([{ ...table(1, [1]), w: 1 }]).code, PACK_WRITE_ERR_ENTRY);
  assert.equal(written([{ ...picture(1, 1, 1, [1]), dx: 40000 }]).code, PACK_WRITE_ERR_ENTRY);
  assert.equal(written([{ ...table(1, [1]), kind: 2 }]).code, PACK_WRITE_ERR_ENTRY);
});

test('a family outside the packs, or room that is too short, is refused', () => {
  const entries = [table(1, [1])];
  assert.equal(pack_write(0, entries, new Uint8Array(100)), PACK_WRITE_ERR_ROOM);
  assert.equal(pack_write(PACK_FAMILIES + 1, entries, new Uint8Array(100)), PACK_WRITE_ERR_ROOM);
  assert.equal(pack_write(PACK_HUD, entries, new Uint8Array(pack_size(entries) - 1)), PACK_WRITE_ERR_ROOM);
});
