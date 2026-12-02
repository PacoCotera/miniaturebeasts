// What the game keeps of each place, in one record a place: g.place[cell] (state/game.mjs), one more than there are cells, the last for "no place" (before a place is entered).
// Every per-place fact lives here and nowhere else; the rules read the place the explorer stands in through game_here(g), which is g.place[g.slot]. A place's slot is its realm cell,
// so the save (by cell) and the game agree. The writers are named beside the fields in state/game.mjs, state/hold.mjs (slabs, pods) and state/restore.mjs (a record taken up).
import { FEAT_MAX, PLACE_MAX_H } from '../data/walk.mjs';
import { CR_MAX, SLOT_N } from '../data/creatures.mjs';
import { slab_new, podw_new } from './hold.mjs';
import { fruit_new } from './fruit.mjs';
import { piece_new } from './pieces.mjs';

export function place_new() {
  return {
    entered: 0,                          // writer: game_set_entered. 1 once he has been in the place (the first time is named in the message box).
    walked: 0,                           // writer: game_set_walked. 1 once most of the place's walkable ground is seen ("explored").
    calls: 0,                            // writer: game_count_call. How many Calls were made in the place (the reference's callsAt): the check button's lead after a Call reads it.
    turned: 0,                          // writer: game_place_turned. The days that had passed when the place was last turned (bushes bear again, pods open): behind g.days while he was away.
    seen: new Uint32Array(PLACE_MAX_H),  // writer: game_seen_lift, game_cell_lift. One bit a tile, row y bit x: lifted by a walk or a Call. A tile with no bit is under the veil.
    bare: new Uint8Array(FEAT_MAX),      // writer: game_set_bare. 1 where the bush of that place in the level's list has no fruit left.
    slab: slab_new(),                    // what has become of each slab (state/hold.mjs)
    pod: podw_new(),                     // the pods lying in the place (state/hold.mjs)
    fruit: fruit_new(),                  // the fruit lying on the ground of the place (state/fruit.mjs)
    piece: piece_new(),                  // what the place keeps of its stones, dew cups, strike marks and tufts (state/pieces.mjs)
    cr_made: 0,                      // writer: game_cr_made. 1 once the place's wild Loikas have been made (the first time he is in it).
    cr_n: 0,                             // writer: game_cr_add, game_cr_clear, game_cr_remove. How many Loikas the place holds.
    cr_id: new Int16Array(CR_MAX),       // writer: game_cr_add. The realm's id of each.
    cr_x: new Uint8Array(CR_MAX),        // writer: game_cr_add, game_cr_move
    cr_y: new Uint8Array(CR_MAX),        // writer: game_cr_add, game_cr_move
    cr_px: new Int16Array(CR_MAX),       // writer: game_cr_add, game_cr_move. The tile she left last (-1 none): a sidestep never goes back onto it.
    cr_py: new Int16Array(CR_MAX),
    cr_face: new Int8Array(CR_MAX),      // writer: game_cr_add, game_cr_move, game_cr_face. -1 left, 1 right.
    cr_held: new Uint8Array(CR_MAX),     // writer: game_cr_move, game_cr_held. Waits behind another creature in a row.
    cr_go_part: new Int8Array(CR_MAX),   // writer: game_cr_go. The part of day her target was made for (-1 none).
    cr_go_tile: new Int16Array(CR_MAX),  // writer: game_cr_go. Her target tile, y * TILE_KEY + x (-1 none).
    cr_wary: new Uint8Array(CR_MAX),     // writer: game_cr_add. Her doings in whole percent.
    cr_drive: new Uint8Array(CR_MAX),
    cr_late: new Uint8Array(CR_MAX),
    cr_hs: new Int16Array(CR_MAX * SLOT_N),   // writer: game_cr_add, game_cr_haunts. Her four haunts as places in the place's site list.
    cr_live: 0,                          // writer: game_cr_token, game_cr_made. 1 while the creatures listed are a save's list not yet taken up by the place's first entry (their doings and haunts are not drawn yet).
    cr_st: new Uint8Array(CR_MAX),       // writer: game_cr_add, game_cr_token. What she is doing (data/creatures.mjs ST_*): kept from a save, read by step 5's ways.
    cr_t: new Int16Array(CR_MAX),        // writer: game_cr_add, game_cr_token. Her timer.
    cr_hide: new Uint8Array(CR_MAX),     // writer: game_cr_add, game_cr_token. Not 0 while she is hiding: she is not on her tile for a step.
    cr_gone: new Uint8Array(CR_MAX),     // writer: game_cr_add, game_cr_token. 1 while she is gone (bolted from her routine).
  };
}
