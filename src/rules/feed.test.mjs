// Unit tests of rules/feed.mjs: which tiles are in the explorer's sight (the walk view's window, and at night the lamp's three tiles and a half), naming a Loika at first sight, the check button in front of her,
// and fruit from the hand. The cases the night tests already hold (night.test.mjs) are copied here, with the edges the code shows, and the reference's night recordings (parity/replays/night-*) are played
// on the rewrite's core: who is named, who is fed, the fruit in the hand and the word "Offer fruit" are the reference's, press by press. Run: node --test src/rules/feed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sight_has } from './sight.mjs';
import { feed_name_sight, feed_check, feed_offer } from './feed.mjs';
import { creatures_enter } from './creatures.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { press_action } from './press.mjs';
import { names_order } from './loika-names.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_carry, game_light_spend, game_here } from '../state/game.mjs';
import { night_fed_add } from '../state/night.mjs';
import { once_has } from '../state/once.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand, place_hand_level } from '../store/place-hand.test.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { ID_MAX, WINDOW_X, WINDOW_Y, EAT_ACTIONS } from '../data/night.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { PART_FROM, PART_NIGHT, COST_TAKE } from '../data/day.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { EV_FED, CHECK_NONE, CHECK_OFFER, MSG_FED } from '../data/codes.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../input/keys.mjs';
import { json, start_place, start_creatures, start_game, start_walk } from '../../parity/start.mjs';
import { game_cr_add, game_cr_move, game_cr_face, game_cr_held } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const blocked = Uint8Array.from([0, 1]);
function field(w, h) {
  const lv = place_hand_level(place_hand(w, h), blocked);
  lv.veilable.fill(0);
  return lv;
}
// The realm the names come from: every Loika at rank 0, the order of seed 1.
const R = { loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(LOIKA_NAME_COUNT), land: new Uint8Array(MAP_CELLS) };
names_order(1, R.name_order);
// A game standing at (x, y); the realm's names are R's (every Loika at rank 0, so a second one meets the next name).
function game_at(x, y) {
  const g = game_new();
  game_set_pos(g, x, y);
  return g;
}

// -- sight ------------------------------------------------------------------------------------------------

test('sight_has by day: the whole window of the walk view, WINDOW_X across and WINDOW_Y up and down, and not a tile past it', () => {
  const g = game_at(20, 20);
  assert.equal(sight_has(g, 20, 20), 1);
  assert.equal(sight_has(g, 20 + WINDOW_X, 20 + WINDOW_Y), 1);
  assert.equal(sight_has(g, 20 - WINDOW_X, 20 - WINDOW_Y), 1);
  assert.equal(sight_has(g, 20 + WINDOW_X + 1, 20), 0);
  assert.equal(sight_has(g, 20 - WINDOW_X - 1, 20), 0);
  assert.equal(sight_has(g, 20, 20 + WINDOW_Y + 1), 0);
  assert.equal(sight_has(g, 20, 20 - WINDOW_Y - 1), 0);
});

test('sight_has at night: only within the lamp\'s three tiles and a half (dx squared plus dy squared at most 12)', () => {
  const g = game_at(20, 20);
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  assert.equal(sight_has(g, 20, 20), 1);
  assert.equal(sight_has(g, 23, 20), 1);       // 9
  assert.equal(sight_has(g, 20, 17), 1);
  assert.equal(sight_has(g, 23, 21), 1);       // 10
  assert.equal(sight_has(g, 21, 23), 1);       // 1 + 9 = 10
  assert.equal(sight_has(g, 22, 22), 1);       // 8
  assert.equal(sight_has(g, 22, 23), 0);       // 4 + 9 = 13: out
  assert.equal(sight_has(g, 24, 20), 0);       // 16
  assert.equal(sight_has(g, 20 + WINDOW_X, 20), 0);   // inside the day's window, far outside the lamp
});

// -- naming ----------------------------------------------------------------------------------------------

