import test from 'node:test';
import assert from 'node:assert/strict';
import { dice_stream_new, dice_stream_share } from '../rules/dice.mjs';
import {
  hash_piece, hash_tag, rng_set, rng_new, hash_tag_int, head_tag, head_road, hash_tail, first_draw, port_at, port_offset, edge_of_step,
} from './region-hash.mjs';

test('a piece attempt changes the seed of the pieces; none is the plain hash', () => {
  assert.notEqual(hash_piece(5, 1, 2, 0, 0), hash_piece(5, 1, 2, 0, 1));
  assert.notEqual(hash_piece(5, 1, 2, 0, 0), hash_piece(5, 1, 2, 1, 0));
  assert.equal(hash_piece(5, 1, 2, 3, 0), hash_piece(5, 1, 2, 3, 0));
});

test('the stream of a tag is seeded by hash(s0, tag)', () => {
  const st = rng_new();
  rng_set(st, 99, 'gate');
  assert.equal(st[0], hash_tag(99, 'gate'));
  assert.notEqual(hash_tag(99, 'gate'), hash_tag(99, 'deep'));
  assert.equal(hash_tag_int(99, 'xramp', 3), hash_tag_int(99, 'xramp', 3));
});

test('the folded head and its tail finish as one hash; firstDraw is the first draw of a stream', () => {
  const h = head_tag(77, 'cairn');
  assert.equal(hash_tail(h, 5), hash_tail(head_tag(77, 'cairn'), 5));
  assert.notEqual(hash_tail(h, 5), hash_tail(h, 6));
  assert.notEqual(head_road(1, 'spawn-road', 2, 3), head_road(1, 'spawn-road', 3, 2));
  for (const a of [0, 1, 12345, 0xdeadbeef]) assert.equal(first_draw(a), dice_stream_share(dice_stream_new(a)));
});

test('ports sit six or more tiles from either end and both ways of asking agree', () => {
  for (let c = 0; c < 320; c += 17) {
    const south = port_offset(3, 2, 1, 2 * c + 1);
    const east = port_offset(3, 2, 1, 2 * c);
    assert.ok(south >= 6 && south < 24 - 6);
    assert.ok(east >= 6 && east < 28 - 6);
    assert.equal(south, port_at(3, 2 * 16 + (c % 16), 1 * 20 + ((c / 16) | 0), true));
    assert.equal(east, port_at(3, 2 * 16 + (c % 16), 1 * 20 + ((c / 16) | 0), false));
  }
});

test('edgeOfStep: the edge between two neighbours, whichever way round', () => {
  assert.equal(edge_of_step(5, 6), 10);
  assert.equal(edge_of_step(6, 5), 10);
  assert.equal(edge_of_step(5, 21), 11);
  assert.equal(edge_of_step(21, 5), 11);
});
