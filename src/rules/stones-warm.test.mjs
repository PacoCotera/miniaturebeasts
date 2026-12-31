// Unit tests of rules/stones-warm.mjs from the reference's own answers (chooseWarm :1407, ensureCharge :1692). The draws are the reference's hash(seed, 'warm', turn, key, id), computed there (logic/world.mjs).
// Run: node --test src/rules/stones-warm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { stones_set_out, stones_start_signs } from './stones.mjs';
import { warm_draw, warm_new, warm_choose, warm_ensure } from './stones-warm.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { game_new, game_named_add, game_set_out } from '../state/game.mjs';
import { fit_sides_of } from '../state/realm.mjs';
import { ring_range } from '../state/ring.mjs';
import { SIGN_WARM } from '../data/map.mjs';
import { named_fill_start } from '../state/named.mjs';
import { piece_set_wt, piece_set_ws } from '../state/pieces.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { stones_load, STONES_OK } from '../store/stones.mjs';
import { stones_bytes } from '../store/seed-hand.test.mjs';
import { dice_draw_isi } from './dice.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';

// A place of 26 x 30 with the stones `stones` ({ id, x, y, ch }), all kept in the order given.
function stone_place(stones) {
  const p = place_hand(26, 30);
  for (const f of stones) p.fit[0].feat_ch[place_hand_piece(p, 0, FEAT_STONE, f.id, f.x, f.y)] = f.ch || 0;
  return p;
}

test('the draw is the reference\'s hash of the seed, \'warm\', the turn, the cell as text and k<number>', () => {
  assert.equal(warm_draw(1, 0, 196, 0), 2765442601);
  assert.equal(warm_draw(1, 0, 196, 2), 148447355);
  assert.equal(warm_draw(7, 3, 45, 5), 467393568);
  assert.equal(warm_draw(48, 5, 0, 12), 3069965901);
  assert.equal(warm_draw(1, 2, 100, 7), 2906564548);
  assert.equal(dice_draw_isi(1, 'warmN', 0), 4020828667);
  assert.equal(dice_draw_isi(48, 'warmN', 5), 2281554756);
});

test('the order key (draw + distance * 2^30) orders as the reference\'s draw / 2^32 + 0.25 * distance', () => {
  const draws = [0, 1, 1073741823, 1073741824, 2147483648, 3069965901, 4294967295, 2765442601, 148447355];
  for (const a of draws) {
    for (const b of draws) {
      for (let da = 0; da < 6; da++) {
        for (let db = 0; db < 6; db++) {
          const ref = a / 4294967296 + 0.25 * da - (b / 4294967296 + 0.25 * db);
          const mine = a + da * 2 ** 30 - (b + db * 2 ** 30);
          assert.equal(Math.sign(ref), Math.sign(mine));
        }
      }
    }
  }
});

// A cell of the seed's stones with one fit, the stones given as [number, x, y, charge].
function stones_cell(cell, stones) {
  return { cell, w: 26, h: 30, sides: [0, 0, 0, 0], by: [], fits: [stones] };
}

// The world's far stones, read from a pack of the cells given.
function stones_put(world, cells) {
  assert.equal(stones_load(world.stones, stones_bytes({ seed: 1, cells })), STONES_OK);
}

// The warm choice on a made record: cells 0 to 9 of a seed each with two stones, the start at cell 0, the reach all of them.
function reach_of(n, turn) {
  const realm = { seed: 1, pass: new Uint8Array(MAP_CELLS).fill(1), water: new Uint8Array(MAP_CELLS), island: new Uint8Array(MAP_CELLS) };
  const w = world_new(realm);
  const cells = [];
  for (let c = 0; c < n; c++) cells.push(stones_cell(c, [[0, 4, 4, 0], [1, 9, 9, 0]]));
  stones_put(w, cells);
  const g = game_new();
  g.start_cell = 0;
  g.range = 3;
  g.trip.turn = turn;
  for (let c = 0; c < n; c++) game_named_add(g, c);
  return { g, w };
}

test('the warm choice is the first 4 to 6 of the reference\'s order, and lists them by place', () => {
  for (const turn of [0, 1, 2, 5]) {
    const { g, w } = reach_of(10, turn);
    const rows = [];
    for (let c = 0; c < 10; c++) for (const id of [0, 1]) rows.push({ c, id, r: warm_draw(1, turn, c, id) / 4294967296 + 0.25 * (Math.abs((c % 16) - 0) + Math.abs(((c / 16) | 0))) });
    rows.sort((a, b) => a.r - b.r);
    const n = 4 + (dice_draw_isi(1, 'warmN', turn) % 3);
    assert.equal(warm_choose(g, w, warm_new()), n);
    const want = new Set(rows.slice(0, n).map((o) => o.c + ':' + o.id));
    const got = new Set();
    for (let c = 0; c < MAP_CELLS; c++) { const p = g.place[c].piece; for (let i = 0; i < p.warm_n; i++) got.add(c + ':' + p.warm_id[i]); }
    assert.deepEqual([...got].sort(), [...want].sort());
  }
});