test('feed_name_sight: every Loika in sight is named once, in the list\'s order, with distinct names; one out of sight is not; the walk has met her kind', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 22, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, x: 26, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 10, x: 20 + WINDOW_X + 1, y: 20, drive: 100 }));
  assert.equal(g.trip.met_n, 0);
  feed_name_sight(g, R);
  assert.equal(g.night.named[8], 1);
  assert.equal(g.night.named[9], 1);
  assert.equal(g.night.named[10], 0);
  assert.equal(g.night.met_n, 2);
  assert.deepEqual([g.night.met_id[0], g.night.met_id[1]], [8, 9]);
  assert.notEqual(g.night.name_no[8], g.night.name_no[9]);
  assert.ok(g.night.name_no[8] > 0);
  assert.equal(g.trip.met_n, 1);
  assert.equal(g.trip.met[0], LOIKA_KIND);
  assert.equal(g.pages, 2);   // her first page of the record: one for each
  feed_name_sight(g, R);
  assert.equal(g.night.met_n, 2);
  assert.equal(g.pages, 2);
  game_set_pos(g, 28, 20);    // now the third is in sight
  feed_name_sight(g, R);
  assert.equal(g.night.named[10], 1);
  assert.equal(g.pages, 3);
});

test('feed_name_sight: with no Loika in the place nothing happens, and the kind is not met', () => {
  const g = game_at(20, 20);
  feed_name_sight(g, R);
  assert.equal(g.night.met_n, 0);
  assert.equal(g.trip.met_n, 0);
});

// -- the check button in front of her -------------------------------------------------------------------

test('feed_check: fruit in the hand and a Loika in sight not fed today says offer; no fruit, fed already, or out of sight says nothing', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 21, y: 20, drive: 100 }));
  assert.equal(feed_check(g, 0), CHECK_NONE);          // nothing in the hand
  game_set_carry(g, 1);
  assert.equal(feed_check(g, 0), CHECK_OFFER);
  night_fed_add(g.night, 8);
  assert.equal(feed_check(g, 0), CHECK_NONE);          // fed already today
  const far = game_at(20, 20);
  game_cr_add(far, cr_spec({ id: 8, x: 20 + WINDOW_X + 2, y: 20, drive: 100 }));
  game_set_carry(far, 1);
  assert.equal(feed_check(far, 0), CHECK_NONE);        // not in sight
});

// -- the offer -------------------------------------------------------------------------------------------

test('feed_offer: the fruit leaves his hand, she stands eating EAT_ACTIONS and is fed, a moment, the event and the note are made, and it returns 1 to be paid', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 21, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, x: 24, y: 20, drive: 100 }));
  game_set_carry(g, 1);
  const presses = g.presses;
  const moments = g.moments;
  assert.equal(feed_offer(g, 1), 1);          // the second Loika of the list
  assert.equal(g.carry, 0);
  assert.equal(g.night.fed[9], 1);
  assert.equal(g.night.fed[8], 0);
  assert.equal(g.night.eat[9], EAT_ACTIONS);
  assert.equal(g.night.fed_n, 1);
  assert.equal(g.presses, presses + 1);
  assert.equal(g.moments, moments + 1);
  assert.equal(g.ev_count, 1);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0]], [EV_FED, 9]);
  assert.deepEqual([g.note_kind[g.note_n - 1], g.note_a[g.note_n - 1]], [MSG_FED, 9]);
  assert.equal(g.spent, 0);                   // the caller pays the light
});

test('feed_name_sight notes a Loika in sight as seen here on this turn, her last sighting moving with her; one hiding or out of sight is not noted', () => {
  const g = game_at(20, 20);
  g.cell = 7;
  g.days = 2;
  game_cr_add(g, cr_spec({ id: 8, x: 22, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, x: 24, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 10, x: 20 + WINDOW_X + 1, y: 20, drive: 100 }));
  game_here(g).cr_hide[1] = 1;
  feed_name_sight(g, R);
  assert.deepEqual([g.her.seen_cell[8], g.her.seen_turn[8]], [7, 2]);
  assert.equal(g.her.seen_cell[9], -1, 'a hiding one is named but not seen');
  assert.equal(g.night.named[9], 1);
  assert.equal(g.her.seen_cell[10], -1);
  g.cell = 12;
  g.days = 3;
  feed_name_sight(g, R);
  assert.deepEqual([g.her.seen_cell[8], g.her.seen_turn[8]], [12, 3]);
});

test('feed_offer spends the fruit teaching line\'s flag; naming her, the check and the walk do not', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 21, y: 20, drive: 100 }));
  game_set_carry(g, 1);
  assert.equal(once_has(g.once, ONCE_TEACH_EATS), 0);
  feed_name_sight(g, R);
  feed_check(g, 0);
  assert.equal(once_has(g.once, ONCE_TEACH_EATS), 0);
  feed_offer(g, 0);
  assert.equal(once_has(g.once, ONCE_TEACH_EATS), 1);
  assert.equal(g.once.n, 1, 'nothing else is spent with it');
});

