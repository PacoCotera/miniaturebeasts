// The Loika the goal follows (the reference's metBest, followSet and followFront): the one he last faced, watched or noted; before any of
// those, the first he met that has not gone home. A Loika newly seen never takes it.
import { her_follow_put } from '../state/her.mjs';
import { game_here } from '../state/game.mjs';
import { night_is_named } from '../state/night.mjs';
import { front_new, front_find, FRONT_LOIKA } from './front.mjs';

const faced = front_new();

// The Loika the goal follows: her id, or -1 when none is met (or all met have gone home).
export function follow_best(game) {
  const night = game.night;
  const id = game.her.follow;
  if (id >= 0 && night_is_named(night, id) === 1 && night.home[id] === 0) return id;
  for (let i = 0; i < night.met_n; i++) if (night.home[night.met_id[i]] === 0) return night.met_id[i];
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
