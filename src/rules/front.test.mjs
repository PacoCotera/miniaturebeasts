// Unit tests of rules/front.mjs: what stands on the tile the explorer faces, in the reference's occupant() order (a Loika, a bush, a slab, a pod, the old tile of a slab that left something), and nothing off the place.
// The reference's slab recordings (parity/replays/slab-*) are played on the rewrite's core: what the check button says about the tile in front says what kind of thing is there. Run: node --test src/rules/front.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  front_new, front_at, front_find, FRONT_STONE, FRONT_TUFT, FRONT_NONE, FRONT_BUSH, FRONT_SLAB, FRONT_POD, FRONT_SLAB_LEFT, FRONT_LOIKA,
  FRONT_CUP,
} from './front.mjs';
import { game_new, game_set_pos, game_set_facing, game_here } from '../state/game.mjs';
import { podw_put, podw_put_her } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { HOW_NIGHT } from '../data/night.mjs';
import { HOW_SLAB, FEAT_SLAB, UNDER_MAT } from '../data/hold.mjs';
import { FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, FEAT_BUSH } from '../data/walk.mjs';
import { replay_play, SLAB_REPLAYS } from '../../parity/replay-kit.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const blocked = Uint8Array.from([0, 1]);
function field(w, h, feats) {
  const p = place_hand(w, h);
  for (const f of feats || []) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.under !== undefined) p.fit[0].feat_under[s] = f.under;
  }
  return level_make(p, blocked);
}
const bush = (id, x, y) => ({ kind: FEAT_BUSH, id, x, y });
const slab = (id, x, y) => ({ kind: FEAT_SLAB, id, x, y, under: UNDER_MAT });

test('a new record is none, slot -1, tile -1,-1', () => {
  assert.deepEqual(front_new(), { kind: FRONT_NONE, slot: -1, x: -1, y: -1 });
});

test('an empty tile is none, but the record keeps the tile it asked about', () => {
  const lv = field(10, 10);
  const g = game_new();
  const out = front_new();
  front_at(g, lv, 4, 5, out);
  assert.deepEqual(out, { kind: FRONT_NONE, slot: -1, x: 4, y: 5 });
});

test('a tile off the place (any side) is none, and a record that held something is cleared', () => {
  const lv = field(10, 8, [bush(0, 3, 3)]);
  const g = game_new();
  const out = front_new();
  front_at(g, lv, 3, 3, out);
  assert.equal(out.kind, FRONT_BUSH);
  for (const [x, y] of [[-1, 3], [3, -1], [10, 3], [3, 8]]) {
    front_at(g, lv, x, y, out);
    assert.deepEqual(out, { kind: FRONT_NONE, slot: -1, x, y });
  }
  front_at(g, lv, 9, 7, out);   // the last tile is on the place
  assert.equal(out.kind, FRONT_NONE);
  assert.equal(out.x, 9);
});

test('a bush gives its place in the level\'s list; a slab its place in the list, where it lies now; a pod its place in the pod list', () => {
  const lv = field(20, 20, [bush(0, 2, 2), slab(0, 5, 5), bush(1, 8, 8), slab(1, 11, 11)]);
  const g = game_new();
  const out = front_new();
  front_at(g, lv, 8, 8, out);
  assert.deepEqual([out.kind, out.slot], [FRONT_BUSH, 2]);
  front_at(g, lv, 11, 11, out);
  assert.deepEqual([out.kind, out.slot], [FRONT_SLAB, 3]);
  game_here(g).slab.moved[3] = 1;
  game_here(g).slab.x[3] = 12;
  game_here(g).slab.y[3] = 11;
  front_at(g, lv, 11, 11, out);
  assert.equal(out.kind, FRONT_NONE);   // it was pushed away from here
  front_at(g, lv, 12, 11, out);
  assert.deepEqual([out.kind, out.slot], [FRONT_SLAB, 3]);
  podw_put(game_here(g).pod, 14, 3, 0, HOW_SLAB);
  podw_put(game_here(g).pod, 15, 3, 0, HOW_SLAB);
  front_at(g, lv, 15, 3, out);
  assert.deepEqual([out.kind, out.slot], [FRONT_POD, 1]);
});

test('the old tile of a pushed slab that left something is the slab\'s left-over; one that left nothing is none', () => {
  const lv = field(20, 20, [slab(0, 5, 5)]);
  const g = game_new();
  const out = front_new();
  game_here(g).slab.moved[0] = 1;
  game_here(g).slab.x[0] = 6;
  game_here(g).slab.y[0] = 5;
  game_here(g).slab.left[0] = 0;
  front_at(g, lv, 5, 5, out);
  assert.equal(out.kind, FRONT_NONE);
  game_here(g).slab.left[0] = 2;
  front_at(g, lv, 5, 5, out);
  assert.deepEqual([out.kind, out.slot], [FRONT_SLAB_LEFT, 0]);
});