test('the check button end to end: Offer fruit, one press, one COST_TAKE of light, and nothing more to offer her that day', () => {
  const lv = field(40, 40);
  const g = game_at(20, 20);
  game_set_facing(g, DIR_RIGHT);
  game_cr_add(g, cr_spec({ id: 8, x: 21, y: 20, drive: 100 }));
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_OFFER);
  finds_confirm(g, lv);
  assert.equal(g.carry, 0);
  assert.equal(g.spent, COST_TAKE);
  assert.equal(g.night.fed[8], 1);
  game_set_carry(g, 1);
  assert.equal(finds_action(g, lv), CHECK_NONE);
  const spent = g.spent;
  finds_confirm(g, lv);
  assert.equal(g.spent, spent);
  assert.equal(g.carry, 1);                   // the fruit stays in his hand
});

// -- the reference's recordings ----------------------------------------------------------------------------

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const BAKED = new URL('../../baked/places/', import.meta.url).pathname;

// [baked place, replay]: the night recordings that name a Loika and feed her.
const NIGHT_REPLAYS = [['g7-45-41.json', 'night-s1-c29-takeup'], ['g7-36-52.json', 'night-s1-c196-takeup'], ['g7-36-52.json', 'night-s1-c196-two']];

test('every night recording: who is named, who is fed, the fruit in the hand and the word "Offer fruit" are the reference\'s after every press', () => {
  let offered = 0;
  let fed_seen = 0;
  for (const [file, name] of NIGHT_REPLAYS) {
    const { place, walk } = start_place(BAKED + file);
    const { cw, everyone } = start_creatures(place, BAKED + file);
    const doc = json(new URL('../../parity/replays/' + name + '.json', import.meta.url).pathname);
    const lv = level_make(place.grid, walk.blocked);
    lv.cw = cw;
    cw.field_n = 0;
    cw.field.length = 0;
    cw.loika_n = 0;   // the replay's place holds only the Loikas it names
    for (const id of everyone) if (doc.loikas.includes(id)) { cw.loika_id[cw.loika_n] = id; cw.loika_n += 1; }
    const g = start_game(doc);
    start_walk(g, doc, lv);
    creatures_enter(g, lv);
    feed_name_sight(g, R);
    const named = () => { const out = []; for (let id = 0; id < g.night.named.length; id++) if (g.night.named[id]) out.push(String(id)); return out; };
    const fed = () => { const out = []; for (let k = 0; k < g.night.fed_n; k++) out.push(String(g.night.fed_id[k])); return out.sort((a, b) => a - b); };
    assert.deepEqual(named(), doc.start.named, name + ' at the start');
    let habit = doc.start.cr.filter((c) => c.st === 'hab').map((c) => c.id);
    doc.steps.forEach((s, n) => {
      const fed_before = g.night.fed_n;
      // her bedding-down habit holds her still in the reference; habits are a later step's: the creatures' turn leaves her
      for (const id of habit) g.night.eat[id] = 1;
      press_action(g, lv, keys_action(KEYS[s.key]));
      feed_name_sight(g, R);   // a Loika in sight after her step is named, as the walk does after each action
      for (const id of habit) g.night.eat[id] = 0;
      habit = s.cr.filter((c) => c.st === 'hab').map((c) => c.id);
      const at = `${name} press ${n + 1} (${s.key})`;
      assert.deepEqual(named(), s.named, at + ': named');
      assert.deepEqual(fed(), s.fed, at + ': fed');
      assert.equal(g.carry, s.carry === 'fruit' ? 1 : 0, at + ': fruit in the hand');
      if (g.night.fed_n > fed_before) fed_seen += 1;
      const action = finds_action(g, lv);
      if (s.label === 'Offer fruit') { assert.equal(action, CHECK_OFFER, at + ': the reference offers fruit'); offered += 1; }
      else assert.notEqual(action, CHECK_OFFER, at + ': "' + s.label + '"');
      // she stands where the reference has her (her routine's walking is creatures.test.mjs's; a habit is a later step's), as parity/check-core-6.mjs does
      for (const c of s.cr) {
        for (let i = 0; i < game_here(g).cr_n; i++) {
          if (game_here(g).cr_id[i] === c.id) { game_cr_move(g, i, c.x, c.y, 0); game_cr_face(g, i, c.face); game_cr_held(g, i, 0); }
        }
      }
    });
  }
  assert.ok(offered > 0, 'offer presses ' + offered);
  assert.ok(fed_seen > 0, 'feeds ' + fed_seen);
});
