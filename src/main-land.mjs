// The land a walk comes to, fetched as it is wanted, kept out of main.mjs. A game holds the places of its seed that it has been to or
// can enter; each time it changes, the places round its cell are asked for (land_ahead), so a walk across a place's edge almost never
// waits. A key that finds the place it needs is not in is held back, the wait ("The Probe is reading the land") comes over the game, and
// the key is pressed again once the place is in (land_key_held). A file that does not come puts up the failure screen. The page keeps
// what it fetched for the session.
import { land_need, land_missing } from './store/land.mjs';
import { land_fetch } from './main-load.mjs';
import { LOAD_OK } from './data/load.mjs';
import { ACT_UP, ACT_RIGHT, ACT_CONFIRM } from './data/codes.mjs';
import { PHASE_MAP } from './data/expedition.mjs';
import { fit_added } from './rules/fit.mjs';
import { far_hold_cells } from './rules/far-hold.mjs';
import { boot_land_wait, boot_land_done, boot_failed } from './main-boot.mjs';

// The game's own: set, the seed's set the game plays on (store/set.mjs, with `ids` and `dir` from main-load.mjs); play, main's record of
// the game in play (main-scene.mjs); resume(key), the held key is pressed again and the picture drawn; beyond(play), the places of the
// lands beyond the map's edge not in yet, [{ set, cells }] (main-cross.mjs).
const held = { set: null, play: null, resume: null, beyond: null };
let task = null;         // 1 while a fetch is in flight
let waiting = 0;         // 1 while the wait is up over the game
let held_key = 0;        // the key that found the place missing

// A game began on this set: nothing is in flight for it yet.
export function land_begin(next, in_play, on_arrival, ahead) {
  held.set = next;
  held.play = in_play;
  held.resume = on_arrival;
  held.beyond = ahead;
  task = null;
  waiting = 0;
  held_key = 0;
}

function gap(sides) {
  return land_missing(held.set.world, land_need(held.play.game, held.set.world.realm, held.set.has, sides));
}

// The places of the lands beyond the map's edge he stands on that are not in yet (main-cross.mjs): [{ set, cells }].
function far_gap() {
  return held.beyond(held.play);
}

function pull(mine) {
  const cells = gap();
  const far = far_gap();
  if (cells.length === 0 && far.length === 0) { task = null; return; }
  const fetches = [cells.length > 0 ? land_fetch(mine, cells) : Promise.resolve({ code: LOAD_OK })];
  for (const one of far) fetches.push(land_fetch(one.set, one.cells));
  task = Promise.all(fetches).then((fails) => {
    const fail = fails.find((each) => each.code !== LOAD_OK) || fails[0];
    if (fail.code === LOAD_OK) added(mine, cells);
    settle(mine, fail);
  });
}

// The places just added to the world take the fit for the sides shut now (rules/fit.mjs): a place laid in the world during an expedition is
// fitted before he comes to it, and takes what the storm did to its stones and cups while it was not held.
function added(mine, cells) {
  if (mine !== held.set) return;
  fit_added(held.play.game, held.set.world, cells);
  far_hold_cells(held.play.game, held.set.world, cells);
}

// A fetch ended. A fetch started ahead that failed is let go (the key that needs the place asks again); one the wait is up
// for puts up the failure screen.
function settle(mine, fail) {
  if (mine !== held.set) return;
  task = null;
  if (fail.code !== LOAD_OK) {
    if (waiting === 1) { waiting = 0; boot_failed(fail); }
    return;
  }
  if (waiting === 0) return;
  if (gap(1).length > 0 || far_gap().length > 0) { pull(mine); return; }
  waiting = 0;
  boot_land_done();
  const key = held_key;
  held_key = 0;
  held.resume(key);
}

// The game changed: ask for the places round it, with no wait.
export function land_ahead() {
  if (held.set === null) return;
  if (task !== null) return;
  pull(held.set);
}

// The places a key needs in: 1 for an arrow (the place it may step into), 2 for Go in on the reach view (every place in the
// Probe's reach: the tile it lands on has a walk back), else 0.
function key_needs(action) {
  if (action >= ACT_UP && action <= ACT_RIGHT) return 1;
  return action === ACT_CONFIRM && held.play.game.phase === PHASE_MAP ? 2 : 0;
}

// A key is about to be pressed: 1 when the place it needs is not in yet (the key is held back and pressed again when it is), else 0.
// Any key pressed while the wait is up is spent on it.
export function land_key_held(key, action) {
  const needs = key_needs(action);
  if (held.set === null || waiting === 1 || needs === 0) return waiting;
  if (gap(needs === 1 ? 1 : 0).length === 0 && far_gap().length === 0) return waiting;
  waiting = 1;
  held_key = key;
  boot_land_wait();
  if (task === null) pull(held.set);
  return 1;
}
