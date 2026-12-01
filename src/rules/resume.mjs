// A record taken up as a game (step 8b): the state is restored from it, then what the rules make of a place the first time he is in it is made for the places an old save has been in: their wild
// Loikas, standing where the save has them (the reference keeps a place's creatures for the whole expedition, so a place he has been in holds exactly the ones the save lists, maybe none).
// A record the page wrote has them already. Whatever the record's screen was, the game goes on from it.
import { PHASE_START } from '../data/expedition.mjs';
import { restore_load, restore_tokens } from '../state/restore.mjs';
import { game_cr_swap, game_cr_made } from '../state/game.mjs';
import { SAVE_OK } from '../store/save/limits.mjs';
import { expedition_start } from './expedition.mjs';
import { creatures_enter } from './creatures.mjs';

// The Loikas of every place the old save has been in, made and stood where its tokens say; the lists end up showing the place he is in (the first slot when he is on a map).
function make_old_places(rec, g, w) {
  const here = g.slot;
  let at = here >= 0 ? here : 0;
  for (let s = 0; s < w.n; s++) {
    if (g.slot_cr_made[s] || !rec.into[w.cell[s]] || !w.lv[s].cw) continue;
    game_cr_swap(g, at, s);
    at = s;
    creatures_enter(g, w.lv[s]);
    game_cr_made(g, s);
    restore_tokens(rec, g, w.cell[s]);
  }
  game_cr_swap(g, at, here >= 0 ? here : 0);
}

// rec into g (a new game record) over the places of w. Returns SAVE_OK, or the code restore_load gives.
export function resume_open(rec, g, w) {
  const err = restore_load(rec, g, w);
  if (err !== SAVE_OK) return err;
  if (g.phase === PHASE_START && g.cursor < 0) expedition_start(g, w);
  if (rec.play_on === 0) make_old_places(rec, g, w);
  return SAVE_OK;
}
