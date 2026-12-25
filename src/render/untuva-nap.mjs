// What an Untuva's habits (data/habit.mjs HAB_TRUNDLE, HAB_NAP) change in her picture: only the trundle walks and sniffs, and her nap
// shows her eating through its tell and first beat, before she curls (rules/moment.mjs moment_nap_curled draws her curled from then).
import { HAB_TRUNDLE, HAB_NAP, ROW_TRUNDLE, ROW_NAP, habit_row } from '../data/habit.mjs';
import { NAP_CURL_BEAT } from '../data/nap.mjs';

export const trundling = (pl, i) => pl.cr_hab[i] === HAB_TRUNDLE && habit_row(pl.cr_sp[i], HAB_TRUNDLE) === ROW_TRUNDLE;
// Is creature i an Untuva in the tell of her trundle (she stands still: the actions before her beats)?
export const telling_of = (pl, i) => (trundling(pl, i) && pl.cr_hab_n[i] < pl.cr_hab_tell[i] ? 1 : 0);
export const nap_eats = (pl, i) => {
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  return pl.cr_hab[i] === HAB_NAP && habit_row(pl.cr_sp[i], HAB_NAP) === ROW_NAP && beat < NAP_CURL_BEAT;
};
