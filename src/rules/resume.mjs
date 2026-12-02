// A record taken up as a game: the state is restored from it, then what the rules make of a place the first time he is in it is made for the places an old save has been in: their wild
// Loikas, standing where the save has them (the reference keeps a place's creatures for the whole expedition, so a place he has been in holds exactly the ones the save lists, maybe none).
// A record the page wrote has them already. Whatever the record's screen was, the game goes on from it.
import { PHASE_START } from '../data/expedition.mjs';
import { restore_load, restore_tokens } from '../state/restore.mjs';
import { game_set_cell, game_cr_made } from '../state/game.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { expedition_start } from './expedition.mjs';
import { creatures_enter } from './creatures.mjs';
import { pods_settle } from './pods.mjs';
import { names_order, names_replay } from './loika-names.mjs';
import { night_names_set } from '../state/night.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';

const order = new Uint8Array(LOIKA_NAME_COUNT);

// The Loikas of every place the old save has been in, made and stood where its tokens say. The creatures are made into the place the game stands in, so the game stands in each of them in turn
// and ends where it began.
function make_old_places(rec, g, w) {
  const cell = g.cell;
  const slot = g.slot;
  for (let k = 0; k < w.n; k++) {
    const s = w.cell[k];
    if (g.place[s].cr_made || !rec.into[s] || !w.lv[s].cw) continue;
    game_set_cell(g, s, s);
    creatures_enter(g, w.lv[s]);
    game_cr_made(g, s);
    restore_tokens(rec, g, s);
  }
  game_set_cell(g, cell, slot);
}

// rec into g (a new game record) over the places of w. Returns SAVE_OK, or the code restore_load gives.
export function resume_open(rec, g, w) {
  names_order(rec.seed, order);
  night_names_set(g.night, w.realm.loika_rank, order);   // before the load: who was met is named again from the seed and the order met, as the reference's load does
  const err = restore_load(rec, g, w);
  if (err !== SAVE_OK) return err;
  names_replay(g.night);
  if (g.phase === PHASE_START && g.cursor < 0) expedition_start(g, w);
  if (rec.play_on === 0) make_old_places(rec, g, w);
  pods_settle(g);
  return SAVE_OK;
}
