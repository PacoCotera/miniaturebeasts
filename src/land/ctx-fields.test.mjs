import test from 'node:test';
import assert from 'node:assert/strict';
import { land_chunk, land_tile_field, land_level_at, land_raised_at } from './ctx-fields.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { CW, CH, CELL_TILES, WTW, WTH } from './levels-k.mjs';
import { CHUNK_SLOTS, COAST_REACH } from './ctx-k.mjs';
import { cell_key, cache_slot } from './levels-field-tile.mjs';
import { fixture } from './ctx-fixture.test.mjs';

const field_names = ['forest', 'rock', 'wet', 'scrub', 'push'];
const copy_of = (C, base) => field_names.map((k) => C['ck_' + k].slice(base, base + CELL_TILES));

test('a chunk is five arrays of one value a tile, in single precision', () => {
  const C = fixture();
  const base = land_chunk(C, 40, 50);
  for (const k of field_names) assert.equal(C['ck_' + k].BYTES_PER_ELEMENT, 4);
  assert.ok(C.ck_forest[base + 100] > -2 && C.ck_forest[base + 100] < 3);
  assert.equal(Math.fround(C.ck_wet[base + 7]), C.ck_wet[base + 7]);
});

test('a cell in the slot of another is made again with the same values (the cache never changes an answer)', () => {
  const C = fixture();
  const a = [40, 50];
  const slot = cache_slot(cell_key(a[0], a[1]), CHUNK_SLOTS);
  let b = null;
  for (let x = 0; x < 80 && b === null; x++) {
    for (let y = 2; y < 98; y++) if ((x !== a[0] || y !== a[1]) && cache_slot(cell_key(x, y), CHUNK_SLOTS) === slot) { b = [x, y]; break; }
  }
  assert.notEqual(b, null);
  const first = copy_of(C, land_chunk(C, a[0], a[1]));
  land_chunk(C, b[0], b[1]);
  const again = copy_of(C, land_chunk(C, a[0], a[1]));
  for (let i = 0; i < 5; i++) assert.deepEqual(again[i], first[i]);
});

test('the coast band is plain ground: no forest, rock or wet', () => {
  const C = fixture();
  const out = new Float64Array(5);
  const X = 0;
  land_tile_field(C, C.landC[land_cell_idx(X, 50)], X, 50, 3, 10, 0.5, 0.5, out);
  assert.equal(out[0], 0);
  assert.equal(out[1], 0);
  assert.equal(out[2], 0);
  assert.equal(out[4], 0);
  assert.ok(COAST_REACH > 3);
});

test('inland the fields are the tile\'s own and the scrub is the noise', () => {
  const C = fixture();
  const out = new Float64Array(5);
  land_tile_field(C, C.landC[land_cell_idx(40, 50)], 40, 50, 12, 14, 0.5, 0.5, out);
  assert.ok(out[0] !== 0 && out[3] !== 0);
  assert.equal(out[3], Math.fround(out[3]));
});

test('the level and the raised flag of a tile: low at the realm\'s end', () => {
  const C = fixture();
  assert.equal(land_level_at(C, -1, 5), 0);
  assert.equal(land_level_at(C, WTW, WTH), 0);
  assert.equal(land_raised_at(C, 0, 0), 0);
  let raised = 0;
  for (let y = 0; y < WTH && raised === 0; y += 7) {
    for (let x = 100; x < WTW; x += 7) {
      if (!land_raised_at(C, x, y)) continue;
      raised = 1;
      assert.ok(land_level_at(C, x, y) >= 1);
      break;
    }
  }
  assert.equal(raised, 1);
  assert.ok(CW === 24 && CH === 28);
});
