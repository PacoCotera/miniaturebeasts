// A record taken up as a game: the state is restored from it, then the places an old save lists the creatures of are taken up as the save
// has them: their wild Loikas, standing where the save has them (the reference keeps a place's creatures for the whole expedition, so a
// place with a live entry holds exactly the ones the save lists, maybe none; the state restore has put them in the place, here their doings
// and haunts are drawn for the places the world holds). A place the save has no live entry for is made on its first entry, as in a new
// game. A record the page wrote has them already. Whatever the record's screen was, the game goes on from it.
import { PHASE_START, PHASE_PLACE } from '../data/expedition.mjs';
import { restore_load } from '../state/restore.mjs';
import { game_set_cell, game_set_pos } from '../state/game.mjs';
import { level_walks, level_reached } from '../state/level.mjs';
import { dug_sync } from '../state/dug.mjs';
import { soft_ask, soft_lets, soft_trodden } from '../state/soft.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { expedition_start } from './expedition.mjs';
import { spawn_arrive } from './spawn.mjs';
import { pods_settle } from './pods.mjs';
import { nap_one_mibi } from './nap.mjs';
import { lines_apply } from './lines.mjs';
import { fit_load } from './fit.mjs';
import { stand_on } from './stand.mjs';
import { names_order, names_replay } from './loika-names.mjs';
import { dark_open } from './dark.mjs';
import { landmark_pay_load } from './landmark-pay.mjs';


// The Loikas of every place the old save lists, taken up as its tokens say. Their doings are drawn into the place the game stands in, so
// the game stands in each of them in turn and ends where it began.
function make_old_places(game, world) {
  const cell = game.cell;
  const slot = game.slot;
  for (let k = 0; k < world.count; k++) {
    const place = world.cell[k];
    if (!game.place[place].cr_live || !world.lv[place].cw) continue;
    game_set_cell(game, place, place);
    spawn_arrive(game, world.lv[place]);
  }
  game_set_cell(game, cell, slot);
}

// The nearest tile that is reached, walks and holds nothing, by squared distance, the first found (rows from the top, then columns) on a
// tie, or -1 as y * 256 + x. The reference's nearestStand.
function nearest_stand(game, lv) {
  const grid = lv.grid;
  let best = -1;
  let best_d = 1 << 30;
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const i = y * grid.width + x;
      if (!level_reached(lv, i) || !level_walks(lv, i) || stand_on(game, lv, x, y, -1)) continue;
      const distance = (x - game.x) * (x - game.x) + (y - game.y) * (y - game.y);
      if (distance < best_d) { best_d = distance; best = y * 256 + x; }
    }
  }
  return best;
}

// Once at load (the reference's landOnLoad, after applyLines): the place he stands in carries its lines, and a pawn on a tile that does not
// walk or is not reached (the land under him changed, or a way in shut since the save) goes to the nearest tile that does, facing kept.
export function resume_land(game, world) {
  if (game.phase !== PHASE_PLACE || game.slot < 0 || world.lv[game.slot] === null) return;
  const lv = world.lv[game.slot];
  dug_sync(game);   // the level came up after the list was read
  lines_apply(game, world, game.slot);
  spawn_arrive(game, lv);   // after the lines, as on a normal entry
  const i = game.y * lv.grid.width + game.x;
  if (level_walks(lv, i) && (level_reached(lv, i) || soft_trodden(game, game.slot, game.x, game.y))) return;   // ground he stood on holds
  if (soft_lets(soft_ask(game, game.slot), game.slot, lv, i)) return;   // mud or scree he stood on, or has her along
  const to = nearest_stand(game, lv);
  if (to >= 0) game_set_pos(game, to & 255, to >> 8);
}

// rec into g (a new game record) over the places of w. Returns SAVE_OK, or the code restore_load gives.
export function resume_open(rec, game, world) {
  // before the load: who was met is named again from the seed and the order met, as the reference's load does
  names_order(rec.seed, world.realm.name_order, world.slot);
  const err = restore_load(rec, game, world);
  if (err !== SAVE_OK) return err;
  fit_load(game, world);   // every place the game holds takes the fit for the sides shut now, before anything reads its set pieces
  names_replay(world.realm, game.night, game.roster);
  if (game.phase === PHASE_START && game.cursor < 0) expedition_start(game, world);
  if (rec.play_on === 0) make_old_places(game, world);
  nap_one_mibi(game);   // a pod and her standing one are one mibi: before the pods take their names
  pods_settle(game);
  resume_land(game, world);
  dark_open(game, world);   // an expedition with no plates that is not dark goes dark as it opens (:8194)
  landmark_pay_load(game);   // landmarks found before they paid pay once, as many as fit, with one line
  return SAVE_OK;
}
