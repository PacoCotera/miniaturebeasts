// The lands beside the one in play, kept out of main.mjs. The page holds the set of each land it has opened (the Meadows' from the game's
// start, another's fetched when a border place with a land beyond it lies within the Probe's range of the flag: main-load.mjs
// set_fetch) and
// tells each world of the world beside it (world.beside, which the rules read: they import nothing of main). The change of land, when the
// rules ask for it (game.cross), is made here: the record and the game are changed by rules/land-change.mjs, the worlds and the pictures'
// sources by this module and main's callback.
import { LAND_BAKED } from './data/map.mjs';
import { LAND_MEADOWS } from './data/hold.mjs';
import { MAP_W, MAP_H, PHASE_START } from './data/expedition.mjs';
import { SAVE_OK } from './data/save-limits.mjs';
import { LOAD_OK } from './data/load.mjs';
import { world_land_beside } from './state/world.mjs';
import { realm_cell_across, realm_neighbour } from './state/realm.mjs';
import { game_cross_clear } from './state/game.mjs';
import { land_change, land_linked } from './rules/land-change.mjs';
import { expedition_cross_finish } from './rules/expedition.mjs';
import { land_missing } from './store/land.mjs';
import { set_fetch, cassettes_open } from './main-load.mjs';

const SIDES = [0, 1, 2, 3];   // N, S, W, E
let sets = new Map();         // the sets in hand, by the land's slot in the atlas
let pending = new Set();      // the slots being fetched
let loaded_ref = null;
let on_linked = null;         // main's callback when a land came into hand (a redraw, the next fetch)

// A game began: `own` lists the sets in hand, the Meadows' and the land in play's (one set when they are the same).
export function cross_begin(loaded, own, linked) {
  sets = new Map(own.map((set) => [set.world.slot, set]));
  for (const set of own) link(set.world);
  pending = new Set();
  loaded_ref = loaded;
  on_linked = linked;
}

// Is a land beyond side `k` within the Probe's range of the flag? The edge is as far from the flag as the flag's own column or row says.
function in_range(game, k) {
  if (game.start_cell < 0 || game.phase === PHASE_START) return false;
  const x = game.start_cell % MAP_W;
  const y = (game.start_cell / MAP_W) | 0;
  const away = [y, MAP_H - 1 - y, x, MAP_W - 1 - x];
  return away[k] <= game.range;
}

// Tells the two worlds of a pair of lands of each other, wherever their slots lie beside one another.
function link(world) {
  for (const k of SIDES) {
    const code = world_land_beside(world, k);
    const other = code >= LAND_BAKED ? sets.get(code - LAND_BAKED) : undefined;
    if (other === undefined || world.beside[k] === other.world) continue;
    world.beside[k] = other.world;
    other.world.beside[k ^ 1] = world;
  }
}

// The game changed: a land beside the land in play that is baked, with a border place of it in the Probe's range, is asked for; a land
// in hand
// is linked. Nothing waits for it.
export function cross_ahead(play) {
  const world = play.held;
  for (const k of SIDES) {
    const code = world_land_beside(world, k);
    if (code < LAND_BAKED || world.beside[k] !== null) continue;
    const slot = code - LAND_BAKED;
    if (sets.has(slot)) { link(world); continue; }
    if (!in_range(play.game, k) || pending.has(slot)) continue;
    pending.add(slot);
    set_fetch(loaded_ref, play.rec.seed, slot).then((got) => {
      pending.delete(slot);
      if (got.fail.code !== LOAD_OK || sets.size === 0) return;   // not baked or not whole: the side reads "more land"
      sets.set(slot, got.set);
      link(play.held);
      land_linked(play.game, play.held);
      on_linked();
    });
  }
}

// The places of the lands beyond that he steps into next: where he stands on the map's edge, the cell across of every land in hand beyond a
// side he stands on. `sides` 1: only what an arrow needs at once. Returns [{ set, cells }] of the cells not in hand.
export function cross_gaps(play) {
  const out = [];
  const game = play.game;
  if (game.cell < 0 || game.phase === PHASE_START) return out;
  for (const k of SIDES) {
    const far = play.held.beside[k];
    if (far === null || realm_neighbour(game.cell, k) >= 0) continue;
    const set = sets.get(far.slot);
    const cells = land_missing(far, [realm_cell_across(game.cell, k)].filter((cell) => set.has[cell] === 1));
    if (cells.length > 0) out.push({ set, cells });
  }
  return out;
}

// The step the rules asked for is made: the land beyond is brought in, the page's sources are the far land's, the step is finished. `main`
// is main's own hold ({ play, scene, show(set): the page takes the set up }). Returns 1 when the land changed, 0 when the step was
// refused (the
// land's text is damaged: nothing changed, the side reads as a land not built).
export async function cross_run(play, show) {
  const game = play.game;
  const ask = { ...game.cross };
  const set = sets.get(ask.slot);
  game_cross_clear(game);
  if (set === undefined) return 0;
  const made = land_change(play.rec, game, play.held, ask, set.world);
  if (made.err !== SAVE_OK) return 0;
  // the realm's cassettes are the Meadows' creatures', wherever he is
  await cassettes_open(made.game, play.rec.seed, sets.get(LAND_MEADOWS));
  show(set, made.game);
  expedition_cross_finish(play.game, set.world, ask, made.fresh, made.opened);
  return 1;
}
