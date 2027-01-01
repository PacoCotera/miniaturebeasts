// Her nap's last beat says how he takes her up (keep still, then ✓): a read of the place's state, apart from the nap's own rules
// (rules/nap.mjs), which the hold (rules/keep.mjs) reaches. Reads only.
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { hold_pod_room } from './hold.mjs';
import { MSG_HAB_BEAT } from '../data/codes.mjs';
import { BEAT_TAKES_HER } from '../data/nap.mjs';
import { nap_has_place } from './nap.mjs';
import { moment_nap_curled } from './moment.mjs';

// Will his next press (the check button) make creature `i` a pod on the tile he faces, with a cradle free, so that the button after it
// reads "Take her up" (finds.mjs finds_pod). Her habit still plays at her fourth beat; whatever the press is (a note, a beat, a hold) it
// ends on the action her pod forms in his sight (keep.mjs keep_waits), so the press after it is his with her pod lying there. She is the
// one lying down in her nap's beats (moment_nap_curled), not any creature he faces.
export function nap_takes_her(game, i) {
  const pl = game_here(game);
  return moment_nap_curled(game, i) === 1 && nap_has_place(game, i) && hold_pod_room(game) === 1 &&
    game.x + DIR_DX[game.facing] === pl.cr_x[i] && game.y + DIR_DY[game.facing] === pl.cr_y[i];
}

// What a habit beat's line adds to its note's row as it is shown: BEAT_TAKES_HER while the press after his next takes up the creature he
// faces (the words keep it to her nap's fourth beat). Only one creature plays a habit at a time (habit_free).
export function nap_beat_flag(game, kind) {
  if (kind !== MSG_HAB_BEAT) return 0;
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) if (nap_takes_her(game, i)) return BEAT_TAKES_HER;
  return 0;
}
