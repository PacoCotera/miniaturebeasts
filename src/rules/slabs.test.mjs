// Unit tests of rules/slabs.mjs: where a slab lies (slabs_x, slabs_y, slabs_at, slabs_left_at), the push (slabs_push: one tile the way he faces, refused onto a wall, the ring, a bush, a slab, a pod, a wild Loika or himself,
// what lay under it shown on its first push) and the take of what a full hold left (slabs_take_left). The cases of hold.test.mjs are copied here and the slab recordings are played on them.
// Run: node --test src/rules/slabs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { slabs_push, slabs_take_left } from './slabs.mjs';
import { walk_arrive } from './walk.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_cell, game_here } from '../state/game.mjs';
import { hold_set_mat, podw_put, slab_move, slab_set_left } from '../state/hold.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, FEAT_BUSH } from '../data/walk.mjs';
import { CAP, MAT_S, MAT_D, HOW_SLAB, FEAT_SLAB, UNDER_MAT, UNDER_FIND, UNDER_POD, UNDER_NONE } from '../data/hold.mjs';
import {
  EV_PUSHED, EV_TOOK_LEFT, MSG_NONE, MSG_SLAB_BUDGE, MSG_PUSH_POD, MSG_PUSH_MAT, MSG_PUSH_FIND, MSG_FULL,
} from '../data/codes.mjs';
import { replay_play, SLAB_REPLAYS } from '../../parity/replay-kit.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { slabs_x, slabs_y, slabs_at, slabs_left_at } from './stand.mjs';

const blocked = Uint8Array.from([0, 1]);
// An open w x h field (tile kind 0) with walls (kind 1), slabs { x, y, under } and bushes { x, y }.
function field(w, h, slabs, walls, bushes) {
  const p = place_hand(w, h);
  for (const [x, y] of walls || []) p.tiles[y * w + x] = 1;
  slabs.forEach((s, i) => { p.fit[0].feat_under[place_hand_piece(p, 0, FEAT_SLAB, i, s.x, s.y)] = s.under; });
  (bushes || []).forEach((b, i) => place_hand_piece(p, 0, FEAT_BUSH, i, b.x, b.y));
  return level_make(p, blocked);
}
function at(lv, x, y, facing) {
  const g = game_new();
  game_set_pos(g, x, y);
  game_set_facing(g, facing);
  walk_arrive(g, lv);
  return g;
}
const events = (g) => Array.from(g.ev_kind.subarray(0, g.ev_count));

test('slabs_x, slabs_y: the baked tile until it is moved, then the tile it was pushed to', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 6, DIR_UP);
  assert.deepEqual([slabs_x(g, lv, 0), slabs_y(g, lv, 0)], [4, 4]);
  slab_move(game_here(g).slab, 0, 4, 3);
  assert.deepEqual([slabs_x(g, lv, 0), slabs_y(g, lv, 0)], [4, 3]);
  assert.deepEqual([lv.feat_x[0], lv.feat_y[0]], [4, 4]);   // the level itself is not written
});

test('slabs_at: the slab lying on a tile, -1 for none, a bush is no slab, and a moved slab is found on its new tile only', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: UNDER_MAT }, { x: 2, y: 2, under: UNDER_POD }], [], [{ x: 6, y: 6 }]);
  const g = at(lv, 4, 6, DIR_UP);
  assert.equal(slabs_at(g, lv, 4, 4), 0);
  assert.equal(slabs_at(g, lv, 2, 2), 1);
  assert.equal(slabs_at(g, lv, 6, 6), -1);
  assert.equal(slabs_at(g, lv, 0, 0), -1);
  slab_move(game_here(g).slab, 0, 4, 3);
  assert.equal(slabs_at(g, lv, 4, 4), -1);
  assert.equal(slabs_at(g, lv, 4, 3), 0);
});

test('slabs_left_at: the old tile of a slab that left something, and only while something is left', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 6, DIR_UP);
  assert.equal(slabs_left_at(g, lv, 4, 4), -1);
  slab_move(game_here(g).slab, 0, 4, 3);
  slab_set_left(game_here(g).slab, 0, 1);
  assert.equal(slabs_left_at(g, lv, 4, 4), 0);
  assert.equal(slabs_left_at(g, lv, 4, 3), -1);
  slab_set_left(game_here(g).slab, 0, 0);
  assert.equal(slabs_left_at(g, lv, 4, 4), -1);
});

