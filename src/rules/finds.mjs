// The find of step 1c: the fruit of a bush. What the check button does with the tile in front (a query the bottom line reads), taking the fruit, and what is left to take in sight.
// Writes only through state/. A bush starts full; picking it leaves it bare and puts one fruit in the hand; a hand with fruit takes no second (the reference's "Hands full").
import {
  DIR_DX, DIR_DY, CHECK_NONE, CHECK_PICK, CHECK_VEILED, CHECK_FULL, FEAT_BUSH, EV_TOOK, MSG_TOOK_FRUIT,
  WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW,
} from '../data/walk.mjs';
import {
  game_events_clear, game_msg_clear, game_count_press, game_set_bare, game_set_carry, game_set_msg, game_emit,
} from '../state/game.mjs';
import { COST_TAKE } from '../data/day.mjs';
import { CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD, UNDER_MAT } from '../data/hold.mjs';
import { level_feat_at } from '../store/level.mjs';
import { day_spend } from './day.mjs';
import { seen_is_seen } from './seen.mjs';
import { front_new, front_find, FRONT_NONE, FRONT_SLAB, FRONT_POD, FRONT_SLAB_LEFT, FRONT_LOIKA } from './front.mjs';
import { CHECK_OFFER, CHECK_TAKE_HER, CHECK_ONE_SLEEPER, NO_LOIKA } from '../data/night.mjs';
import { feed_check, feed_offer } from './feed.mjs';
import { night_her_check, night_her_confirm } from './night.mjs';
import { slabs_push, slabs_take_left } from './slabs.mjs';
import { pods_take, pods_can_take } from './pods.mjs';

// The bush in front of the explorer as its place in the list, or -1.
export function finds_front(g, lv) {
  return level_feat_at(lv, g.x + DIR_DX[g.facing], g.y + DIR_DY[g.facing]);
}

const front = front_new();

// What the check button does now. A thing in front that is still under the veil says so and spends nothing; a bush with fruit gives it into a free hand; a slab is pushed (step 4),
// a pod is taken when a cradle is free, and what a pushed slab left is taken.
export function finds_action(g, lv) {
  front_find(g, lv, front);
  if (front.kind === FRONT_NONE) return CHECK_NONE;
  if (front.kind === FRONT_LOIKA) return feed_check(g, front.slot);   // step 6: a wild Loika is in sight whatever the veil is
  if (!seen_is_seen(g, lv, front.x, front.y)) return CHECK_VEILED;
  if (front.kind === FRONT_SLAB) return CHECK_PUSH;
  if (front.kind === FRONT_POD && g.pod.loika[front.slot] !== NO_LOIKA) return night_her_check(g, front.slot);   // step 6: her pod
  if (front.kind === FRONT_POD) return pods_can_take(g) ? CHECK_POD : CHECK_NONE;
  if (front.kind === FRONT_SLAB_LEFT) return lv.feat_under[front.slot] === UNDER_MAT ? CHECK_TAKE_MAT : CHECK_TAKE_FIND;
  if (g.bare[front.slot]) return CHECK_NONE;
  return g.carry ? CHECK_FULL : CHECK_PICK;
}

// What the check button's act is and where it lands: step 4's takes are in rules/slabs.mjs and rules/pods.mjs. Returns 1 when something was spent, so the caller pays the day's light.
function finds_confirm_step4(g, lv, action) {
  if (action === CHECK_PUSH) return slabs_push(g, lv, front.slot);
  if (action === CHECK_TAKE_MAT || action === CHECK_TAKE_FIND) return slabs_take_left(g, lv, front.slot);
  if (action === CHECK_POD) return pods_take(g, front.slot, 1);
  return 0;
}

