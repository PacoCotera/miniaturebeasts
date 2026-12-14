// The Loika the goal follows (the reference's metBest, followSet and followFront): the one he last faced, watched or noted; before any of
// those, the first he met that has not gone home. A Loika newly seen never takes it.
import { her_follow_put } from '../state/her.mjs';
import { game_here } from '../state/game.mjs';
import { night_is_named } from '../state/night.mjs';
import { front_new, front_find, FRONT_LOIKA } from './front.mjs';
import { realm_cheb } from '../state/realm.mjs';
import { PLACE_RECS, PHASE_PLACE } from '../data/expedition.mjs';
import { SP_FLAGS, SPF_ROUTINE } from '../data/species.mjs';
import { feed_sees } from './feed.mjs';

const faced = front_new();

// Where the pod of Loika `id` lies on the ground: its place (cell) and its row there, in `out`; 1 when it does, else 0.
export function follow_pod_of(game, id, out) {
  for (let cell = 0; cell < PLACE_RECS; cell++) {
    const pods = game.place[cell].pod;
    for (let i = 0; i < pods.count; i++) {
      if (pods.loika[i] !== id) continue;
      out.cell = cell;
      out.row = i;
      return 1;
    }
  }
  return 0;
}

const lying = { cell: 0, row: 0 };

// The Loika fed today whose pod lies on the ground and is not yet taken up: from nightfall until he takes her up or first light she comes
// before any Loika still to feed. With two such pods, the nearer: by the places between, then by the tiles within his own place.
function follow_sleeper(game) {
  const night = game.night;
  let best = -1;
  let best_gap = 0;
  for (let i = 0; i < night.met_n; i++) {
    const id = night.met_id[i];
    if (night.home[id] !== 0 || !night.fed[id] || follow_pod_of(game, id, lying) === 0) continue;
    const pods = game.place[lying.cell].pod;
    const tiles = lying.cell === game.cell ? Math.abs(pods.x[lying.row] - game.x) + Math.abs(pods.y[lying.row] - game.y) : 0;
    const gap = realm_cheb(lying.cell, game.cell) * 1000 + tiles;
    if (best < 0 || gap < best_gap) { best = id; best_gap = gap; }
  }
  return best;
}

// The Loika the goal follows: her id, or -1 when none is met (or all met have gone home). A sleeper in her pod comes first, then a Loika
// on the screen who is not fed.
export function follow_best(game) {
  const sleeper = follow_sleeper(game);
  if (sleeper >= 0) return sleeper;
  const seen = follow_screen(game);
  if (seen >= 0) return seen;
  const night = game.night;
  const id = game.her.follow;
  if (id >= 0 && night_is_named(night, id) === 1 && night.home[id] === 0) return id;
  for (let i = 0; i < night.met_n; i++) if (night.home[night.met_id[i]] === 0) return night.met_id[i];
  return -1;
}

// The named Loika on the screen now who is not yet fed today: the goal band speaks of her, whichever Loika was met first. -1 when none.
export function follow_screen(game) {
  if (game.phase !== PHASE_PLACE) return -1;
  const pl = game_here(game);
  const night = game.night;
  for (let i = 0; i < pl.cr_n; i++) {
    const id = pl.cr_id[i];
    if ((SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) === 0 || night_is_named(night, id) === 0) continue;
    if (night.fed[id] === 0 && night.home[id] === 0 && feed_sees(game, id) === 1) return id;
  }
  return -1;
}

// He faced, watched or noted Loika `id`: the goal follows her, if she is named.
export function follow_set(game, id) {
  if (night_is_named(game.night, id) === 1) her_follow_put(game.her, id);
}

// After an action in a place: the Loika he faces is the one followed.
export function follow_front(game, lv) {
  front_find(game, lv, faced);
  if (faced.kind === FRONT_LOIKA) follow_set(game, game_here(game).cr_id[faced.slot]);
}
