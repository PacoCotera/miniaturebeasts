// Pods lying in a place: taking one into the case, and marking the ones a Call has shown. As the reference's takePod (a free cradle only: the full case's swap is a later step) and callPlace's `out`.
// Writes only through state/.
import { EV_TOOK_POD, MSG_TOOK_POD } from '../data/codes.mjs';
import { game_events_clear, game_msg_clear, game_count_press, game_emit, game_set_msg, game_here } from '../state/game.mjs';
import { podw_at, podw_remove, podw_set_out } from '../state/hold.mjs';
import { hold_pod_add, hold_pod_room } from './hold.mjs';
import { seen_is_seen } from './seen.mjs';

// The pod lying on tile (x, y) as its place in the list, or -1.
export function pods_at(g, x, y) {
  return podw_at(game_here(g).pod, x, y);
}

// Whether the case has a cradle free for the pod in front.
export function pods_can_take(g) {
  return hold_pod_room(g);
}

// The check button on a pod: it goes into the case. `day` is the expedition's number (the pod remembers where and on which walk it was taken). Returns 1 when taken.
export function pods_take(g, at, day) {
  const pl = game_here(g);
  if (hold_pod_room(g) === 0) return 0;
  game_events_clear(g);
  game_msg_clear(g);
  game_count_press(g);
  const ground = pl.pod.ground[at];
  const how = pl.pod.how[at];
  podw_remove(pl.pod, at);
  hold_pod_add(g, ground, how, day);
  game_emit(g, EV_TOOK_POD, ground, how);
  game_set_msg(g, MSG_TOOK_POD, 0, 0);
  return 1;
}

// A Call that shows a pod outlines it until it is taken: every pod on a lifted tile.
export function pods_call_mark(g, lv) {
  const pl = game_here(g);
  for (let i = 0; i < pl.pod.n; i++) {
    if (seen_is_seen(g, lv, pl.pod.x[i], pl.pod.y[i])) podw_set_out(pl.pod, i);
  }
}
