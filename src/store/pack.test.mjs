import test from 'node:test';
import assert from 'node:assert/strict';
import { pack_write, pack_size, PACK_WRITE_OK } from '../land/pack-write.mjs';
import { pack_new, pack_open, pack_table, pack_pic, PACK_OK, PACK_ERR_FORMAT, PACK_ERR_FAMILY, PACK_ERR_SIZE, PACK_ERR_ALIGN, PACK_ERR_ENTRY } from './pack.mjs';
import { PACK_KIND_TABLE, PACK_KIND_PICTURE, PACK_HUD, PACK_LOOK, PACK_HEADER, PACK_ENTRY } from '../data/pack-file.mjs';

const ENTRIES = [
  { kind: PACK_KIND_TABLE, wide: 1, w: 0, h: 0, dx: 0, dy: 0, numbers: [9, 8, 7] },
  { kind: PACK_KIND_PICTURE, wide: 2, w: 3, h: 2, dx: -8, dy: 16, numbers: [0, 256, 1, 65535, 2, 3] },
  { kind: PACK_KIND_TABLE, wide: 4, w: 0, h: 0, dx: 0, dy: 0, numbers: [4294967295, 1] },
  { kind: PACK_KIND_TABLE, wide: 1, w: 0, h: 0, dx: 0, dy: 0, numbers: [] },
];

function made() {
  const bytes = new Uint8Array(pack_size(ENTRIES));
  assert.equal(pack_write(PACK_HUD, ENTRIES, bytes), PACK_WRITE_OK);
  return bytes;
}

test('a pack made in the test is read back entry by entry', () => {
  const p = pack_new();
  assert.equal(pack_open(made(), PACK_HUD, p), PACK_OK);
  assert.equal(p.entry_n, ENTRIES.length);
  assert.deepEqual([...pack_table(p, 0)], [9, 8, 7]);
  assert.deepEqual([...pack_table(p, 2)], [4294967295, 1]);
  assert.equal(pack_table(p, 3).length, 0);
  const pic = {};
  assert.equal(pack_pic(p, 1, pic), PACK_OK);
  assert.deepEqual([pic.width, pic.height, pic.dx, pic.dy], [3, 2, -8, 16]);
  assert.deepEqual([...pic.pixels], [0, 256, 1, 65535, 2, 3]);
});

test('the numbers are views over the file\'s own bytes', () => {
  const bytes = made();
  const p = pack_new();
  pack_open(bytes, PACK_HUD, p);
  assert.equal(pack_table(p, 0).buffer, bytes.buffer);
  assert.equal(pack_table(p, 1).constructor, Uint16Array);
  assert.equal(pack_table(p, 2).constructor, Uint32Array);
});

test('no such entry, or a table asked for as a picture, is PACK_ERR_ENTRY', () => {
  const p = pack_new();
  pack_open(made(), PACK_HUD, p);
  assert.equal(pack_table(p, 4), null);
  assert.equal(pack_table(p, -1), null);
  assert.equal(pack_pic(p, 4, {}), PACK_ERR_ENTRY);
  assert.equal(pack_pic(p, 0, {}), PACK_ERR_ENTRY);
});

test('a pack of another family is refused', () => {
  assert.equal(pack_open(made(), PACK_LOOK, pack_new()), PACK_ERR_FAMILY);
});

test('another magic or format is refused', () => {
  const a = made();
  a[0] = 0x58;
  assert.equal(pack_open(a, PACK_HUD, pack_new()), PACK_ERR_FORMAT);
  const b = made();
  b[4] = 2;
  assert.equal(pack_open(b, PACK_HUD, pack_new()), PACK_ERR_FORMAT);
});

test('a file shorter or longer than its header says, or too short for the header, is refused', () => {
  const bytes = made();
  assert.equal(pack_open(bytes.subarray(0, bytes.length - 4), PACK_HUD, pack_new()), PACK_ERR_SIZE);
  const longer = new Uint8Array(bytes.length + 4);
  longer.set(bytes);
  assert.equal(pack_open(longer, PACK_HUD, pack_new()), PACK_ERR_SIZE);
  assert.equal(pack_open(bytes.subarray(0, 8), PACK_HUD, pack_new()), PACK_ERR_SIZE);
  assert.equal(pack_open(null, PACK_HUD, pack_new()), PACK_ERR_SIZE);
});

test('an entry that lies outside the file, or is not what its row says, is refused', () => {
  const row = PACK_HEADER + PACK_ENTRY;   // the picture's row
  const far = made();
  far[row] = 200;
  assert.equal(pack_open(far, PACK_HUD, pack_new()), PACK_ERR_SIZE);
  const wide = made();
  wide[row + 8] = 3;
  assert.equal(pack_open(wide, PACK_HUD, pack_new()), PACK_ERR_SIZE);
  const sized = made();
  sized[row + 10] = 4;
  assert.equal(pack_open(sized, PACK_HUD, pack_new()), PACK_ERR_SIZE);
  const kind = made();
  kind[row + 9] = 2;
  assert.equal(pack_open(kind, PACK_HUD, pack_new()), PACK_ERR_SIZE);
  const count = made();
  count[8] = 200;
  assert.equal(pack_open(count, PACK_HUD, pack_new()), PACK_ERR_SIZE);
});

test('bytes that do not start on a multiple of 4 in their buffer are refused', () => {
  const bytes = made();
  const shifted = new Uint8Array(bytes.length + 1);
  shifted.set(bytes, 1);
  assert.equal(pack_open(shifted.subarray(1), PACK_HUD, pack_new()), PACK_ERR_ALIGN);
});

test('a refused file leaves the record shut', () => {
  const p = pack_new();
  pack_open(made(), PACK_HUD, p);
  assert.equal(p.ok, 1);
  pack_open(made(), PACK_LOOK, p);
  assert.equal(p.ok, 0);
  assert.equal(pack_table(p, 0), null);
});
