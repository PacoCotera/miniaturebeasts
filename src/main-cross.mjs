// The lands beside the one in play, kept out of main.mjs. The page holds the set of each land it has opened (the Meadows'
// and the land in play's from the game's start, another's fetched when a border place with a land beyond it lies within
// the Probe's range of the flag: main-load.mjs set_fetch) and tells each world of the worlds beside it (world.beside,
// which the rules read: they import nothing of main). The change of land, when the rules ask for it (game.cross), is made
// here: the record and the game by main-change.mjs, the worlds and the pictures' sources by this module.
import { LAND_BAKED } from './data/map.mjs';
import { LAND_MEADOWS } from './data/hold.mjs';
import { MAP_W, MAP_H, PHASE_START } from './data/expedition.mjs';
import { SAVE_OK, LM_SPAN } from './data/save-limits.mjs';
import { LOAD_OK } from './data/load.mjs';
import { world_land_beside } from './state/world.mjs';
import { realm_cell_across, realm_neighbour } from './state/realm.mjs';
import { game_cross_clear } from './state/cross.mjs';
import { land_change, away_fill, land_away_cells } from './main-change.mjs';
import { land_set_out } from './store/save/lands.mjs';
import { EV_SET_OUT } from './data/codes.mjs';
import { land_linked } from './rules/lines.mjs';
import { expedition_cross_finish } from './rules/expedition.mjs';
import { land_missing } from './store/land.mjs';
import { cassette_set } from './state/cassette.mjs';
import { set_fetch, cassettes_read, land_fetch } from './main-load.mjs';
import { land_begin } from './main-land.mjs';
import { boot_failed } from './main-boot.mjs';

const SIDES = [0, 1, 2, 3];   // N, S, W, E
// sets: the sets in hand by the land's slot in the atlas; pending: the slots being fetched; ahead: the fetch of the places a land's
// put-away text names, by slot; main: main's records { play, scene, loaded, resume }; press: the Dock waiting for a map.
const lands = { sets: new Map(), pending: new Set(), ahead: new Map(), main: null, press: null };

// Tells the two worlds of a pair of lands of each other, wherever their slots lie beside one another.
function link(world) {
  for (const k of SIDES) {
    const code = world_land_beside(world, k);
    const other = code >= LAND_BAKED ? lands.sets.get(code - LAND_BAKED) : undefined;
    if (other === undefined || world.beside[k] === other.world) continue;
    world.beside[k] = other.world;
    other.world.beside[k ^ 1] = world;
  }
}

// A game began: `own` lists the sets in hand, the Meadows' and the land in play's (one set when they are
// the same); `main` is main's records.
export function cross_begin(own, main) {
  lands.sets = new Map(own.map((set) => [set.world.slot, set]));
  lands.pending = new Set();
  lands.ahead = new Map();
  lands.main = main;
  lands.press = null;
  for (const set of own) { link(set.world); away_ahead(main.play, set); }
  away_refill(main.play);
  lm_lands_ahead(main.play);
}

// The map of the land of `slot` when it is in hand, else null (the landmarks a trip names are read from their own land's map).
export function cross_map(slot) {
  const map = lands.sets.get(slot)?.map;
  return map === undefined || map === null ? null : map;
}

// The lands the landmarks of the walk and of the trips waiting name are fetched when not in hand (a game opened after a reload holds the
// Meadows and the land in play only), so the dock can name each by its own land's map.
function lm_lands_ahead(play) {
  const codes = [...play.game.trip.lm, ...play.game.dock.trip_lm];
  for (const code of codes) {
    const slot = code === 0 ? -1 : ((code - 1) / LM_SPAN) | 0;
    if (slot >= 0 && !lands.sets.has(slot) && !lands.pending.has(slot)) cross_fetch(play, slot);
  }
}

// Are the lands the landmarks of the walk and of the trips waiting name still on their way? A Dock pressed now would send such a
// landmark as none, for good: the press waits (cross_landmarks_hold) and is made when the last of them is in.
function lm_lands_pending(game) {
  for (const code of [...game.trip.lm, ...game.dock.trip_lm]) if (code !== 0 && lands.pending.has(((code - 1) / LM_SPAN) | 0)) return true;
  return false;
}
export function cross_landmarks_hold(game, press) {
  if (!lm_lands_pending(game)) return false;
  lands.press = press;
  return true;
}
function lm_lands_arrived() {
  if (lands.press === null || lm_lands_pending(lands.main.play.game)) return;
  const press = lands.press;
  lands.press = null;
  press();
}

// The places the put-away text of the land of `set` names are fetched (a land is whole when he comes back to it, not only its edge): the
// fetch is kept by slot and the step waits on it. A file that does not come is asked for again by the step.
function away_ahead(play, set) {
  const slot = set.world.slot;
  const cells = land_away_cells(play.rec, slot, set.has);
  if (cells.length === 0) return;
  lands.ahead.set(slot, land_fetch(set, cells));
}

