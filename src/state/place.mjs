// What the game keeps of each place, in one record a place: game.place[cell] (state/game.mjs), one more than there are cells, the last for
// "no place" (before a place is entered). Every per-place fact lives here and nowhere else; the rules read the place the explorer stands in
// through game_here(game), which is game.place[game.slot]. A place's slot is its realm cell, so the save (by cell) and the game agree.
// The writers are named beside the fields in state/game.mjs, state/hold.mjs (slabs, pods), state/creature.mjs, state/fruit.mjs,
// state/pieces.mjs and state/restore.mjs (a record taken up).
import { FEAT_MAX, PLACE_MAX_H } from '../data/walk.mjs';
import { creature_new } from './creature.mjs';
import { slab_new, podw_new } from './hold.mjs';
import { fruit_new } from './fruit.mjs';
import { piece_new } from './pieces.mjs';

export function place_new() {
  return {
    // writer: game_set_entered. 1 once he has been in the place (the first time is named in the message box).
    entered: 0,
    exp_in: 0,                           // writer: game_set_exp_in, game_exp_in_clear. 1 once he has entered it on this expedition.
    last_in: 0,                          // writer: game_last_in_take. 1 if he had entered it when the last night passed or walk ended.
    paid: 0,                             // writer: state/paid.mjs game_set_paid. 1 once its landmark has paid (format 56); never cleared.
    walked: 0,                          // writer: game_set_walked. 1 once most of the place's walkable ground is seen ("explored").
    // writer: game_count_call. How many Calls were made in the place (the reference's callsAt): the check button's
    // lead after a Call reads it.
    calls: 0,
    // writer: game_rain_on_put, game_rain_on_clear. 1 if it was raining in the place at his last action in it on this expedition (the
    // reference's live.rainOn): the place says "The rain eases for a moment" when the storm's lull comes and this is 1.
    rain_on: 0,
    // writer: game_place_turned. The days that had passed when the place was last turned (bushes bear again, pods open):
    // behind g.days while he was away.
    turned: 0,
    // writer: game_seen_lift, game_cell_lift. One bit a tile, row y bit x: lifted by a walk or a Call. A tile with
    // no bit is under the veil.
    seen: new Uint32Array(PLACE_MAX_H),
    // writer: game_sweep_put. What the Probe's sweep read in the place, and the world turn of that reading: the kinds it read tracks of
    // (one bit a kind number) and a slow beat and a charged stone (SWEEP_* bits). The turn is 0 when it read nothing.
    tracks: 0,
    signs: 0,
    sweep_turn: 0,
    kinds: 0,                            // writer: game_kinds_put. The kinds seen in the place, one bit a kind number; never cleared
    // writer: game_seen_day_put (game_cell_lift and game_set_entered call it). The world turn a tile of the place was last lifted or he
    // was last in it; -1 for never.
    seen_day: -1,
    fruit_known: 0,                      // writer: game_fruit_known_put. The fruit he has seen in the place and not taken, a count.
    // writer: game_trod_put, game_trod_clear. One bit a tile, row y bit x, as seen is: where he stepped on this expedition.
    trod: new Uint32Array(PLACE_MAX_H),
    bare: new Uint8Array(FEAT_MAX),     // writer: game_set_bare. 1 where the bush of that place in the level's list has no fruit left.
    // writer: state/partner.mjs. Where her partner stands in the place and whether she stays there: -1 for no tile (she is at his heel from
    // his next step); the save keeps both (format 47).
    pt_x: -1,
    pt_y: -1,
    pt_stay: 0,
    slab: slab_new(),                    // what has become of each slab (state/hold.mjs)
    pod: podw_new(),                     // the pods lying in the place (state/hold.mjs)
    fruit: fruit_new(),                  // the fruit lying on the ground of the place (state/fruit.mjs)
    piece: piece_new(),                  // what the place keeps of its stones, dew cups, strike marks and tufts (state/pieces.mjs)
    ...creature_new(),                   // the wild Loikas of the place, cr_*: their fields are named in state/creature.mjs
  };
}
