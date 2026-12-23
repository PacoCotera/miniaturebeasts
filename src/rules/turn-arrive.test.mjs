// Unit tests of rules/turn-arrive.mjs: what the world turn draws after the storm's marks. Run: node --test src/rules/turn-arrive.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { turn_arrive } from './turn-arrive.mjs';
import { news_new } from './turn-news.mjs';
import { dice_stream_new, dice_stream_next, dice_stream_below, dice_draw_isi } from './dice.mjs';
import { game_new, game_set_world } from '../state/game.mjs';
import { weather_trail_add } from '../state/weather.mjs';
import { MAP_CELLS, MAP_W } from '../data/expedition.mjs';
import { CR_MAX } from '../data/save-limits.mjs';

const FIELDS = 7;   // the new game's list: id, kind, cell, in a cave, bold, s, young

// A game whose land holds the kinds `kinds` (each one creature in the new game's list).
function game_make(comp, kinds = []) {
  const game = game_new();
  const roam_cr = new Uint16Array(kinds.length * FIELDS);
  kinds.forEach((sp, i) => { roam_cr[i * FIELDS] = i + 1; roam_cr[i * FIELDS + 1] = sp; });
  const pass = new Uint8Array(MAP_CELLS).fill(1);
  game_set_world(game, { realm: { comp, pass, land: new Uint8Array(MAP_CELLS), roam_n: kinds.length, roam_cr } });
  game.trip.seed = 20;
  return game;
}

// n creatures of kind sp on cell, out of the cave, ids from `first`.
function roster_put(game, first, sp, cell, n) {
  for (let i = 0; i < n; i++) {
    const at = game.roster.count++;
    game.roster.id[at] = first + i;
    game.roster.sp[at] = sp;
    game.roster.cell[at] = cell;
  }
}

// How many draws the arrivals took from a stream that starts at 7.
function draws_of(game) {
  const st = dice_stream_new(7);
  turn_arrive(game, st, news_new());
  const mine = st[0];
  const probe = dice_stream_new(7);
  for (let count = 0; count < 12; count++) {
    if (probe[0] === mine) return count;
    dice_stream_next(probe);
  }
  return -1;
}

// The number of ground pods the stream's draw after the bloom's gives, 2 or 3.
function pods_of(first_draws) {
  const st = dice_stream_new(7);
  for (let count = 0; count < first_draws; count++) dice_stream_next(st);
  return 2 + dice_stream_below(st, 2);
}

test('a bloom is one pick among the cells of the walkable part away from the trail, then the pods\' count is drawn', () => {
  assert.equal(draws_of(game_make(new Uint8Array(MAP_CELLS).fill(1))), 3);
});

test('a land with no walkable part draws no bloom', () => {
  assert.equal(draws_of(game_make(new Uint8Array(MAP_CELLS))), 2);
});

test('each ground pod is two picks, a cell among the occupied ones and a creature of it', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1));
  game.roster.count = 2;
  game.roster.cell[0] = 100;
  game.roster.cell[1] = 100;
  assert.equal(draws_of(game), 3 + 2 * pods_of(1));
});

test('a creature in a cave, or on a cell near the trail, makes its cell no place for a pod', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1));
  game.roster.count = 2;
  game.roster.cell[0] = 100;
  game.roster.cv[0] = 1;
  game.roster.cell[1] = 3;
  weather_trail_add(game.weather, 0);
  assert.equal(draws_of(game), 3);   // the bloom, the pods' count and the young's count: no pod, no young
});

test('two of a kind out of the cave on an occupied cell are a family: a young one of that kind arrives there, last in the list', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [3, 5]);
  roster_put(game, 7, 3, 100, 1);
  roster_put(game, 9, 5, 100, 3);
  const news = news_new();
  turn_arrive(game, dice_stream_new(7), news);
  assert.deepEqual([news.young_kind, news.young_cell], [5, 100]);   // the first young one is the one told
  const r = game.roster;
  assert.ok(r.count === 5 || r.count === 6, 'one or two young: ' + r.count);
  assert.deepEqual([r.id[4], r.sp[4], r.cell[4], r.cv[4], r.shed_exp[4], r.young[4]], [12, 5, 100, 0, 0, 1]);   // the kind with most there; the next id after 11
  assert.ok(r.bold[4] >= 0 && r.bold[4] <= 100);
  if (r.count === 6) assert.deepEqual([r.id[5], r.sp[5], r.young[5]], [13, 5, 1]);
});

