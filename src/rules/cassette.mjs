// The cassettes of the realm (data/cassette.mjs): one lies at a wild Loika's bed, or at her haunt, once all three of her habits are noted;
// ✓ in front of it opens its card, a second ✓ takes it into one place of the satchel. The set is the platform's (platform/cassettes.mjs);
// what this file keeps is where each one is (state/cassette.mjs). Writes only through state/.
import { CHECK_NONE, CHECK_LOOK_CASSETTE, CHECK_TAKE_CASSETTE, MSG_CASSETTE_FULL, MSG_TOOK_CASSETTE } from '../data/codes.mjs';
import { HAB_SLEEP, HAB_CALM, HAB_SHAKE, REC_NOTED } from '../data/habit.mjs';
import { SATCHEL } from '../data/hold.mjs';
import { CASSETTE_NONE } from '../data/cassette.mjs';
import { game_here, game_events_clear, game_msg_clear, game_count_press, game_set_msg } from '../state/game.mjs';
import { night_rec } from '../state/night.mjs';
import { hold_stack_count } from '../state/hold.mjs';
import { cassette_put, cassette_take, cassette_card_set, cassette_carried, cassette_waits } from '../state/cassette.mjs';
import { haunt_tile, bed_kept } from './bed.mjs';

const HABITS = [HAB_SLEEP, HAB_CALM, HAB_SHAKE];

// Has he noted all three of Loika `id`'s habits (the bar her own pod stands on)?
function habits_noted(game, id) {
  for (const hab of HABITS) if ((night_rec(game.night, id, hab) & REC_NOTED) === 0) return 0;
  return 1;
}

// The tile (y * 256 + x) her cassette lies on in the place he is in: her bed, else the first of her other haunts, when she is in this
// place; else the bed her page keeps in it; -1 when none is known here.
function owner_tile(game, lv, id) {
  const pl = game_here(game);
  let i = 0;   // her place in the creatures of this place, if she is here
  while (i < pl.cr_n && pl.cr_id[i] !== id) i++;
  const tile = i < pl.cr_n ? haunt_tile(lv, pl, i) : -1;
  if (tile >= 0) return tile;
  return game.her.keep_cell[id] === game.cell ? bed_kept(game, id) : -1;
}

// After an action in a place: each cassette that waits, whose owner's three habits are noted and whose tile is known here, comes to lie
// there. One cassette to an owner (the set made it so).
export function cassettes_after_act(game, lv) {
  const cassettes = game.cassette;
  for (let k = 0; k < cassettes.count; k++) {
    if (cassette_waits(cassettes, k) === 0 || habits_noted(game, cassettes.owner[k]) === 0) continue;
    const tile = owner_tile(game, lv, cassettes.owner[k]);
    if (tile >= 0) cassette_put(cassettes, k, game.cell, tile & 255, tile >> 8);
  }
}

// What the check button is with cassette `k` in front: "Look at it", and "Take it" once its card is open.
export function cassettes_check(game, k) {
  if (k < 0) return CHECK_NONE;
  return game.cassette.card === k ? CHECK_TAKE_CASSETTE : CHECK_LOOK_CASSETTE;
}

// The card is shut (any other key, or back).
export function cassettes_card_close(game) {
  cassette_card_set(game.cassette, CASSETTE_NONE);
}

// The check button pressed on cassette `k`: the first press opens its card and spends nothing; the second takes it, one action. The
// satchel with no place left says so and the cassette stays where it lies. Returns 1 when a turn was spent, else 0.
export function cassettes_confirm(game, k) {
  const cassettes = game.cassette;
  game_events_clear(game);
  game_msg_clear(game);
  if (k < 0) return 0;
  if (cassettes.card !== k) {
    cassette_card_set(cassettes, k);
    return 0;
  }
  cassette_card_set(cassettes, CASSETTE_NONE);
  if (hold_stack_count(game.hold) + cassette_carried(cassettes) >= SATCHEL) {
    game_set_msg(game, MSG_CASSETTE_FULL, k, 0);
    return 0;
  }
  game_count_press(game);
  cassette_take(cassettes, k);
  game_set_msg(game, MSG_TOOK_CASSETTE, k, 0);
  return 1;
}