test('slabs_push: the slab moves one tile the way he faces (each of the four ways), the push counts a press and says it was pushed', () => {
  for (const [dir, dx, dy] of [[DIR_UP, 0, -1], [DIR_DOWN, 0, 1], [DIR_LEFT, -1, 0], [DIR_RIGHT, 1, 0]]) {
    const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]);
    const g = at(lv, 4 - dx, 4 - dy, dir);
    assert.equal(slabs_push(g, lv, 0), 1);
    assert.deepEqual([slabs_x(g, lv, 0), slabs_y(g, lv, 0)], [4 + dx, 4 + dy]);
    assert.equal(g.presses, 1);
    assert.deepEqual(events(g), [EV_PUSHED]);
    assert.deepEqual([g.ev_a[0], g.ev_b[0]], [0, lv.feat_under[0]]);
    game_set_pos(g, 4, 4);   // a second push of the same slab: nothing lay under it now
    assert.equal(slabs_push(g, lv, 0), 1);
    assert.deepEqual([g.ev_a[0], g.ev_b[0]], [0, UNDER_NONE]);
  }
});

test('slabs_push: a slab does not go onto the ring\'s edge, a wall, a bush, another slab, a pod, a wild Loika or the explorer', () => {
  const refused = (lv, setup) => {
    const g = at(lv, 4, 5, DIR_UP);
    if (setup) setup(g);
    assert.equal(slabs_push(g, lv, 0), 0);
    assert.equal(g.msg_kind, MSG_SLAB_BUDGE);
    assert.equal(slabs_y(g, lv, 0), lv.feat_y[0]);
    assert.equal(g.presses, 1);   // the press counts; no light is spent by the caller
    assert.equal(game_here(g).slab.moved[0], 0);
    assert.equal(g.hold.mat[MAT_S], 0);   // nothing was revealed
  };
  refused(field(9, 9, [{ x: 4, y: 1, under: UNDER_MAT }]), (g) => { game_set_pos(g, 4, 2); });   // would go to y 0: outside the inner ring
  refused(field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }], [[4, 3]]));
  refused(field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }], [], [{ x: 4, y: 3 }]));
  refused(field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }, { x: 4, y: 3, under: UNDER_MAT }]));
  refused(field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]), (g) => { podw_put(game_here(g).pod, 4, 3, 0, HOW_SLAB); });
});

test('slabs_push: the right and bottom rings are refused as well, and the explorer\'s own tile', () => {
  const lv = field(8, 8, [{ x: 6, y: 3, under: UNDER_MAT }]);
  const g = at(lv, 5, 3, DIR_RIGHT);
  assert.equal(slabs_push(g, lv, 0), 0);   // x 7 is the edge
  const lv2 = field(8, 8, [{ x: 3, y: 6, under: UNDER_MAT }]);
  const h = at(lv2, 3, 5, DIR_DOWN);
  assert.equal(slabs_push(h, lv2, 0), 0);
  const lv3 = field(8, 8, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const k = at(lv3, 4, 3, DIR_DOWN);   // facing the slab from above: the target (4, 5) is free
  assert.equal(slabs_push(k, lv3, 0), 1);
  game_set_pos(k, 4, 6);
  game_set_facing(k, DIR_UP);          // now the slab at (4, 5) would go to (4, 4) and he is not there: free
  assert.equal(slabs_push(k, lv3, 0), 1);
  game_set_pos(k, 4, 3);               // he stands on the target tile (4, 3) of the slab at (4, 4): refused
  game_set_facing(k, DIR_DOWN);
  assert.equal(slabs_at(k, lv3, 4, 4), 0);
  game_set_pos(k, 4, 3);
  game_set_facing(k, DIR_UP);
  assert.equal(slabs_push(k, lv3, 0), 0);   // the slab at (4, 4) would go up to (4, 3): where he stands
  assert.equal(k.msg_kind, MSG_SLAB_BUDGE);
});

test('slabs_push: a wild Loika on the target tile is in the way as a pod is', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 5, DIR_UP);
  game_cr_add(g, cr_spec({ id: 8, x: 4, y: 3 }));
  assert.equal(slabs_push(g, lv, 0), 0);
  assert.equal(g.msg_kind, MSG_SLAB_BUDGE);
});

test('slabs_push: a slab pushed onto the tile it came from is free again (what a slab left on a tile blocks the next)', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }, { x: 4, y: 2, under: UNDER_MAT }]);
  const g = at(lv, 4, 5, DIR_UP);
  assert.equal(slabs_push(g, lv, 0), 1);   // slab 0 at (4, 3): the slab 1 lies at (4, 2)
  slab_set_left(game_here(g).slab, 0, 1);  // it left something on (4, 4)
  game_set_pos(g, 4, 3 + 1);
  game_set_facing(g, DIR_UP);
  assert.equal(slabs_push(g, lv, 0), 0);   // blocked by slab 1
  const h = at(lv, 4, 3, DIR_DOWN);
  slab_move(game_here(h).slab, 1, 4, 5);
  slab_set_left(game_here(h).slab, 0, 1);
  assert.equal(slabs_push(h, lv, 0), 0);   // (4, 5) is fine, but the old tile of slab 0 is under (4, 4), where he faces: not his own tile
});

