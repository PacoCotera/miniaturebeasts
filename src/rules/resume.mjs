// A record taken up as a game: the state is restored from it, then the places an old save lists the creatures of are taken up as the save has them: their wild Loikas, standing where the save has them
// (the reference keeps a place's creatures for the whole expedition, so a place with a live entry holds exactly the ones the save lists, maybe none; the state restore has put them in the place, here their
// doings and haunts are drawn for the places the world holds). A place the save has no live entry for is made on its first entry, as in a new game. A record the page wrote has them already.
// Whatever the record's screen was, the game goes on from it.
import { PHASE_START, PHASE_PLACE } from '../data/expedition.mjs';
import { restore_load } from '../state/restore.mjs';
import { game_set_cell, game_set_pos } from '../state/game.mjs';
import { level_walks } from '../state/level.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { expedition_start } from './expedition.mjs';
import { creatures_arrive } from './creatures.mjs';
import { pods_settle } from './pods.mjs';
import { lines_apply } from './lines.mjs';
import { fit_load } from './fit.mjs';
import { tile_taken } from './night.mjs';
import { names_order, names_replay } from './loika-names.mjs';
import { night_names_set } from '../state/night.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';

const order = new Uint8Array(LOIKA_NAME_COUNT);

// The Loikas of every place the old save lists, taken up as its tokens say. Their doings are drawn into the place the game stands in, so the game stands in each of them in turn and ends where it began.
function make_old_places(g, w) {
  const cell = g.cell;
  const slot = g.slot;
  for (let k = 0; k < w.n; k++) {
    const s = w.cell[k];
    if (!g.place[s].cr_live || !w.lv[s].cw) continue;
    game_set_cell(g, s, s);
    creatures_arrive(g, w.lv[s]);
  }
  game_set_cell(g, cell, slot);
}

// The nearest tile that is reached, walks and holds nothing, by squared distance, the first found (rows from the top, then columns) on a tie, or -1 as y * 256 + x. The reference's nearestStand.
function nearest_stand(g, lv) {
  const grid = lv.grid;
  let best = -1;
  let best_d = 1 << 30;
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const i = y * grid.w + x;
      if (!grid.reach[i] || !level_walks(lv, i) || tile_taken(g, lv, x, y)) continue;
      const d = (x - g.x) * (x - g.x) + (y - g.y) * (y - g.y);
      if (d < best_d) { best_d = d; best = y * 256 + x; }
    }
  }
  return best;
}

// Once at load (the reference's landOnLoad, after applyLines): the place he stands in carries its lines, and a pawn on a tile that does not walk or is not reached (the land under him changed, or a way
// in shut since the save) goes to the nearest tile that does, facing kept.
export function resume_land(g, w) {
  if (g.phase !== PHASE_PLACE || g.slot < 0 || w.lv[g.slot] === null) return;
  const lv = w.lv[g.slot];
  lines_apply(g, w, g.slot);
  const i = g.y * lv.grid.w + g.x;
  if (lv.grid.reach[i] && level_walks(lv, i)) return;
  const to = nearest_stand(g, lv);
  if (to >= 0) game_set_pos(g, to & 255, to >> 8);
}

// rec into g (a new game record) over the places of w. Returns SAVE_OK, or the code restore_load gives.
export function resume_open(rec, g, w) {
  names_order(rec.seed, order);
  night_names_set(g.night, w.realm.loika_rank, order);   // before the load: who was met is named again from the seed and the order met, as the reference's load does
  const err = restore_load(rec, g, w);
  if (err !== SAVE_OK) return err;
  fit_load(g, w);   // every place the game holds takes the fit for the sides shut now, before anything reads its set pieces
  names_replay(g.night);
  if (g.phase === PHASE_START && g.cursor < 0) expedition_start(g, w);
  if (rec.play_on === 0) make_old_places(g, w);
  pods_settle(g);
  resume_land(g, w);
  return SAVE_OK;
}
