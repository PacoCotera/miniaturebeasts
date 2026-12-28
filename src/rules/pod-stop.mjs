// A wild Untuva's midday stop by a pod buried in the place (the Hills: rules/pods.mjs), in place of her bush: only one Untuva of the
// place takes it, she stands so that a tile beside the pod stays free for him to dig from, and she keeps her face down until her part
// of the day ends. Nothing here writes a record.
import { game_here } from '../state/game.mjs';
import { cheb } from './cheb.mjs';
import { PLACE_BURROW } from '../data/round.mjs';
import { CASSETTE_SPOT_PLACE, CASSETTE_SPOT_STONE } from '../data/cassette-kinds.mjs';
import {
  dig_left, stand_by_tile, round_bush, round_last_stop, round_midday_bush, round_midday_eating, round_cassette_place, round_places_thing,
  round_places_own, round_burrow_stone,
} from './round.mjs';

// The place's first pod that lies buried (a Call may have shown it: she stays by it until it is dug), or -1.
export function round_pod(game) {
  const pods = game_here(game).pod;
  for (let k = 0; k < pods.count; k++) if (pods.bur[k] === 1) return k;
  return -1;
}

function pod_near(game, i, pod) {
  const place = game_here(game);
  return cheb(place.cr_x[i], place.cr_y[i], place.pod.x[pod], place.pod.y[pod]) <= 1 ? 1 : 0;
}

// Is she beside the pod, on a tile that leaves him one to dig from?
export function round_pod_beside(game, level, i, pod) {
  const place = game_here(game);
  return pod_near(game, i, pod) === 1 && dig_left(game, level, pod, place.cr_x[i], place.cr_y[i]) === 1 ? 1 : 0;
}

// Does she take the place's pod stop: only the Untuva whose midday bush is nearest the pod does
// (the lowest id of equals, and in a place with no bush).
export function round_pod_taker(game, level, i) {
  const place = game_here(game);
  const pod = round_pod(game);
  let best = -1;
  let best_at = Infinity;
  for (let j = 0; pod >= 0 && j < place.cr_n; j++) {
    const slot = round_midday_bush(place, level, j);
    const away = slot < 0 ? Infinity : cheb(level.feat_x[slot], level.feat_y[slot], place.pod.x[pod], place.pod.y[pod]);
    if (slot > -2 && (best < 0 || away < best_at || (away === best_at && place.cr_id[j] < place.cr_id[best]))) { best = j; best_at = away; }
  }
  return best === i ? 1 : 0;
}

// The tile beside the pod she can stand on and is nearest her (y * the place's width + x), or -1 when none is free.
export function round_pod_stand(game, level, i, pod) {
  const pods = game_here(game).pod;
  return stand_by_tile(game, level, i, pods.y[pod] * 256 + pods.x[pod], pod);
}

// Does a wild Untuva stand eating beside the pod in the midday part of day, and so keep her face down until the part ends?
export function round_pod_holds(game, i) {
  const pod = round_pod(game);
  return pod >= 0 && round_midday_eating(game, i) === 1 && pod_near(game, i, pod) === 1 ? 1 : 0;
}

// Does a wild Untuva stand stopped beside pod `pod`, face down: then he may dig it where it lies, though nothing has shown it.
export function round_pod_watched(game, pod) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) if (round_pod_holds(game, i) === 1 && pod_near(game, i, pod) === 1) return 1;
  return 0;
}

// The level's slot of the bush of the stop an Untuva's round made last today (her first when none is made), or -1 when the place has none.
export function round_last_bush(game, level, id) {
  return round_bush(level, id, round_last_stop(game, id));
}

// The tile of the thing a cassette of block `block` lies beside (the hole, the flowers, the long grass, the trunk, the burrow, the rocks
// of that place), -1 when creature `id` has none drawn, or her round keeps only a stand-in site where the thing is not (no den at a face,
// no tree, no hole or hollow: a cassette must not lie where its words name nothing), or the block's kind has its own rule (a Loika's
// bed, an Untuva's bush): the last case is -1 too, as before.
export function round_cassette_thing(level, id, block) {
  const place = round_cassette_place(block);
  return place < 0 || round_places_own(level, id, place) === 0 ? -1 : round_places_thing(level, id, place);
}

// Where a cassette of block `block` lies by creature `id`, as its words say it: CASSETTE_SPOT_STONE by a Tuikis whose
// burrow is a plain outcrop (her stone), else CASSETTE_SPOT_PLACE.
export function round_cassette_spot(level, id, block) {
  return round_cassette_place(block) === PLACE_BURROW && round_burrow_stone(level, id) === 1 ? CASSETTE_SPOT_STONE : CASSETTE_SPOT_PLACE;
}
