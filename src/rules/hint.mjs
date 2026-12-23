// The haunt hint under a wild one (the reference's hintWord with hauntAt, index.html, commit f901589):
// the word of the haunt she keeps at this part of day, and at the dusk's last light, at her bed,
// "her bed". Pure: returns a HINT_ code (data/diet.mjs); the ui looks the word up
// (data/diet-words.mjs WORD_HINT). Reads the game and the place; writes nothing.
import { HINT_NONE, HINT_BED, HINT_OF_SITE } from '../data/diet.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, RT_DUSK2, RT_MORNING } from '../data/creatures.mjs';
import { game_here } from '../state/game.mjs';
import { doings_new, haunts_slot } from './haunts.mjs';
import { creatures_rt_part } from './creatures.mjs';
import { round_hint } from './round.mjs';
import { glow_hint } from './glow.mjs';
import { night_fed_of } from '../state/night.mjs';

const DOINGS = doings_new();

// The hint's form for her `i` of the place: none when she keeps no haunt now (or none the place has a word for, plain land).
export function hint_code(game, lv, i) {
  const pl = game_here(game);
  DOINGS.wary = pl.cr_wary[i];
  DOINGS.drive = pl.cr_drive[i];
  DOINGS.late = pl.cr_late[i];
  DOINGS.fed = night_fed_of(game.night, pl.cr_id[i]);
  const rt = creatures_rt_part(game.spent, 1);
  const fruit = round_hint(game, lv, i, rt - RT_MORNING);   // an Untuva at a bush of her round
  if (fruit !== HINT_NONE) return fruit;
  const glow = glow_hint(game, i);   // a Tuikis lighting her tail
  if (glow !== HINT_NONE) return glow;
  const slot = haunts_slot(DOINGS, rt);
  const site = pl.cr_hs[i * SLOT_N + slot];
  if (site === NO_SITE || !lv.cw) return HINT_NONE;
  if (rt === RT_DUSK2 && slot === SLOT_BED) return HINT_BED;
  return HINT_OF_SITE[lv.cw.sites.kind[site]];
}