test('slabs_push: the first push shows what lay under it: 2 Essence under a "mat" slab', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 5, DIR_UP);
  slabs_push(g, lv, 0);
  assert.equal(g.hold.mat[MAT_S], 2);
  assert.equal(g.msg_kind, MSG_PUSH_MAT);
  assert.equal(g.msg_a, 2);
  assert.equal(game_here(g).slab.left[0] > 0, false);
});

test('slabs_push: 1 Data under a "find" slab', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_FIND }]);
  const g = at(lv, 4, 5, DIR_UP);
  slabs_push(g, lv, 0);
  assert.equal(g.hold.mat[MAT_D], 1);
  assert.equal(g.hold.mat[MAT_S], 0);
  assert.equal(g.msg_kind, MSG_PUSH_FIND);
  assert.equal(g.msg_a, 1);
});

test('slabs_push: a pod under it stands on the old tile, and the box says so', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_POD }]);
  const g = at(lv, 4, 5, DIR_UP);
  slabs_push(g, lv, 0);
  assert.equal(g.msg_kind, MSG_PUSH_POD);
  assert.equal(game_here(g).pod.count, 1);
  assert.deepEqual([game_here(g).pod.x[0], game_here(g).pod.y[0]], [4, 4]);
});

test('slabs_push: a slab with nothing under it says nothing; a second push shows nothing again', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 6, DIR_UP);
  walk_arrive(g, lv);
  game_set_pos(g, 4, 5);
  assert.equal(slabs_push(g, lv, 0), 1);
  assert.equal(g.hold.mat[MAT_S], 2);
  game_set_pos(g, 4, 4);
  assert.equal(slabs_push(g, lv, 0), 1);   // moved to (4, 2)
  assert.equal(g.hold.mat[MAT_S], 2);      // not revealed twice
  assert.equal(g.msg_kind, MSG_NONE);
});

test('slabs_push: what does not fit stays on the old tile (19 of 20 takes one of the two Essence)', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 5, DIR_UP);
  hold_set_mat(g.hold, MAT_S, 19);
  slabs_push(g, lv, 0);
  assert.equal(g.hold.mat[MAT_S], CAP);
  assert.equal(g.msg_kind, MSG_FULL);
  assert.equal(g.msg_a, MAT_S);
  assert.equal(game_here(g).slab.left[0], 1);
  assert.equal(slabs_left_at(g, lv, 4, 4), 0);
});

test('slabs_push: a full supply takes none and leaves the whole find; a Data find goes to Data', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }, { x: 6, y: 6, under: UNDER_FIND }]);
  const g = at(lv, 4, 5, DIR_UP);
  hold_set_mat(g.hold, MAT_S, CAP);
  slabs_push(g, lv, 0);
  assert.equal(game_here(g).slab.left[0], 2);
  const h = at(lv, 6, 7, DIR_UP);
  hold_set_mat(h.hold, MAT_D, CAP);
  slabs_push(h, lv, 1);
  assert.equal(h.msg_kind, MSG_FULL);
  assert.equal(h.msg_a, MAT_D);
  assert.equal(game_here(h).slab.left[1], 1);
});

test('slabs_take_left: nothing left counts no press and says nothing', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 5, DIR_UP);
  assert.equal(slabs_take_left(g, lv, 0), 0);
  assert.equal(g.presses, 0);
  assert.equal(g.msg_kind, MSG_NONE);
});

test('slabs_take_left: a full hold says so and spends nothing; room takes it all, with the event and the line of the supply', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }, { x: 6, y: 4, under: UNDER_FIND }]);
  const g = at(lv, 4, 5, DIR_UP);
  hold_set_mat(g.hold, MAT_S, 19);
  slabs_push(g, lv, 0);
  assert.equal(game_here(g).slab.left[0], 1);
  const presses = g.presses;
  assert.equal(slabs_take_left(g, lv, 0), 0);
  assert.equal(g.msg_kind, MSG_FULL);
  assert.equal(g.presses, presses);
  hold_set_mat(g.hold, MAT_S, 10);
  assert.equal(slabs_take_left(g, lv, 0), 1);
  assert.equal(g.hold.mat[MAT_S], 11);
  assert.equal(game_here(g).slab.left[0], 0);
  assert.equal(g.presses, presses + 1);
  assert.deepEqual(events(g), [EV_TOOK_LEFT]);
  assert.deepEqual([g.ev_a[0], g.ev_b[0]], [MAT_S, 1]);
  assert.equal(g.msg_kind, MSG_PUSH_MAT);
  assert.equal(slabs_take_left(g, lv, 0), 0);
  const h = at(lv, 6, 5, DIR_UP);
  slab_move(game_here(h).slab, 1, 6, 3);
  slab_set_left(game_here(h).slab, 1, 1);
  assert.equal(slabs_take_left(h, lv, 1), 1);
  assert.equal(h.hold.mat[MAT_D], 1);
  assert.equal(h.msg_kind, MSG_PUSH_FIND);
});

