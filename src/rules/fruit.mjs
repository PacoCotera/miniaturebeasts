// Fruit lying on the ground (the reference's putDown and pickUp, index.html f901589 :3005-3011, and the label of patchAction :2877-2894). "Put down the fruit" lays the fruit of the hand on the tile in front with
// put 1 and leaves the hand empty; "Pick up the fruit" takes one from the ground into a free hand; a full hand says "Hands full". A fruit he put down is acted on even under the veil; one that was not put there only
// once its tile is seen. Standing on a fruit with the hand free and nothing in front acts on it too (the reference's standingOn). Each act is one action; the caller pays the light. Writes only through state/;
// the effects go out as events (data/effects.mjs), no rule calls a sound or a drawing.
import { CHECK_PICK, CHECK_FULL, CHECK_VEILED, EV_PUT_FRUIT, EV_TOOK_FRUIT, MSG_TOOK_FRUIT } from '../data/codes.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_set_carry, game_set_msg, game_emit, game_here } from '../state/game.mjs';
import { fruit_add, fruit_remove, fruit_at } from '../state/fruit.mjs';
import { seen_is_seen } from './seen.mjs';
import { FRONT_FRUIT, front_stops } from './front.mjs';

// What the check button is when a fruit lies in front (or, with nothing in front and the hand free, under his feet), or -1 when it is no
// fruit's to say. `front` is the faced tile as front_find filled it; with a fruit under his feet it is turned into that fruit.
export function fruit_check(g, lv, front) {
  const pl = game_here(g);
  // nothing in front, or a stone, cup, mark or tuft (their tiles are walked on, so a fruit may lie under his feet)
  if (!front_stops(front.kind) && !g.carry) {
    const under = fruit_at(pl.fruit, g.x, g.y);
    if (under >= 0) {
      front.kind = FRONT_FRUIT;
      front.slot = under;
      front.x = g.x;
      front.y = g.y;
    }
  }
  if (front.kind !== FRONT_FRUIT) return -1;
  if (pl.fruit.put[front.slot] === 0 && !seen_is_seen(g, lv, front.x, front.y)) return CHECK_VEILED;
  return g.carry ? CHECK_FULL : CHECK_PICK;
}

// "Put down the fruit": the fruit of the hand lies on tile (x, y), the one in front. Returns 1 when it was done (the caller pays the
// light), 0 when the place has no room for one more.
export function fruit_put_down(g, x, y) {
  if (!fruit_add(game_here(g).fruit, x, y, 1)) return 0;
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_carry(g, 0);
  game_emit(g, EV_PUT_FRUIT, x, y);
  return 1;
}

// "Pick up the fruit": the fruit at place `slot` of the list leaves the ground into the free hand.
export function fruit_pick_up(g, slot) {
  const pl = game_here(g);
  const x = pl.fruit.x[slot];
  const y = pl.fruit.y[slot];
  fruit_remove(pl.fruit, slot);
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_carry(g, 1);
  game_set_msg(g, MSG_TOOK_FRUIT, 0, 0);
  game_emit(g, EV_TOOK_FRUIT, x, y);
  return 1;
}
