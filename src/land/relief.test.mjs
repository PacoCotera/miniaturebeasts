import test from 'node:test';
import assert from 'node:assert/strict';
import { rules_read } from '../../tools/land/rules-read.mjs';
import { PART, land_of, land_raised, land_low, land_way, land_inside, part_at, parts_of, walled, end_at, extent_clear, touches_raised } from './relief.mjs';
import { piece_of, tall_of, top_of, foot_line_of } from './relief.mjs';

const rules = rules_read();
const W = 14, H = 14, GRASS = rules.grass, CLIFF = rules.cliffV;

// A window of grass with one raised block: x 4..8, y 2..4 (three rows, its lip row is y 4).
function window_ir(extra) {
  const terrain = new Uint8Array(W * H).fill(GRASS);
  for (let y = 2; y <= 4; y++) for (let x = 4; x <= 8; x++) terrain[y * W + x] = CLIFF;
  return { w: W, h: H, terrain, ...extra };
}

test('the piece table is read by kind index', () => {
  const P = rules.P, face = rules.pk.face[0];
  assert.equal(piece_of(P, face).word, 'cliff-face-1');
  assert.equal(piece_of(P, -1), null);
  assert.equal(piece_of(P, P.kinds.length), null);
  assert.equal(tall_of(P, face), 3);   // 144 px of extent in 48 px cells
  assert.equal(tall_of(P, -1), 1);
  assert.equal(top_of(P, face), 1);
  assert.equal(top_of(P, rules.pk.shadow), 4);
  assert.equal(top_of(P, -1), 0);
  assert.equal(foot_line_of(P, face, 4), 7);   // the lip row plus the face's three rows
  assert.equal(foot_line_of(P, -1, 4), 7);
});

test('the land reads the level terrain, or its own window of raised cells', () => {
  const ir = window_ir();
  const A = land_of(ir, CLIFF, rules.P, false);
  assert.equal(land_raised(A, 5, 3), true);
  assert.equal(land_low(A, 5, 5), true);
  assert.equal(land_raised(A, 5, -4), false);
  assert.equal(land_raised(A, 5, 3 - 99), false);   // outside reads as the nearest edge cell (grass)
  assert.equal(land_inside(A, 0, 0), true);
  assert.equal(land_inside(A, -1, 0), false);
  const raised = new Uint8Array(4 * 4);
  raised[1 * 4 + 1] = 1;
  const B = land_of({ w: 2, h: 2, terrain: new Uint8Array(4), land: { m: 1, w: 4, h: 4, raised } }, -1, rules.P, false);
  assert.equal(land_raised(B, 0, 0), true);   // the window's cell (1, 1) is the place's (0, 0)
  assert.equal(land_raised(B, -1, -1), false);
  assert.equal(land_inside(B, -1, -1), true);
  assert.equal(land_inside(B, 3, 0), false);
});

test('a block has a top, a ring, a face of three rows, a foot, and flanks', () => {
  const A = land_of(window_ir(), CLIFF, rules.P, true);
  assert.equal(part_at(A, 6, 3), PART.TOP);
  assert.equal(part_at(A, 6, 2), PART.RING);
  assert.equal(part_at(A, 4, 3), PART.RING);
  assert.equal(part_at(A, 6, 4), PART.RING);   // the lip row
  assert.deepEqual([5, 6, 7].map((y) => part_at(A, 6, y)), [PART.FACE, PART.FACE, PART.FACE]);
  assert.equal(part_at(A, 6, 8), PART.FOOT);
  assert.equal(part_at(A, 6, 9), PART.LOW);
  assert.equal(part_at(A, 3, 3), PART.FLANK);   // a raised cell to its east
  assert.equal(part_at(A, 6, 3), PART.TOP);   // a second read comes from the cache
  assert.equal(part_at(A, -3, -3), PART.LOW);   // outside the window is computed, not cached
});

test('a way up is walkable and cuts the face', () => {
  const A = land_of(window_ir({ wayups: [{ x: 6, y: 4, w: 1, h: 1 }] }), CLIFF, rules.P, false);
  assert.equal(land_way(A, 6, 4), true);
  assert.equal(part_at(A, 6, 4), PART.WAY);
  assert.equal(part_at(A, 6, 5), PART.LOW);   // the cut under the way up stays low
  assert.equal(walled(A, 6, 4), false);
  assert.equal(walled(A, 5, 4), true);
});

test('walled: the ring and the face block, the top and the foot walk, a flank under the face rows blocks', () => {
  const A = land_of(window_ir(), CLIFF, rules.P, false);
  assert.equal(walled(A, 6, 2), true);
  assert.equal(walled(A, 6, 6), true);
  assert.equal(walled(A, 6, 3), false);
  assert.equal(walled(A, 6, 8), false);
  assert.equal(walled(A, 3, 3), false);   // a flank beside a side run draws nothing
});

test('the end of a south run: the cell beyond its end, with its rows', () => {
  const A = land_of(window_ir(), CLIFF, rules.P, false);
  const e = end_at(A, 3, 4, 3);
  assert.equal(e.L, 4);
  assert.equal(e.hand, 1);   // the lip cell lies to its east: hand w
  assert.equal(end_at(A, 6, 4, 3), null);   // a raised cell is no end
  assert.equal(end_at(A, 12, 10, 3), null);
});

test('parts of a rectangle follow the cells', () => {
  const A = land_of(window_ir(), CLIFF, rules.P, false);
  const p = parts_of(A, 5, 3, 2, 3);
  assert.deepEqual(Array.from(p), [PART.TOP, PART.TOP, PART.RING, PART.RING, PART.FACE, PART.FACE]);
});

test('extent_clear: a tree needs its cells free of ring, face, flank and way up', () => {
  const A = land_of(window_ir(), CLIFF, rules.P, false);
  const trees = rules.P.famWords.indexOf('trees');
  assert.equal(extent_clear(A, rules.P, 6, 12, trees), true);
  assert.equal(extent_clear(A, rules.P, 6, 10, trees), false);   // its extent reaches up into the foot-high face rows? three up from row 10 is row 7, the face
  assert.equal(extent_clear(A, rules.P, 6, 9, -1), true);   // a family not listed has its own cell only
  assert.equal(extent_clear(A, rules.P, 6, 6, -1), false);
});

test('touches_raised: any raised cell in the 3 x 3 round', () => {
  const A = land_of(window_ir(), CLIFF, rules.P, false);
  assert.equal(touches_raised(A, 3, 1), true);
  assert.equal(touches_raised(A, 1, 1), false);
});