// What the lands he left on this expedition hold for the end is read again, from the save's list of open lands (state/cross.mjs).
function away_refill(play) {
  away_fill(play.rec, play.game, { get: (slot) => lands.sets.get(slot)?.world });
}

// Is a land beyond side `k` within the Probe's range of the flag? The edge is as far from the flag as the flag's own column or row says.
function in_range(game, k) {
  if (game.start_cell < 0 || game.phase === PHASE_START) return false;
  const x = game.start_cell % MAP_W;
  const y = (game.start_cell / MAP_W) | 0;
  const away = [y, MAP_H - 1 - y, x, MAP_W - 1 - x];
  return away[k] <= game.range;
}

// The slot of the baked land beyond side `k` of the land in play when the worlds are not told of each other yet, else -1.
function beside_slot(world, k) {
  const code = world_land_beside(world, k);
  return code >= LAND_BAKED && world.beside[k] === null ? code - LAND_BAKED : -1;
}

// The land of `slot` is fetched; when its set is in, the worlds are told of each other and the place he stands in
// is laid for the open sides.
function cross_fetch(play, slot) {
  lands.pending.add(slot);
  const home = lands.sets.get(LAND_MEADOWS);
  set_fetch({ blocked: home.blocked, set: home.tiles }, play.rec.seed, slot).then((got) => {
    lands.pending.delete(slot);
    if (got.fail.code === LOAD_OK) {   // else not baked or not whole: the side reads "more land"
      lands.sets.set(slot, got.set);
      away_ahead(play, got.set);
      link(play.held);
      land_linked(play.game, play.held);
    }
    lm_lands_arrived();
  });
}

// The game changed: a land beside the land in play that is baked, with a border place of it in the Probe's range, is asked for; a land in
// hand is linked. Nothing waits for it.
export function cross_ahead(play) {
  for (const k of SIDES) {
    const slot = beside_slot(play.held, k);
    if (slot < 0) continue;
    if (lands.sets.has(slot)) link(play.held);
    else if (in_range(play.game, k) && !lands.pending.has(slot)) cross_fetch(play, slot);
  }
}

// The places of the land beyond side `k` he steps into next, when he stands on the map's edge there: { set, cells } of the cell across if
// it is not in hand, else null.
function side_gap(play, k) {
  const far = play.held.beside[k];
  if (far === null || realm_neighbour(play.game.cell, k) >= 0) return null;
  const set = lands.sets.get(far.slot);
  const across = realm_cell_across(play.game.cell, k);
  return set.has[across] === 1 && far.lv[across] === null ? { set, cells: [across] } : null;
}

// The places of the lands beyond that he steps into next: [{ set, cells }] of those not in hand.
export function cross_gaps(play) {
  if (play.game.cell < 0 || play.game.phase === PHASE_START) return [];
  return SIDES.map((k) => side_gap(play, k)).filter((gap) => gap !== null);
}

// The page takes the far land's set up as the land in play: the game made over it, and what the pictures are drawn from.
function land_show(set, next) {
  const { play, scene, loaded, resume } = lands.main;
  play.game = next;
  scene.game = next;
  play.held = set.world;
  loaded.realm = scene.realm = set.world.realm;
  loaded.places = set.places;
  loaded.map = set.map;
  land_begin(set, play, resume, cross_gaps);
}

// Every place the land's put-away text names is in its world before he comes into it. Returns how the fetch ended (land_fetch).
async function land_whole(rec, slot, set) {
  await lands.ahead.get(slot);
  lands.ahead.delete(slot);
  return land_fetch(set, land_away_cells(rec, slot, set.has));
}

// The step the rules asked for is made: the land beyond is brought in, the page's sources are the far land's, the step is finished. The
// keys wait while it is (as for a new world). Nothing changes when the land's text is damaged: the step is refused and he stays.
export async function cross_run() {
  const { play } = lands.main;
  const ask = { ...play.game.cross };
  const set = lands.sets.get(ask.slot);
  game_cross_clear(play.game);
  if (set === undefined) return;
  play.ready = 0;
  const fail = await land_whole(play.rec, ask.slot, set);
  const cassettes = await cassettes_read(play.rec.seed);   // the realm's sets, kept from the open: carried over, not made again
  if (fail.code !== LOAD_OK) boot_failed(fail);   // nothing is written: the save stands as it was
  else {
    // from here to the end of the step nothing waits
    const made = land_change(play.rec, play.game, play.held, ask, set.world);
    if (made.err === SAVE_OK) {
      cassette_set(made.game.cassette, cassettes);
      away_refill({ rec: play.rec, game: made.game });
      land_show(set, made.game);
      expedition_cross_finish(play.game, set.world, ask, made);
    }
  }
  play.ready = 1;
}

// A press made the game: a set-out begins an expedition on which no land but the land in play has been walked, so the marks a waited end
// kept are cleared (store/save/lands.mjs land_set_out) and what the lands he left hold for the end is read again.
export function cross_pressed(play) {
  const game = play.game;
  for (let i = 0; i < game.ev_count; i++) if (game.ev_kind[i] === EV_SET_OUT) { land_set_out(play.rec); away_refill(play); return; }
}
