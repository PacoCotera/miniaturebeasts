// The map's target (docs/map.md): one place he has chosen to go to, or one named Loika he is finding (the place she was last seen in). The
// check button on the map sets it on the place under the cursor or on the Loika the finder is on, and again clears it; arriving in the
// place clears it; the end of an expedition clears it, and a set-out keeps the one set at home. The trail to a haunt in his own place
// (Follow on the empty haunt card) is the same target in the place: it clears on coming to the haunt, on leaving the place and at the
// end. The way to it and its price are the map's own query (state/map-way.mjs), and nothing in this file spends any light.
import { game_set_target, game_set_target_who } from '../state/game.mjs';
import { haunt_follow_put } from '../state/haunt.mjs';
import { PRINT_NEAR } from '../data/prints.mjs';
import { cheb } from './cheb.mjs';
import { target_place } from '../state/map-target.mjs';
import { once_spend } from '../state/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_WAY, TILE_TARGET } from '../data/probe-tiles.mjs';

// A target is set: its corner marks and the way to it join the Probe's signs (the map draws both).
function target_met(game) {
  once_spend(game.once, once_met(TILE_TARGET));
  once_spend(game.once, once_met(TILE_WAY));
}

// The check button on the map: the place at `cell` becomes the target, or stops being it when it is. His own place is not one, and the
// button there clears the target: on the target's own card it is Go there (rules/go-there.mjs) where that is offered.
export function target_toggle(game, cell) {
  if (cell === game.cell) { game_set_target(game, -1); return; }
  game_set_target(game, cell === game.target ? -1 : cell);
  if (game.target >= 0) target_met(game);
}

// "Way back", the map's Case key: the flag's place, where the expedition set out, is the target, and again clears it. It is the check
// button's toggle with the flag as the place, so the band, the way and the cue are the target's as for any place. From the flag itself
// it does nothing, as the toggle does for his own place.
export function target_way_back(game) {
  target_toggle(game, game.start_cell);
}

// The check button on the map with the finder on Loika `id`: she becomes the target, or stops being it when she is. A Loika last seen in
// his own place is not one.
export function target_toggle_who(game, id) {
  if (game.her.seen_cell[id] === game.cell) return;
  if (game.target_who === id) game_set_target(game, -1); else { game_set_target_who(game, id); target_met(game); }
}

// Dusk on a fed day: with no target set, Loika `id` (fed today) becomes the target, so the band points him to her bed and then her pod.
// A Loika in his own place is not one, as with the finder.
export function target_at_dusk(game, id) {
  if (game.target >= 0 || game.target_who >= 0) return;
  target_toggle_who(game, id);
}

// He has come into a place: the target clears when it is this one.
export function target_arrive(game) {
  if (game.cell === target_place(game)) game_set_target(game, -1);
  haunt_follow_put(game.haunt, -1, -1);   // the trail led to a haunt of the place he left
}

// The trail to a haunt (the empty haunt card's Follow, docs/map.md) clears when he has come to it, as near as he reads prints from.
export function target_follow_arrive(game) {
  const trail = game.haunt;
  if (trail.follow_x >= 0 && cheb(game.x, game.y, trail.follow_x, trail.follow_y) <= PRINT_NEAR) haunt_follow_put(trail, -1, -1);
}

// The expedition ended: he is home, and the next target is chosen there or out on the next walk.
export function target_clear(game) {
  game_set_target(game, -1);
  haunt_follow_put(game.haunt, -1, -1);
}
