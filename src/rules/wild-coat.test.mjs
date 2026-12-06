// Unit tests of whether a named wild Loika shows the saddle (wild-coat.mjs): the coat is read from a note, the marking is the baked answer
// for the seed, and the first answer is kept.
// Run: node --test src/rules/wild-coat.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from '../state/game.mjs';
import { night_rec_set } from '../state/night.mjs';
import { her_looks_put } from '../state/her.mjs';
import { coat_read, wild_marked, wild_saddled } from './wild-coat.mjs';
import { GOT_COAT, GOT_FACE, HAB_SLEEP } from '../data/habit.mjs';
import { LOOKS_UNKNOWN, LOOKS_PLAIN, LOOKS_SADDLE } from '../data/her.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { COAT_ROW, COAT_SADDLE } from '../data/coat.mjs';
import { CR_MAX } from '../data/save-limits.mjs';
import { ID_MAX } from '../data/night.mjs';

const SEED = SET_SEEDS[0];
const bit = (row, id) => (COAT_SADDLE[row * COAT_ROW + (id >> 3)] >> (id & 7)) & 1;

function game_on(seed) {
  const game = game_new();
  game.world = { realm: { seed } };
  return game;
}

// The first Loika id of the table the seed's row gives the saddle, and the first it does not.
function ids_of(row) {
  let shown = -1;
  let plain = -1;
  for (let id = 0; id < ID_MAX; id++) {
    if (bit(row, id) === 1 && shown < 0) shown = id;
    if (bit(row, id) === 0 && plain < 0) plain = id;
  }
  return [shown, plain];
}

test('the baked table holds a row for each start seed, and about an eighth of the ids show the saddle', () => {
  assert.equal(COAT_SADDLE.length, SET_SEEDS.length * COAT_ROW);
  assert.equal(COAT_ROW * 8, CR_MAX);
  let ones = 0;
  for (let id = 0; id < CR_MAX; id++) ones += bit(0, id);
  assert.ok(ones > 0 && ones < CR_MAX / 3, 'ones ' + ones);
});

test('her coat is read once any one habit has a note that gave it', () => {
  const game = game_on(SEED);
  assert.equal(coat_read(game, 5), 0);
  night_rec_set(game.night, 5, HAB_SLEEP, GOT_FACE);
  assert.equal(coat_read(game, 5), 0, 'her face is not her coat');
  night_rec_set(game.night, 5, 2, GOT_COAT);
  assert.equal(coat_read(game, 5), 1);
  assert.equal(coat_read(game, 6), 0);
});

test('she is saddled when her coat is read and the seed gives her the saddle', () => {
  const [shown, plain] = ids_of(0);
  const game = game_on(SEED);
  for (const id of [shown, plain]) night_rec_set(game.night, id, HAB_SLEEP, GOT_COAT);
  assert.equal(wild_saddled(game, shown), 1);
  assert.equal(wild_saddled(game, plain), 0);
});

test('her coat unread, she is plain whatever the seed gives her and nothing is asked; once read, the answer is kept', () => {
  const [shown] = ids_of(0);
  const game = game_on(SEED);
  assert.equal(wild_saddled(game, shown), 0);
  assert.equal(game.her.looks[shown], LOOKS_UNKNOWN);
  night_rec_set(game.night, shown, HAB_SLEEP, GOT_COAT);
  assert.equal(wild_saddled(game, shown), 1);
  assert.equal(game.her.looks[shown], LOOKS_SADDLE);
});

test('a kept answer stands over the table: a saved plain stays plain, a saved saddle stays', () => {
  const [shown, plain] = ids_of(0);
  const game = game_on(SEED);
  her_looks_put(game.her, shown, LOOKS_PLAIN);
  her_looks_put(game.her, plain, LOOKS_SADDLE);
  assert.equal(wild_marked(game, shown), 0);
  assert.equal(wild_marked(game, plain), 1);
});

test('a seed that is not a start seed gives no saddle and keeps it plain', () => {
  const game = game_on(SEED + 1000);
  const [shown] = ids_of(0);
  assert.equal(wild_marked(game, shown), 0);
  assert.equal(game.her.looks[shown], LOOKS_PLAIN);
});