test('a young one\'s bold is the reference\'s hash(seed, "bold", id), in hundredths rounded half up', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [5]);
  roster_put(game, 9, 5, 100, 2);
  turn_arrive(game, dice_stream_new(7), news_new());
  assert.equal(game.roster.bold[2], Math.round((dice_draw_isi(20, 'bold', 11) / 4294967296) * 100));
});

test('no kind with two on a cell, no young one: the count is drawn all the same', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [5, 3]);
  roster_put(game, 1, 5, 100, 1);
  roster_put(game, 2, 3, 100, 1);
  assert.equal(draws_of(game), 3 + 2 * pods_of(1));
  assert.equal(game.roster.count, 2);
});

test('a full roster takes no young one, and does not fail', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [5]);
  roster_put(game, 1, 5, 100, CR_MAX);
  turn_arrive(game, dice_stream_new(7), news_new());
  assert.equal(game.roster.count, CR_MAX);
});

test('a kind of the land with none out of the cave surfaces as one herd of three to five on one cell of its habitat, ids after the highest', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [5, 3]);
  roster_put(game, 4, 3, 100, 1);
  roster_put(game, 30, 5, 101, 1);
  game.roster.cv[1] = 1;   // the only one of kind 5 is in the cave
  turn_arrive(game, dice_stream_new(7), news_new());
  const r = game.roster;
  const herd = [];
  for (let i = 2; i < r.count; i++) if (r.sp[i] === 5 && r.young[i] === 0) herd.push(i);
  assert.ok(herd.length >= 3 && herd.length <= 5, 'a herd: ' + herd.length);
  assert.deepEqual(herd.map((i) => r.id[i]), herd.map((_, k) => 31 + k));
  assert.equal(new Set(herd.map((i) => r.cell[i])).size, 1);
  assert.equal(herd.every((i) => r.cv[i] === 0 && r.shed_exp[i] === 0), true);
  assert.equal(r.bold[herd[0]], Math.round((dice_draw_isi(20, 'bold', 31) / 4294967296) * 100));
});

test('a land with a creature of every kind out of the cave surfaces no herd', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [5, 3]);
  roster_put(game, 4, 3, 100, 1);
  roster_put(game, 5, 5, 101, 1);
  turn_arrive(game, dice_stream_new(7), news_new());
  assert.equal(game.roster.count, 2);
});

test('a herd waits for a turn when no cell of its habitat is away from the trail', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [5, 3]);
  roster_put(game, 4, 3, 100, 1);
  for (let cell = 0; cell < MAP_CELLS; cell++) weather_trail_add(game.weather, cell);
  turn_arrive(game, dice_stream_new(7), news_new());
  assert.equal(game.roster.count, 1);
});

test('every cell within four steps of the trail is no place for a bloom: a trail that covers the walkable part leaves none', () => {
  const comp = new Uint8Array(MAP_CELLS);
  comp[0] = 1;
  comp[4] = 1;   // four steps along the top row
  const game = game_make(comp);
  weather_trail_add(game.weather, 0);
  assert.equal(draws_of(game), 2);   // the pods' and the young's counts only
});

test('the cell five steps from the trail is away from it', () => {
  const comp = new Uint8Array(MAP_CELLS);
  comp[5] = 1;
  const game = game_make(comp);
  weather_trail_add(game.weather, 0);
  assert.equal(draws_of(game), 3);   // the bloom, the pods' and the young's counts
  assert.ok(MAP_W > 5);
});

test('a save made when the Meadows held Azkons: the Rupar-listing land keeps its Azkons on their cells through the turn', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [0, 1, 2, 7]);   // the land's own list: no Azkon
  roster_put(game, 10, 6, 120, 3);   // the save's Azkons, kept by restore as listed
  roster_put(game, 20, 6, 130, 2);
  for (let turn = 1; turn <= 6; turn++) {
    game.trip.turn = turn;
    turn_arrive(game, dice_stream_new(7 + turn), news_new());
  }
  let azkons = 0;
  for (let i = 0; i < game.roster.count; i++) {
    if (game.roster.sp[i] !== 6) continue;
    azkons++;
    assert.ok(game.roster.cell[i] === 120 || game.roster.cell[i] === 130, 'an Azkon of the save stays where it stood');
  }
  assert.equal(azkons, 5);
});

