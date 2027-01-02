// Unit tests of rules/feed.mjs: which tiles are in the explorer's sight (the walk view's window, and at night the lamp's three tiles and a half), naming a Loika at first sight, the check button in front of her,
// and fruit from the hand. The cases the night tests already hold (night.test.mjs) are copied here, with the edges the code shows, and the reference's night recordings (parity/replays/night-*) are played
// on the rewrite's core: who is named, who is fed, the fruit in the hand and the word "Offer fruit" are the reference's, press by press. Run: node --test src/rules/feed.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { feed_name_sight, feed_offer } from './feed.mjs';
import { spawn_enter } from './spawn.mjs';
import { finds_action, finds_confirm } from './finds.mjs';
import { press_action } from './press.mjs';
import { names_order } from './loika-names.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_carry, game_light_spend, game_here } from '../state/game.mjs';
import { night_fed_add } from '../state/night.mjs';
import { once_has } from '../state/once.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { LOIKA_NAME_COUNT, TUIKIS_NAMES, loika_name_of } from '../data/loika-names.mjs';
import { SP_N } from '../data/species.mjs';
import { ID_MAX, WINDOW_X, WINDOW_Y, EAT_ACTIONS, EARNED_FED } from '../data/night.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { BOOK_KIND, BOOK_MET } from '../data/log.mjs';
import { PART_FROM, PART_NIGHT, COST_TAKE } from '../data/day.mjs';
import { DIR_RIGHT } from '../data/walk.mjs';
import { EV_FED, CHECK_KEEP, CHECK_OFFER, MSG_FED } from '../data/codes.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../input/keys.mjs';
import { json, start_place, start_creatures, start_game, start_walk } from '../../parity/start.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { game_cr_move, game_cr_face, game_cr_held } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const blocked = Uint8Array.from([0, 1]);
function field(w, h) {
  const lv = level_make(place_hand(w, h), blocked);
  lv.veilable.fill(0);
  return lv;
}
// The realm the names come from: every Loika at rank 0, the order of seed 1.
const R = { loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(SP_N * LOIKA_NAME_COUNT), land: new Uint8Array(MAP_CELLS) };
names_order(1, R.name_order);
// A game standing at (x, y); the realm's names are R's (every Loika at rank 0, so a second one meets the next name).
function game_at(x, y) {
  const g = game_new();
  game_set_pos(g, x, y);
  return g;
}

// -- sight ------------------------------------------------------------------------------------------------

test('on the screen: the window of the walk view, WINDOW_X across and WINDOW_Y up and down; by day all of the place is in sight', () => {
  const g = game_at(20, 20);
  assert.equal(sight_on_screen(g, 20, 20), 1);
  assert.equal(sight_on_screen(g, 20 + WINDOW_X, 20 + WINDOW_Y), 1);
  assert.equal(sight_on_screen(g, 20 - WINDOW_X, 20 - WINDOW_Y), 1);
  assert.equal(sight_on_screen(g, 20 + WINDOW_X + 1, 20), 0);
  assert.equal(sight_on_screen(g, 20 - WINDOW_X - 1, 20), 0);
  assert.equal(sight_on_screen(g, 20, 20 + WINDOW_Y + 1), 0);
  assert.equal(sight_on_screen(g, 20, 20 - WINDOW_Y - 1), 0);
  assert.equal(sight_reaches(g, 20 + WINDOW_X + 1, 20 - WINDOW_Y - 1), 1);   // by day the far corner is in sight, though off the screen
});

test('in sight at night: only within the lamp\'s three tiles and a half (dx squared plus dy squared at most 12)', () => {
  const g = game_at(20, 20);
  game_light_spend(g, PART_FROM[PART_NIGHT]);
  assert.equal(sight_reaches(g, 20, 20), 1);
  assert.equal(sight_reaches(g, 23, 20), 1);       // 9
  assert.equal(sight_reaches(g, 20, 17), 1);
  assert.equal(sight_reaches(g, 23, 21), 1);       // 10
  assert.equal(sight_reaches(g, 21, 23), 1);       // 1 + 9 = 10
  assert.equal(sight_reaches(g, 22, 22), 1);       // 8
  assert.equal(sight_reaches(g, 22, 23), 0);       // 4 + 9 = 13: out
  assert.equal(sight_reaches(g, 24, 20), 0);       // 16
  assert.equal(sight_reaches(g, 20 + WINDOW_X, 20), 0);   // inside the day's window, far outside the lamp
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
  assert.equal(game_here(g).kinds, 1 << LOIKA_KIND, 'the place keeps the kind seen in it');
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
  assert.equal(game_here(g).kinds, 0);
});

test('feed_name_sight: the first of a kind with no names on a walk is a row of the Log naming its kind, once, and names nobody', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, sp: 3, x: 22, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, sp: 3, x: 23, y: 20, drive: 100 }));
  feed_name_sight(g, R);
  feed_name_sight(g, R);
  assert.equal(g.night.met_n, 0);
  assert.equal(g.book.count, 1);
  assert.deepEqual([g.book.kind[0], g.book.who[0]], [BOOK_KIND, 3]);
});

test('feed_name_sight: a Tuikis takes a Tuikis name and one Log row; no page counted, her sighting kept once named, no kind row', () => {
  const g = game_at(20, 20);
  g.cell = 7;
  game_cr_add(g, cr_spec({ id: 8, sp: 1, x: 22, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, sp: 1, x: 23, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 10, sp: 1, x: 24, y: 20, drive: 100 }));
  game_here(g).cr_hide[2] = 1;
  game_here(g).seen.fill(0xffffffff);
  feed_name_sight(g, R);
  feed_name_sight(g, R);
  assert.equal(g.night.met_n, 2);
  assert.equal(g.night.named[10], 0, 'a hiding one is not named');
  assert.ok(TUIKIS_NAMES.includes(loika_name_of(g.night.name_no[8])));
  assert.ok(TUIKIS_NAMES.includes(loika_name_of(g.night.name_no[9])));
  assert.notEqual(g.night.name_no[8], g.night.name_no[9]);
  assert.equal(g.pages, 0);
  assert.equal(g.her.seen_cell[8], 7);
  assert.equal(g.book.count, 1, 'a herd of one kind in a place writes one row, the first one named');
  assert.deepEqual([g.book.kind[0], g.book.who[0]], [BOOK_MET, 8]);
});

