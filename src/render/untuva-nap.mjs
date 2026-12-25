// What an Untuva's habits (data/habit.mjs HAB_TRUNDLE, HAB_NAP) change in her picture: only the trundle walks and sniffs, and her nap
// shows her eating through its tell and first beat, before she lies down (rules/moment.mjs moment_nap_lying draws her curled from then).
import { SP_UNTUVA } from '../data/species.mjs';
import { HAB_TRUNDLE, HAB_NAP, NAP_LIE_BEAT } from '../data/habit.mjs';

export const trundling = (pl, i) => pl.cr_sp[i] === SP_UNTUVA && pl.cr_hab[i] === HAB_TRUNDLE;
// Is creature i an Untuva in the tell of her trundle (she stands still: the actions before her beats)?
export const telling_of = (pl, i) => (trundling(pl, i) && pl.cr_hab_n[i] < pl.cr_hab_tell[i] ? 1 : 0);
export const nap_eats = (pl, i) => {
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  return pl.cr_sp[i] === SP_UNTUVA && pl.cr_hab[i] === HAB_NAP && beat < NAP_LIE_BEAT;
};