test('slabs_take_left: only part fits: what fits goes in, the rest stays, and the box says it is full', () => {
  const lv = field(9, 9, [{ x: 4, y: 4, under: UNDER_MAT }]);
  const g = at(lv, 4, 5, DIR_UP);
  slab_move(game_here(g).slab, 0, 4, 3);
  slab_set_left(game_here(g).slab, 0, 2);
  hold_set_mat(g.hold, MAT_S, 19);
  assert.equal(slabs_take_left(g, lv, 0), 1);
  assert.equal(g.hold.mat[MAT_S], CAP);
  assert.equal(game_here(g).slab.left[0], 1);
  assert.equal(g.msg_kind, MSG_FULL);
});

test('each place keeps its own slabs: crossing into another place and back (the hold.test.mjs case)', () => {
  const lv = field(8, 8, [{ x: 4, y: 4, under: UNDER_POD }]);
  const g = at(lv, 4, 5, DIR_UP);
  game_set_cell(g, 3, 3);
  walk_arrive(g, lv);
  assert.equal(slabs_push(g, lv, 0), 1);
  game_set_cell(g, 0, 0);
  assert.equal(slabs_y(g, lv, 0), 4);
  game_set_cell(g, 3, 3);
  assert.equal(slabs_y(g, lv, 0), 3);
});

// -- the recordings ---------------------------------------------------------------------------------------------------

test('slab recordings: after every press each slab lies where the reference\'s did, with what it left, and the hold is the reference\'s', () => {
  let slab_steps = 0;
  const all = SLAB_REPLAYS.concat([['g7-40-52.json', 'slab-s1-c200-mat-s20'], ['g7-35-50.json', 'slab-s1-c163-find-d20']]);
  for (const [place, name] of all) {
    replay_play(place, name, (s, g, lv, i) => {
      if (/ light to the next place$/.test(s.mid)) return;   // the press that crosses the edge leaves the place
      const ref = s.slabs;
      const slots = [];   // the place's slabs in the order of its list (the reference's s0, s1, ...); the reference's x, y is where the slab lies now
      for (let f = 0; f < lv.feat_n; f++) if (lv.feat_kind[f] === FEAT_SLAB) slots.push(f);
      assert.equal(slots.length, ref.length, `${name}: slabs`);
      for (let k = 0; k < ref.length; k++) {
        const slot = slots[k];
        assert.equal(slabs_x(g, lv, slot), ref[k].x, `${name} press ${i + 1}: slab ${k} x`);
        assert.equal(slabs_y(g, lv, slot), ref[k].y, `${name} press ${i + 1}: slab ${k} y`);
        assert.equal(game_here(g).slab.moved[slot], ref[k].moved ? 1 : 0, `${name} press ${i + 1}: moved`);
        assert.equal(game_here(g).slab.left[slot] > 0 ? game_here(g).slab.left[slot] : 0, ref[k].left > 0 ? ref[k].left : 0, `${name} press ${i + 1}: left`);
        slab_steps += 1;
      }
      assert.deepEqual([g.hold.mat[0], g.hold.mat[1], g.hold.mat[2]], [s.hold.e, s.hold.d, s.hold.s], `${name} press ${i + 1}: hold`);
    });
  }
  assert.ok(slab_steps > 100, 'slab checks ' + slab_steps);
});

test('slab recordings: a pod shown by a first push stands where the reference put it', () => {
  let seen = 0;
  for (const [place, name] of SLAB_REPLAYS) {
    replay_play(place, name, (s, g, lv, i) => {
      if (/ light to the next place$/.test(s.mid)) return;
      if (!s.pods || s.pods.length !== game_here(g).pod.count) return;
      for (let k = 0; k < s.pods.length; k++) {
        assert.deepEqual([game_here(g).pod.x[k], game_here(g).pod.y[k]], [s.pods[k].x, s.pods[k].y], `${name} press ${i + 1}: pod ${k}`);
        seen += 1;
      }
    });
  }
  assert.ok(seen > 0, 'pods seen ' + seen);
});