test('a save made when the Meadows held Tuikis keeps them where they stood, and gains one herd of Peplos, 3 to 5', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [0, 11, 2, 7]);   // the land's own list: no Tuikis
  roster_put(game, 10, 1, 120, 3);   // the save's Tuikis, kept by restore as listed
  roster_put(game, 20, 1, 130, 2);
  const peplos_in = () => { let n = 0; for (let i = 0; i < game.roster.count; i++) if (game.roster.sp[i] === 11) n++; return n; };
  game.trip.turn = 1;
  turn_arrive(game, dice_stream_new(8), news_new());
  const herd = peplos_in();   // the first world turn: the herd of the kind the land lists and the save lacks
  for (let turn = 2; turn <= 6; turn++) {
    game.trip.turn = turn;
    turn_arrive(game, dice_stream_new(7 + turn), news_new());
  }
  let tuikis = 0;
  for (let i = 0; i < game.roster.count; i++) {
    if (game.roster.sp[i] !== 1) continue;
    tuikis++;
    assert.ok(game.roster.cell[i] === 120 || game.roster.cell[i] === 130, 'a Tuikis of the save stays where she stood');
  }
  assert.equal(tuikis, 5);
  assert.ok(herd >= 3 && herd <= 5, 'one herd of Peplos: ' + herd);
});

test('a save made when the Meadows held four kinds keeps its creatures where they stood and gains one herd of Wickles, 3 to 5', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [0, 11, 2, 7, 16]);   // the land's own list now holds the Wickle
  roster_put(game, 10, 11, 120, 3);   // the save's Peplos
  roster_put(game, 20, 11, 130, 2);
  const wickles_in = () => { let n = 0; for (let i = 0; i < game.roster.count; i++) if (game.roster.sp[i] === 16) n++; return n; };
  game.trip.turn = 1;
  turn_arrive(game, dice_stream_new(8), news_new());
  const herd = wickles_in();   // the first world turn: the herd of the kind the land lists and the save lacks
  for (let turn = 2; turn <= 6; turn++) {
    game.trip.turn = turn;
    turn_arrive(game, dice_stream_new(7 + turn), news_new());
  }
  for (let i = 0; i < game.roster.count; i++) {
    if (game.roster.sp[i] !== 11 || game.roster.id[i] > 25) continue;   // the save's own, not a young one that came after
    assert.ok(game.roster.cell[i] === 120 || game.roster.cell[i] === 130, 'a Peplos of the save stays where she stood');
  }
  assert.ok(herd >= 3 && herd <= 5, 'one herd of Wickles: ' + herd);
});

test('a save made when the Meadows held five kinds keeps its creatures where they stood and gains one herd of Tulikos, 3 to 5, in the wood', () => {
  const game = game_make(new Uint8Array(MAP_CELLS).fill(1), [0, 11, 2, 7, 16, 19]);   // the land's own list now holds the Tuliko
  game.world.realm.land.fill(3);   // wood: the one ground she lives on
  roster_put(game, 10, 16, 120, 3);   // the save's Wickle
  roster_put(game, 20, 0, 130, 2);
  const tulikos_in = () => { let n = 0; for (let i = 0; i < game.roster.count; i++) if (game.roster.sp[i] === 19) n++; return n; };
  game.trip.turn = 1;
  turn_arrive(game, dice_stream_new(8), news_new());
  const herd = tulikos_in();
  for (let turn = 2; turn <= 6; turn++) {
    game.trip.turn = turn;
    turn_arrive(game, dice_stream_new(7 + turn), news_new());
  }
  for (let i = 0; i < game.roster.count; i++) {
    if (game.roster.id[i] > 21) continue;   // the save's own: the herds that surfaced take ids after them
    assert.ok(game.roster.cell[i] === 120 || game.roster.cell[i] === 130, 'a creature of the save stays where it stood');
  }
  assert.ok(herd >= 3 && herd <= 5, 'one herd of Tulikos: ' + herd);
});