test('feed_name_sight: a Tuikis under the veil is not named until her tile is seen; a Loika is named as before', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 22, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, sp: 1, x: 23, y: 20, drive: 100 }));
  feed_name_sight(g, R);
  assert.equal(g.night.named[8], 1, 'the Loika is named whatever the veil');
  assert.equal(g.night.named[9], 0, 'the Tuikis under the veil is not');
  game_here(g).seen[20] = 1 << 23;
  feed_name_sight(g, R);
  assert.equal(g.night.named[9], 1);
});

test('feed_name_sight: an Untuva under the veil is not named and keeps no sighting; named once her tile is seen, she does', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 9, sp: 2, x: 23, y: 20, drive: 100 }));
  feed_name_sight(g, R);
  assert.equal(g.night.named[9], 0);
  assert.equal(g.her.seen_cell[9], -1, 'unnamed: no sighting');
  game_here(g).seen[20] = 1 << 23;
  feed_name_sight(g, R);
  assert.equal(g.night.named[9], 1);
  assert.equal(g.her.seen_cell[9], g.cell, 'named: her sighting is kept');
});

test('feed_name_sight: a Tuikis and a Loika are named from their own tables, and a Loika is as before', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 22, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, sp: 1, x: 23, y: 20, drive: 100 }));
  game_here(g).seen.fill(0xffffffff);
  feed_name_sight(g, R);
  assert.equal(g.night.name_no[8] >> 8, 0);
  assert.equal(g.night.name_no[9] >> 8, 1);
  assert.equal(g.pages, 1, 'only the Loika counts a page');
  assert.equal(g.her.seen_cell[8], g.cell);
});

// -- the offer -------------------------------------------------------------------------------------------

test('feed_offer: the fruit leaves his hand, she stands eating EAT_ACTIONS and is fed, a moment, the event and the note are made, and it returns 1 to be paid', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 21, y: 20, drive: 100 }));
  game_cr_add(g, cr_spec({ id: 9, x: 24, y: 20, drive: 100 }));
  game_set_carry(g, 1);
  const presses = g.presses;
  const moments = g.moments;
  assert.equal(feed_offer(g, field(40, 40), 1), 1);          // the second Loika of the list
  assert.equal(g.carry, 0);
  assert.equal(g.night.fed[9], 1);
  assert.equal(g.night.fed[8], 0);
  assert.deepEqual([g.night.earned[9], g.night.earned[8]], [EARNED_FED, 0], 'fed by hand is kept for good');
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

test('feed_name_sight drops the tile of a sighting that is in sight with nobody on it (internal issue 201); one out of sight keeps it', () => {
  const g = game_at(20, 20);
  g.cell = 7;
  g.days = 2;
  game_cr_add(g, cr_spec({ id: 8, x: 22, y: 20, drive: 100 }));
  feed_name_sight(g, R);
  assert.equal(g.her.seen_tile[8], 20 * 256 + 22);
  game_cr_move(g, 0, 22 + WINDOW_X + 1, 20);   // she walks out of sight; the tile she stood on is in sight and empty
  feed_name_sight(g, R);
  assert.deepEqual([g.her.seen_tile[8], g.her.seen_cell[8], g.her.seen_turn[8]], [-1, 7, 2], 'the tile goes, the turn and the cell stay');
  game_set_pos(g, 20 + WINDOW_X + 6, 20);   // he walks on: a tile he cannot see is still where she was last seen
  g.her.seen_tile[9] = 20 * 256 + 20;
  g.her.seen_cell[9] = 7;
  feed_name_sight(g, R);
  assert.equal(g.her.seen_tile[9], 20 * 256 + 20);
});

test('feed_offer spends the fruit teaching line\'s flag; naming her, the check and the walk do not', () => {
  const g = game_at(20, 20);
  game_cr_add(g, cr_spec({ id: 8, x: 21, y: 20, drive: 100 }));
  game_set_carry(g, 1);
  assert.equal(once_has(g.once, ONCE_TEACH_EATS), 0);
  feed_name_sight(g, R);
  assert.equal(once_has(g.once, ONCE_TEACH_EATS), 0);
  feed_offer(g, field(40, 40), 0);
  assert.equal(once_has(g.once, ONCE_TEACH_EATS), 1);
  assert.equal(g.once.count, 1, 'nothing else is spent with it');
});

test("the check button end to end: Offer fruit, one COST_TAKE of light; fed today the button keeps still", () => {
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
  assert.equal(finds_action(g, lv), CHECK_KEEP);   // fed today: nothing to offer, the button keeps still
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
    const lv = level_make(place, walk.blocked);
    lv.cw = cw;
    cw.field_n = 0;
    cw.field.length = 0;
    cw.loika_n = 0;   // the replay's place holds only the Loikas it names
    for (const id of everyone) if (doc.loikas.includes(id)) { cw.loika_id[cw.loika_n] = id; cw.loika_n += 1; }
    const g = start_game(doc);
    start_walk(g, doc, lv);
    spawn_enter(g, lv);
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
      g.her.keep_k.fill(0);    // the reference knows no bed: her pod lies where she stands (the rewrite's fallback with no bed on her page)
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
