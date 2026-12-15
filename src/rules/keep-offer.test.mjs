// Unit tests of the offer's hold (rules/keep.mjs keep_offer): fruit in the hand, facing a creature who is not at ease. He keeps still, no
// note, until she is at ease, then she takes the fruit; her stay does not count while it runs. Made-up open places.
// Run: node --test src/rules/keep-offer.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { keep_offer, keep_still } from './keep.mjs';
import { check_label } from './check-her.mjs';
import { front_new, FRONT_LOIKA } from './front.mjs';
import { game_new, game_here, game_set_pos, game_set_cell, game_light_spend, game_notes_reset, game_set_carry } from '../state/game.mjs';
import { night_met_add } from '../state/night.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { sites_new } from '../state/sites.mjs';
import { game_cr_ease_set } from '../state/creature-routine.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, RT_MORNING } from '../data/creatures.mjs';
import { EASE_UP, EASE_WATCH, KEEP_EASE } from '../data/ease.mjs';
import { CHECK_OFFER, CHECK_OFFER_HOLD, CHECK_KEEP, CHECK_NONE, MSG_KEPT, MSG_FED } from '../data/codes.mjs';
import { game_cr_add, game_cr_haunts } from '../state/creature.mjs';
import { game_cr_go } from '../state/creature-turn.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';

const blocked = Uint8Array.from([0, 1]);
const ID = 8;

// A named Loika of a known kind at her bed (5, 5), the explorer beside her at (4, 5) with fruit in the hand, her ease `ease`.
function scene(ease) {
  const game = game_new();
  game_set_cell(game, 3 * MAP_W + 8, 0);
  game_set_pos(game, 4, 5);
  game_light_spend(game, 100);
  game_set_carry(game, 1);
  const i = game_cr_add(game, cr_spec({ id: ID, x: 5, y: 5, wary: 50, drive: 60 }));
  for (let slot = 0; slot < SLOT_N; slot++) game_cr_haunts(game, i, slot, slot === SLOT_BED ? 0 : NO_SITE);
  game_cr_go(game, i, RT_MORNING, 5 * TILE_KEY + 5);
  game_cr_ease_set(game, i, ease, 0);
  night_met_add(game.night, ID, 1);
  dock_known_add(game.dock, game_here(game).cr_sp[i]);
  const lv = level_make(place_hand(20, 16), blocked);
  lv.veilable.fill(0);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(20 * 16),
    scratch: new Int16Array(20 * 16), loika_n: 0, loika_id: new Int16Array(12),
  };
  game_notes_reset(game);
  return { game, lv, i };
}
const kinds = (game) => Array.from(game.note_kind.subarray(0, game.note_n));

test('the label: Offer fruit at once when she grazes with stay left, the offer\'s hold (the same words) when she is not at ease', () => {
  for (const [ease, want] of [[0, CHECK_OFFER], [EASE_UP, CHECK_OFFER_HOLD], [EASE_WATCH, CHECK_OFFER_HOLD]]) {
    const s = scene(ease);
    const front = front_new();
    front.kind = FRONT_LOIKA;
    front.slot = s.i;
    s.game.her.follow = game_here(s.game).cr_id[s.i];   // the line's Loika: the offer's hold is hers
    assert.equal(check_label(s.game, s.lv, front, CHECK_NONE), want, 'ease ' + ease);
    s.game.her.follow = game_here(s.game).cr_id[s.i] + 1;   // another's: an unfed one in front is offered the fruit all the same
    assert.equal(check_label(s.game, s.lv, front, CHECK_NONE), want, 'not the line\'s, ease ' + ease);
  }
});

test('the offer to one who is not the line\'s: the press is hers, the fruit is given when she takes it, and the line is hers', () => {
  const s = scene(EASE_UP);
  s.game.her.follow = ID + 1;
  keep_offer(s.game, s.lv, null, s.i);
  assert.equal(s.game.carry, 0, 'she took it');
  assert.equal(s.game.her.follow, ID, 'the line is hers');
});

test('ears up: he keeps still until she is at ease, then she takes the fruit from his hand', () => {
  const s = scene(EASE_UP);
  keep_offer(s.game, s.lv, null, s.i);
  assert.equal(game_here(s.game).cr_ease[s.i], 0);
  assert.equal(s.game.carry, 0);
  assert.equal(s.game.spent, 100 + 2 + 1);   // two quiet lights lower ears up to grazing, one more for the offer
  assert.equal(s.game.presses, 1);
  assert.equal(kinds(s.game).includes(MSG_FED), true);
  assert.equal(s.game.note_a[kinds(s.game).indexOf(MSG_KEPT)], KEEP_EASE);   // the hold said its ease changed
});

test('watching: the hold repeats while each ends "ease" until she grazes', () => {
  const s = scene(EASE_WATCH);
  keep_offer(s.game, s.lv, null, s.i);
  assert.equal(game_here(s.game).cr_ease[s.i], 0);
  assert.equal(s.game.carry, 0);
  assert.equal(s.game.spent, 100 + 3 + 2 + 1);   // three quiet lights to ears up, two more to grazing, then the offer
});

test('her stay does not count while he offers: beside her the plain hold runs her stay out, the offer\'s does not', () => {
  const plain = scene(0);
  game_set_carry(plain.game, 0);
  keep_still(plain.game, plain.lv, null, plain.i);
  assert.notEqual(game_here(plain.game).cr_ease[plain.i], 0);   // the stay ran out: she looked up
  const offered = scene(EASE_UP);
  keep_offer(offered.game, offered.lv, null, offered.i);
  assert.equal(offered.game.carry, 0);   // she settled and took it: her stay never ran out
});