test('a start the realm does not list has its warm stones from the spread of its reach', () => {
  const { g, w } = reach_of(10, 0);
  g.named_n = 0;
  g.range = 2;
  named_fill_start(g, w.realm);
  assert.equal(g.named_n, 9);   // the start in the map's corner, 3 x 3 places inside range 2 (the map's edge cuts the square)
  assert.ok(warm_choose(g, w, warm_new()) > 0);
});

test('a stone with a storm charge, or drawn this turn, is not a candidate', () => {
  const { g, w } = reach_of(3, 0);
  const hand = stone_place([{ kind: FEAT_STONE, id: 0, x: 4, y: 4, ch: 2 }, { kind: FEAT_STONE, id: 1, x: 9, y: 9 }]);
  w.lv[1] = level_make(hand, Uint8Array.from([0, 1]));
  piece_set_wt(g.place[1].piece, 1, 0);   // k1 of cell 1 was drawn this turn
  warm_choose(g, w, warm_new());
  const p = g.place[1].piece;
  assert.equal(p.warm_n, 0);   // neither stone of cell 1 is listed
});

test('a place he entered on the last expedition is no candidate for the warm choice (the reference\'s awayFromLast, :1407)', () => {
  const { g, w } = reach_of(10, 0);
  for (let c = 0; c < 10; c += 2) g.place[c].last_in = 1;
  assert.ok(warm_choose(g, w, warm_new()) > 0);
  for (let c = 0; c < 10; c += 2) assert.equal(g.place[c].piece.warm_n, 0, 'cell ' + c);
  let odd = 0;
  for (let c = 1; c < 10; c += 2) odd += g.place[c].piece.warm_n;
  assert.ok(odd > 0);
});

test('the places of the last expedition are not the places of this one: the same reach with none entered last time chooses some of them', () => {
  const { g, w } = reach_of(10, 0);
  warm_choose(g, w, warm_new());
  let even = 0;
  for (let c = 0; c < 10; c += 2) even += g.place[c].piece.warm_n;
  assert.ok(even > 0);
});

test('the sun\'s stone is never in a place he entered last expedition, though a stone there that gives still counts as one that does', () => {
  const { g, w } = reach_of(0, 0);
  const p = stone_place([{ kind: FEAT_STONE, id: 4, x: 13, y: 26 }]);
  for (const c of [0, 1]) {
    w.lv[c] = level_make(p, Uint8Array.from([0]));
    g.place[c].piece.wt.fill(9);
    game_named_add(g, c);
  }
  stones_put(w, [0, 1].map((c) => stones_cell(c, [[4, 13, 26, 0]])));
  g.place[0].last_in = 1;
  const warm = warm_new();
  assert.equal(warm_ensure(g, w, warm), 1);
  assert.equal(warm.sun_cell, 1);   // cell 0 is nearer the start, but he entered it last time
  g.place[1].last_in = 1;
  assert.equal(warm_ensure(g, w, warm_new()), 0);   // no place left to warm one in
});

test('a stone that gives in a place of the last expedition still means the sun warms none (Energy never stalls only when nothing gives)', () => {
  const { g, w } = reach_of(0, 0);
  const p = stone_place([{ kind: FEAT_STONE, id: 4, x: 13, y: 26 }]);
  for (const c of [0, 1]) {
    w.lv[c] = level_make(p, Uint8Array.from([0]));
    g.place[c].piece.wt.fill(9);
    game_named_add(g, c);
  }
  stones_put(w, [0, 1].map((c) => stones_cell(c, [[4, 13, 26, 0]])));
  g.place[0].last_in = 1;
  assert.equal(warm_ensure(g, w, warm_new()), 1);   // the control: nothing gives, the sun warms the stone of cell 1
  g.place[1].piece.ws.fill(255);
  g.place[0].piece.wt.fill(9);         // the stone of cell 0 was not drawn this turn
  piece_set_ws(g.place[0].piece, 0, 0);   // and the sun warmed it this turn: it gives
  assert.equal(warm_ensure(g, w, warm_new()), 0);
});