test('the order of the reference\'s occupant(): a Loika before a bush, a bush before a slab, a slab before a pod, a pod before a slab\'s left-over', () => {
  const lv = field(20, 20, [bush(0, 5, 5), slab(0, 5, 5), slab(1, 9, 9)]);
  const g = game_new();
  const out = front_new();
  podw_put(game_here(g).pod, 5, 5, 0, HOW_SLAB);
  front_at(g, lv, 5, 5, out);
  assert.equal(out.kind, FRONT_BUSH);        // bush, slab and pod on one tile: the bush
  game_cr_add(g, cr_spec({ id: 8, x: 5, y: 5, drive: 100 }));
  front_at(g, lv, 5, 5, out);
  assert.deepEqual([out.kind, out.slot], [FRONT_LOIKA, 0]);   // a Loika on it too: she first
  const lv2 = field(20, 20, [slab(0, 5, 5)]);
  const g2 = game_new();
  podw_put(game_here(g2).pod, 5, 5, 0, HOW_SLAB);
  front_at(g2, lv2, 5, 5, out);
  assert.equal(out.kind, FRONT_SLAB);        // slab over pod
  const lv3 = field(20, 20, [slab(0, 9, 9)]);
  const g3 = game_new();
  game_here(g3).slab.moved[0] = 1;
  game_here(g3).slab.x[0] = 10;
  game_here(g3).slab.y[0] = 9;
  game_here(g3).slab.left[0] = 1;
  podw_put(game_here(g3).pod, 9, 9, 0, HOW_SLAB);
  front_at(g3, lv3, 9, 9, out);
  assert.equal(out.kind, FRONT_POD);         // pod over left-over
});

test('a Loika\'s slot is her place in the creature list, the first one on the tile', () => {
  const lv = field(20, 20);
  const g = game_new();
  game_cr_add(g, cr_spec({ id: 8, x: 1, y: 1, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, x: 6, y: 6, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 10, x: 6, y: 6, drive: 100 }));
  const out = front_new();
  front_at(g, lv, 6, 6, out);
  assert.deepEqual([out.kind, out.slot], [FRONT_LOIKA, 1]);
});

test('front_find looks one tile along the way he faces, in all four ways', () => {
  const lv = field(20, 20, [bush(0, 10, 9), bush(0, 10, 11), bush(0, 9, 10), bush(0, 11, 10)]);
  const g = game_new();
  game_set_pos(g, 10, 10);
  const out = front_new();
  for (const [dir, slot, x, y] of [[DIR_UP, 0, 10, 9], [DIR_DOWN, 1, 10, 11], [DIR_LEFT, 2, 9, 10], [DIR_RIGHT, 3, 11, 10]]) {
    game_set_facing(g, dir);
    front_find(g, lv, out);
    assert.deepEqual([out.kind, out.slot, out.x, out.y], [FRONT_BUSH, slot, x, y]);
  }
  game_set_pos(g, 0, 0);
  game_set_facing(g, DIR_UP);
  front_find(g, lv, out);
  assert.deepEqual([out.kind, out.x, out.y], [FRONT_NONE, 0, -1]);   // off the top of the place
});

// -- the reference's recordings ---------------------------------------------------------------------------

// What the check button's word says stands in front (the reference's own words of the slab replays).
const WORD_FRONT = { 'Push the slab': FRONT_SLAB, 'Pick up the Essence': FRONT_SLAB_LEFT, 'Pick up the find': FRONT_SLAB_LEFT, 'Take the pod': FRONT_POD, 'Pick up the fruit': FRONT_BUSH, 'Hands full': FRONT_BUSH };

test('every slab recording: where the reference says a slab, a left-over, a pod or a bush is in front, the rewrite finds that kind; where it says "Keep still", nothing', () => {
  const out = front_new();
  const seen = {};
  for (const [place, name] of SLAB_REPLAYS) {
    replay_play(place, name, (s, g, lv, i) => {
      front_find(g, lv, out);
      if (s.ok in WORD_FRONT) {
        assert.equal(out.kind, WORD_FRONT[s.ok], `${name} press ${i + 1}: "${s.ok}"`);
        seen[s.ok] = (seen[s.ok] || 0) + 1;
      } else if (s.ok === 'Keep still') {
        // these recordings are older than the stone family: a stone, cup, mark or tuft in front said "Keep still" then, so such a tile is allowed here
        assert.ok(out.kind === FRONT_NONE || (out.kind >= FRONT_STONE && out.kind <= FRONT_TUFT), `${name} press ${i + 1}`);
        seen['Keep still'] = (seen['Keep still'] || 0) + 1;
      }
    });
  }
  assert.ok(seen['Push the slab'] > 0 && seen['Take the pod'] > 0 && seen['Keep still'] > 100, JSON.stringify(seen));
  assert.ok(seen['Pick up the Essence'] > 0 || seen['Pick up the find'] > 0, JSON.stringify(seen));
});

test('her pod comes before a dew cup or a mark on its tile; an empty pod and the cup\'s own tile are as before', () => {
  const lv = field(20, 20, [{ kind: FEAT_CUP, id: 0, x: 5, y: 5 }, { kind: FEAT_MARK, id: 1, x: 9, y: 9 }]);
  const g = game_new();
  const out = front_new();
  front_at(g, lv, 5, 5, out);
  assert.equal(out.kind, FRONT_CUP);   // no pod: the cup
  podw_put(game_here(g).pod, 5, 5, 0, HOW_SLAB);
  front_at(g, lv, 5, 5, out);
  assert.equal(out.kind, FRONT_CUP);   // an empty pod does not take the tile from the cup
  const g2 = game_new();
  podw_put_her(game_here(g2).pod, 5, 5, { ground: 0, how: HOW_NIGHT, loika: 8, bx: 5, by: 5 });
  front_at(g2, lv, 5, 5, out);
  assert.equal(out.kind, FRONT_POD);   // her pod on the cup's tile: the pod first
  podw_put_her(game_here(g2).pod, 9, 9, { ground: 0, how: HOW_NIGHT, loika: 9, bx: 9, by: 9 });
  front_at(g2, lv, 9, 9, out);
  assert.equal(out.kind, FRONT_POD);   // and on a mark's
});
