// A made-up open place and the creatures in it, for the tests of what a wild creature does when he walks, calls or a strike lands: a file of
// exports with no test in it (as store/place-hand.test.mjs). scene(w, h) is open ground of w x h tiles with him at the middle of the
// left edge; wild(scene, fields) puts a creature on it; step_of(...) is what his action was, as rules/creatures.mjs reads it.
import { game_new, game_set_pos, game_set_cell, game_set_phase, game_here } from '../state/game.mjs';
import { dock_mibi_add } from '../state/dock.mjs';
import { game_set_partner } from '../state/partner.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { sites_new } from '../state/sites.mjs';
import { level_make } from '../store/level.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { GAIT_CREEP, GAIT_WALK } from '../data/ease.mjs';

export { GAIT_CREEP, GAIT_WALK };

export function scene(w, h) {
  return scene_of(place_hand(w, h));
}

// The same for a place made by hand and given its pieces first (place_hand_piece).
export function scene_of(place) {
  const w = place.width;
  const h = place.height;
  const lv = level_make(place, Uint8Array.from([0, 1]));
  lv.veilable.fill(1);
  lv.cw = {
    seed: 1, sites: sites_new(), field_n: 0, field_key: new Int16Array(40), field: [], shut: new Uint8Array(w * h),
    scratch: new Int16Array(w * h), loika_n: 0, loika_id: new Int16Array(12),
  };
  const g = game_new();
  game_set_cell(g, 40, 40);
  game_set_pos(g, 2, (h / 2) | 0);
  return { g, lv, pl: game_here(g) };
}

// A creature of kind `sp` with the fields named (id, x, y, bold, st, t...), standing in the scene; returns its place in the list.
export function wild(s, fields) {
  return game_cr_add(s.g, cr_spec(fields));
}

// What his action was: a step (gait GAIT_WALK or GAIT_CREEP), or not a step at all (gait ignored); `extra` adds a strike tile, the Call's
// reach or a wait.
export function step_of(moved, gait, extra = {}) {
  return { moved, gait, px: 0, py: 0, turned: 0, strike: -1, reach: 0, waiting: 0, ...extra };
}

// A grown partner of kind `sp` at his heel in the scene (the record the rules ask: the first mibi of the dock, in a place).
export function with_partner(s, sp) {
  dock_mibi_add(s.g.dock, 1, sp, 0);
  game_set_partner(s.g, 0);
  game_set_phase(s.g, PHASE_PLACE);
}

// A 24 x 14 place with a drop of four columns (10 to 13): raised ground on rows 0 to 5, rock on rows 6 to 8, the foot on row 9, the lip
// on row 5. The fixture's kind 1 is a wall. He stands at (1, 12), far off.
export const DROP_W = 24;
export const DROP_COLS = [10, 11, 12, 13];
export function drop_scene() {
  const p = place_hand(DROP_W, 14);
  p.clear.fill(1);
  for (let y = 0; y < 6; y++) for (const x of DROP_COLS) p.raised[y * DROP_W + x] = 1;
  for (let y = 6; y < 9; y++) for (const x of DROP_COLS) p.steep[y * DROP_W + x] = 1;
  const s = scene_of(p);
  for (let y = 6; y < 9; y++) for (const x of DROP_COLS) s.lv.grid.tiles[y * DROP_W + x] = 1;
  game_set_pos(s.g, 1, 12);
  return s;
}