test('the set-out chooses, and the sun warms one stone when nothing in reach gives', () => {
  const { g, w } = reach_of(10, 0);
  stones_set_out(g, w);
  let n = 0;
  for (let c = 0; c < MAP_CELLS; c++) n += g.place[c].piece.warm_n;
  assert.ok(n >= 4 && n <= 6);
  const none = reach_of(0, 0);
  stones_set_out(none.g, none.w);
  assert.equal(none.g.place[0].piece.warm_n, 0);
});

test('the sun never warms a stone drawn this turn: the nearest one he has not taken, and none when every stone of the reach was taken', () => {
  const { g, w } = reach_of(0, 0);
  const p = stone_place([{ kind: FEAT_STONE, id: 4, x: 13, y: 26 }, { kind: FEAT_STONE, id: 7, x: 2, y: 2 }]);
  w.lv[0] = level_make(p, Uint8Array.from([0, 1]));
  stones_put(w, [stones_cell(0, [[4, 13, 26, 0], [7, 2, 2, 0]])]);
  g.place[0].piece.wt.fill(0);
  game_named_add(g, 0);
  stones_set_out(g, w);
  assert.equal(g.place[0].piece.ws[0], -1);   // k4 stands by the start's door at 13, 27 but was drawn this turn: not the sun's stone
  assert.equal(g.place[0].piece.ws[1], -1);   // k7 too: every stone of the reach was taken, so the sun warms none
  assert.equal(g.place[0].piece.warm_n, 0);
  g.place[0].piece.wt[1] = 9;                 // k7 was not drawn this turn
  const warm = warm_new();
  assert.equal(warm_ensure(g, w, warm), 1);
  assert.equal(warm.sun_id, 7);               // the nearest a way in that he has not taken
  assert.equal(g.place[0].piece.ws[1], 0);
  assert.equal(g.place[0].piece.ws[0], -1);
});

// The cells the set-out lit: those with a warm stone in their list.
function lit_cells(g) {
  const cells = [];
  for (let c = 0; c < MAP_CELLS; c++) if (g.place[c].piece.warm_n > 0) cells.push(c);
  return cells;
}

function marked_cells(signs) {
  return [...signs.keys()].filter((c) => signs[c] === SIGN_WARM);
}

// The place the game holds at `cell`, with no stone of its own: the start the map offers.
function held_start(w, cell) {
  world_add(w, cell, level_make(place_hand(26, 30), Uint8Array.from([0])));
}

test('the start map marks the places the set-out lights, in the turn the set-out is made in: the next one when a night passes first', () => {
  const { g, w } = reach_of(10, 2);
  for (const c of [0, 1, 2]) {   // the stones of the three nearest places were taken this turn (2): the night frees them
    world_add(w, c, level_make(stone_place([{ kind: FEAT_STONE, id: 0, x: 4, y: 4 }, { kind: FEAT_STONE, id: 1, x: 9, y: 9 }]), Uint8Array.from([0, 1])));
    piece_set_wt(g.place[c].piece, 0, 2);
    piece_set_wt(g.place[c].piece, 1, 2);
  }
  const signs = new Uint8Array(MAP_CELLS);
  stones_start_signs(g, w, 0, 3, signs);
  g.trip.turn = 3;   // the night passed
  stones_set_out(g, w);
  assert.deepEqual(marked_cells(signs), lit_cells(g));
  const now = new Uint8Array(MAP_CELLS);
  stones_start_signs(g, w, 0, 2, now);
  assert.notDeepEqual(marked_cells(now), lit_cells(g));   // the marks of this turn are not those of the next
});

test('the start map lays each place out for the set-out it shows, not for the last expedition\'s start', () => {
  const { g, w } = reach_of(0, 0);
  const place = 18, last_start = 0, start = 19, range = ring_range(g, g.dock.tier);   // the range the map and the set-out both take
  const sides = fit_sides_of(place, null, start, range);
  assert.notEqual(sides, fit_sides_of(place, null, last_start, range));
  const by = new Array(16).fill(0);
  by[sides] = 1;   // the place holds a stone only in the fit the shut sides of this start call for
  stones_put(w, [{ cell: place, w: 26, h: 30, sides: [0, 0, 0, 0], by, fits: [[], [[1, 9, 9, 0]]] }]);
  held_start(w, start);
  g.start_cell = last_start;   // the last expedition's
  g.range = range;
  const signs = new Uint8Array(MAP_CELLS);
  stones_start_signs(g, w, start, g.trip.turn, signs);
  game_set_out(g, start, range);
  for (const c of [place, start]) game_named_add(g, c);
  stones_set_out(g, w);
  assert.deepEqual(lit_cells(g), [place]);
  assert.deepEqual(marked_cells(signs), [place]);
});
