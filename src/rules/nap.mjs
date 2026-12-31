// A nap is the sleeper's pod (owner 2026-11-19: a pod is a mibi asleep in its shell, and nothing lays pods): a named one of a kind that
// naps after her meal curls up where she stopped and IS her pod, as the Loika is at night (rules/night.mjs), and wakes herself on her tile
// when the nap is up. A record of a game that laid a meal pod beside the napper is made one mibi on load. Writes only through state/.
import { NO_LOIKA, NAP_ASLEEP, ID_MAX } from '../data/night.mjs';
import { IDK_MEAL, WORLD_POD_MAX } from '../data/hold.mjs';
import { PLACE_RECS } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { hold_pod_room } from './hold.mjs';
import { habit_to_watch } from './keep.mjs';
import { podw_at, podw_remove, podw_set_night } from '../state/hold.mjs';
import { hold_pod_set_loika } from '../state/hold-her.mjs';
import { pod_made, pod_opens, creature_of, creature_gone } from './night.mjs';

// Would creature `i` lie down as a pod: she is named, the place holds room for a pod and none lies on her tile.
function nap_may_lie(game, i) {
  const pl = game_here(game);
  const id = pl.cr_id[i];
  const full = pl.pod.count >= WORLD_POD_MAX || podw_at(pl.pod, pl.cr_x[i], pl.cr_y[i]) >= 0;
  return id < ID_MAX && game.night.name_no[id] !== 0 && !full;
}

// A named one of a kind that naps after her meal (her nap begins) curls up where she stopped and is her pod, as the Loika is at night
// (owner 2026-11-19: a pod is a mibi asleep in its shell, and nothing lays pods). Its row keeps NAP_ASLEEP and the actions left. Returns 1
// when she is the pod; 0 (she naps standing) when she has no name, the place holds no room for a pod or one lies on her tile.
export function nap_down(game, lv, i, tile, left) {
  if (!nap_may_lie(game, i)) return 0;
  const pl = game_here(game);
  pod_made(game, game.slot, lv.ground, i, tile);
  podw_set_night(pl.pod, pl.pod.count - 1, NAP_ASLEEP + left);
  return 1;
}

// Will his next press (the check button) make creature `i` a pod on the tile he faces, with a cradle free, so that the button after it
// reads "Take her up" (finds.mjs finds_pod): the words of her fourth beat say so. Her habit still plays at that beat, and keeping still
// is one action of it only while a note of her at his range is to make (keep.mjs habit_to_watch): else the press is a hold that runs on
// past her pod's seven actions (keep_still, keep_run) and she wakes in it.
export function nap_takes_her(game, i) {
  const pl = game_here(game);
  return nap_may_lie(game, i) && hold_pod_room(game) === 1 && habit_to_watch(game, i) === 1 &&
    game.x + DIR_DX[game.facing] === pl.cr_x[i] && game.y + DIR_DY[game.facing] === pl.cr_y[i];
}

// One action of the naps of this place: each nap pod has an action less to sleep; the one whose time is up opens and she stands on her
// tile again. Returns her place in the creatures, or -1 when no sleeper of the place woke now.
export function nap_tick(game, lv) {
  const pods = game_here(game).pod;
  for (let i = 0; i < pods.count; i++) {
    if (pods.loika[i] === NO_LOIKA || pods.night[i] <= NAP_ASLEEP) continue;
    podw_set_night(pods, i, pods.night[i] - 1);
    if (pods.night[i] > NAP_ASLEEP) continue;
    const id = pods.loika[i];
    pod_opens(game, lv, i, 1);
    return creature_of(game, id);
  }
  return -1;
}

// The realm id of the mibi a meal pod is (her id is its first number), or NO_LOIKA for any other pod.
function pod_is(idk, ida) {
  return idk === IDK_MEAL ? ida : NO_LOIKA;
}

// The mibi a pod of the case is: a meal pod of the land in play (a pod of another land names a mibi of that land, as rules/pods.mjs).
function case_pod_is(game, i) {
  const hold = game.hold;
  return hold.pod_atlas[i] === game.trip.atlas ? pod_is(hold.pod_idk[i], hold.pod_ida[i]) : NO_LOIKA;
}

// The place (a cell) of the standing creature of this id, or -1; and her place in that place's creatures.
function stands_cell(game, id) {
  for (let cell = 0; cell < PLACE_RECS; cell++) if (stands_at(game.place[cell], id) >= 0) return cell;
  return -1;
}

function stands_at(place, id) {
  for (let i = 0; i < place.cr_n; i++) if (place.cr_id[i] === id) return i;
  return -1;
}

// A pod is a mibi asleep in its shell, so one mibi is never two (owner 2026-11-19; a record of a game that laid a meal pod beside the
// napper): a pod in the case whose mibi also stands makes her one: the pod stays, hers, and the standing one is gone; a meal pod on the
// ground of a place whose mibi stands is gone and she stays. A pod the Station returned or the ground buried names no mibi: left alone.
export function nap_one_mibi(game) {
  const hold = game.hold;
  for (let i = 0; i < hold.pod_n; i++) {
    const id = case_pod_is(game, i);
    const cell = id === NO_LOIKA ? -1 : stands_cell(game, id);
    if (cell < 0) continue;
    const place = game.place[cell];
    const at = stands_at(place, id);
    if (hold.pod_loika[i] === NO_LOIKA) hold_pod_set_loika(hold, i, id, place.cr_x[at], place.cr_y[at]);
    creature_gone(game, cell, at);
  }
  for (let cell = 0; cell < PLACE_RECS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = pods.count - 1; i >= 0; i--) {
      if (pods.loika[i] !== NO_LOIKA || pods.idk[i] !== IDK_MEAL || stands_cell(game, pods.ida[i]) < 0) continue;
      podw_remove(pods, i);
    }
  }
}