// The check button pressed. Only a pick, a push or a take does anything; the other answers spend nothing.
export function finds_confirm(g, lv) {
  const action = finds_action(g, lv);
  if (action === CHECK_OFFER) {   // step 6: fruit from the hand to a wild Loika
    if (feed_offer(g, front.slot)) day_spend(g, lv, COST_TAKE);
    return;
  }
  if (action === CHECK_TAKE_HER || action === CHECK_ONE_SLEEPER) {   // step 6: her pod: the first press opens the confirm, the second takes her up
    if (night_her_confirm(g, front.slot)) day_spend(g, lv, COST_TAKE);
    return;
  }
  if (action === CHECK_PUSH || action === CHECK_TAKE_MAT || action === CHECK_TAKE_FIND || action === CHECK_POD) {
    if (finds_confirm_step4(g, lv, action)) day_spend(g, lv, COST_TAKE);   // a push, a take of what a slab left, a pod into the case: one act, one light; a refusal spends nothing
    return;
  }
  if (action !== CHECK_PICK) return;
  const slot = finds_front(g, lv);
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  game_set_bare(g, slot, 1);
  game_set_carry(g, 1);
  game_set_msg(g, MSG_TOOK_FRUIT, 0, 0);
  game_emit(g, EV_TOOK, FEAT_BUSH, slot);
  day_spend(g, lv, COST_TAKE);
}

// The reference's reachableTile: the tile, or one beside it, is ground the explorer can reach.
export function finds_reachable_near(lv, x, y) {
  const grid = lv.grid;
  const open = (px, py) => (px >= 0 && py >= 0 && px < grid.w && py < grid.h && grid.reach[py * grid.w + px] ? 1 : 0);
  return open(x, y) | open(x + 1, y) | open(x - 1, y) | open(x, y + 1) | open(x, y - 1);
}

// Whether bush `slot` shows fruit that can be taken: full, seen, and ground to stand on beside it.
export function finds_fruit_in_sight(g, lv, slot) {
  if (lv.feat_kind[slot] !== FEAT_BUSH || g.bare[slot]) return 0;
  return seen_is_seen(g, lv, lv.feat_x[slot], lv.feat_y[slot]) & finds_reachable_near(lv, lv.feat_x[slot], lv.feat_y[slot]);
}

// How many fruits are left to take in sight.
export function finds_left_count(g, lv) {
  let n = 0;
  for (let s = 0; s < lv.feat_n; s++) n += finds_fruit_in_sight(g, lv, s);
  return n;
}

function cheb(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

// The reference's dirWord(dx, dy, n) with n the longer leg: a leg leans its way when it is more than 15 hundredths of n (3 / 20); one leg more than twice the other is said alone. WAY_CLOSE when it leans no way.
export function finds_way_of(dx, dy) {
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  const south = dy * 20 > 3 * n;
  const north = dy * 20 < -3 * n;
  const east = dx * 20 > 3 * n;
  const west = dx * 20 < -3 * n;
  if (!north && !south && !east && !west) return WAY_CLOSE;
  if ((north || south) && (east || west)) {
    if (Math.abs(dx) > 2 * Math.abs(dy)) return east ? WAY_E : WAY_W;
    if (Math.abs(dy) > 2 * Math.abs(dx)) return north ? WAY_N : WAY_S;
    if (north) return east ? WAY_NE : WAY_NW;
    return east ? WAY_SE : WAY_SW;
  }
  if (north) return WAY_N;
  if (south) return WAY_S;
  return east ? WAY_E : WAY_W;
}

// The way to the nearest fruit in sight from the explorer: within 2 tiles it is "close by", else the compass word. WAY_CLOSE when none is in sight.
export function finds_nearest_way(g, lv) {
  let best = -1;
  for (let s = 0; s < lv.feat_n; s++) {
    if (!finds_fruit_in_sight(g, lv, s)) continue;
    if (best < 0 || cheb(lv.feat_x[s], lv.feat_y[s], g.x, g.y) < cheb(lv.feat_x[best], lv.feat_y[best], g.x, g.y)) best = s;
  }
  if (best < 0) return WAY_CLOSE;
  if (cheb(lv.feat_x[best], lv.feat_y[best], g.x, g.y) <= 2) return WAY_CLOSE;
  return finds_way_of(lv.feat_x[best] - g.x, lv.feat_y[best] - g.y);
}
