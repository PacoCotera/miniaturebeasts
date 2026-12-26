// The place's turn: what the world does after an act that spent light. One module because two callers need it: the press turns the place
// once after an action that spent light, and a wait (rules/wait.mjs) turns it once a light, so a hold of ten waits turns it ten times.
import { day_part } from '../state/night.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { game_turn_mark } from '../state/game.mjs';
import { cups_fog } from './cups.mjs';
import { rain_lull_act } from './rain-lull.mjs';
import { stones_act } from './stones.mjs';
import { creatures_tick } from './creatures.mjs';
import { feed_name_sight } from './feed.mjs';
import { day_night_close } from './day.mjs';
import {
  night_sleep_clear, night_shake_clear, night_calmed_clear, night_noted_clear, night_read_clear, night_calm_clear,
} from '../state/night.mjs';
import { dark_check } from './dark.mjs';
import { strike_land_place, strike_draw_place, strike_roll } from './strike.mjs';

// The day and the part of day before the act: the turn reads "the day turned" and "this act crossed into night" from them.
export function act_mark(game, mark) {
  mark.days = game.days;
  mark.part = day_part(game.spent);
}

// An act that spent light turns the place's world, in the reference's order (patchTick, then the end of advance): a warned strike that
// is due lands, the creatures turn, a new warned strike may be drawn, the stray is rolled for the next action, the Probe goes dark, and
// last the clock: crossing into night closes the sleepers.
// step: what his action was, for the creatures (rules/ease.mjs, rules/notice.mjs): his step and its gait, his Call's reach, a wait.
// places: the places he may walk to (null: the one place alone).
// The turn is written on the game (game.turn_acts) so an act that already turned the place is not turned again by the press.
export function act_turn(game, lv, places, step, mark) {
  game_turn_mark(game);
  const day_turned = game.days !== mark.days ? 1 : 0;
  if (lv.ground !== GROUND_CAVE) rain_lull_act(game);   // patchTick :3363, the first thing it does in a place under the sky
  // (the reference's fog is never in a cave) patchTick :3366: under the fog bank the cups emptied three actions ago or more fill again,
  // before the strike and the creatures (the count and the bank are set by day_spend already)
  if (lv.ground !== GROUND_CAVE) cups_fog(game, lv);
  step.strike = strike_land_place(game, lv);
  if (lv.cw) {
    // one already in sight is named before her step, so a line of it uses her name
    if (places !== null) feed_name_sight(game, places.realm);
    creatures_tick(game, lv, day_turned, step);
    if (places !== null) feed_name_sight(game, places.realm);   // a Loika in sight after her step is named
  }
  // the day's records are the old day's while the creatures turn (the reference replaces S.day after patchTick): a Loika who slept does
  // not start again in the night that ends, and her prints are read again
  if (day_turned === 1) {
    night_sleep_clear(game.night);
    night_shake_clear(game.night);
    night_calmed_clear(game.night);
    night_noted_clear(game.night);
    night_read_clear(game.night);
    night_calm_clear(game.night);
  }
  // patchTick :3389: after the creatures, the partner and the habits, a warm stone near him has its ring seen this turn
  stones_act(game, lv);
  strike_draw_place(game, lv);
  strike_roll(game, 1);
  dark_check(game, lv, 0);   // no plates left at the end of the action: the Probe goes dark where he stands
  day_night_close(game, lv, mark.part);
}
