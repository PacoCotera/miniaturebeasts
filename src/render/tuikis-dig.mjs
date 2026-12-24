// What a named Tuikis's dig shows (the page's clock) and the rocks of her gap (rules/sites-rupar.mjs dig_spots_make). Five shows, each at
// least its time (data/dig-spot.mjs DIG_SHOW_MS), in this order: her idle with her rocks (her tell), her eat frame 1 over the first
// grit, her eat frame 2 over the second grit, her head in (the rocks, the third grit, her head-in picture, the rocks' front), and the
// same, held longest. The rules' beat says how far the show may go: it never runs ahead of them and never waits for them to end its
// last. Once she is startled it stops at once. She is drawn where she dug while the show lasts. The grits and the rocks go through the
// land's light, her pictures through hers.
import { TILE, APRON, PAWN_DX, PAWN_DY, PAWN_SIZE } from '../data/walk.mjs';
import { HAB_DIG, ROW_DIG, habit_row } from '../data/habit.mjs';
import { DIG_SHOW_MS, DIG_SHOWS, GAP_REACH, GAP_W } from '../data/dig-spot.mjs';
import { TUIKIS_DIG_EAT } from '../data/creature-tuikis-dig.mjs';
import { game_here } from '../state/game.mjs';
import { level_dgap_of } from '../state/level-dgap.mjs';
import { pic_of, port_blit } from './blit.mjs';

const LAST = DIG_SHOWS - 1;
const IDLE = 0;   // ST_IDLE of data/creatures.mjs

// The show the rules are at for creature i: -1 for none, 0 while her tell lasts, then 1 to 4 for her four beats.
function wanted(pl, i) {
  if (pl.cr_hab[i] !== HAB_DIG || habit_row(pl.cr_sp[i], HAB_DIG) !== ROW_DIG) return -1;   // a Tuikis's
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  return beat < 0 ? 0 : Math.min(LAST, beat + 1);
}

// The show on screen at `slot` carried one on when it has had its time: each show lasts at least DIG_SHOW_MS from when it was first
// drawn, goes no further than `want` (the rules' own, -1 once the dig has ended: then it goes to the last and is over when that has
// had its time), and a show is never skipped, however long the page waited.
function tdig_run(fx, slot, want, now) {
  const shown = fx.tdig_stage[slot];
  if (now < fx.tdig_at[slot] + DIG_SHOW_MS[shown]) return shown;
  if (shown < (want < 0 ? LAST : want)) { fx.tdig_at[slot] = now; return shown + 1; }
  return want < 0 ? -1 : shown;
}

// The show of creature i now (-1 for none); pose.slot is her place in the fx's list (-1 when she has none yet). With less motion
// (pose.motion 0) it is the rules' own, no waiting. fx.tdig_stage holds the show on screen, fx.tdig_at when it began.
export function tdig_show(fx, pl, i, pose, now) {
  const want = wanted(pl, i), slot = pose.slot;
  if (slot < 0) return want;
  if (pose.motion === 0) { fx.tdig_stage[slot] = want; return want; }
  if (fx.tdig_stage[slot] < 0) {
    if (want < 0) return -1;
    fx.tdig_stage[slot] = 0;
    fx.tdig_at[slot] = now;
  }
  const startled = want < 0 && pl.cr_st[i] !== IDLE;   // startled: it ends here
  fx.tdig_stage[slot] = startled ? -1 : tdig_run(fx, slot, want, now);
  return fx.tdig_stage[slot];
}

// Her pose while a show is on: the show, and she is drawn where she dug (the level's gap of her place in the list).
export function tdig_pose(pose, fx, game, i, now) {
  pose.tdig = tdig_show(fx, game_here(game), i, pose, now);
  if (pose.tdig < 0) return;
  if (tdig_head(pose.tdig) === 1) { pose.dx = 0; pose.dy = 0; }   // her head is in: she stands still (her picture: creaturepose.mjs)
  const lv = game.world !== null && game.slot >= 0 ? game.world.lv[game.slot] : null;
  const k = lv === null || lv === undefined ? -1 : level_dgap_of(lv, i);
  if (k < 0) return;
  pose.x = (lv.dgap_x[k] + APRON) * TILE;
  pose.y = (lv.dgap_y[k] + APRON) * TILE;
}

// The eat frame (index) her show lays her pictures on, -1 when her show has none of it (her idle, or her head in).
export function tdig_eat(show) {
  return show === 1 || show === 2 ? TUIKIS_DIG_EAT[show - 1] : -1;
}

// Her eat frame of the show on the pose, the grit under it: 1 when her show has one (she stays where she dug), else 0.
export function tdig_eat_pose(pose) {
  const eat = tdig_eat(pose.tdig);
  if (eat < 0) return 0;
  pose.eat = eat;
  pose.dx = 0;
  return 1;
}

// 1 when her head is in (the last two shows).
export const tdig_head = (show) => (show >= 3 ? 1 : 0);

// The grit under her at this show: the first and the second grit for her two scrapes, the third for her head in; -1 for none.
export const tdig_grit = (show) => (show < 1 ? -1 : Math.min(2, show - 1));

// The grit of her show as a picture, her frame's size and turned as she is (null for none): the caller draws it through the land's table.
export function tdig_grit_of(art, pose) {
  const grit = tdig_grit(pose.tdig);
  return grit < 0 ? null : pic_of(art.creature_tuikis_dig.grit[grit], PAWN_SIZE, PAWN_SIZE, pose.face < 0);
}

// Adds the two rocks of each gap of the level in sight (`seen(sc, tx, ty)` is 1 for a tile in sight) to the draw list with
// `add(sort, slot)`: the back one just before her feet (slot0 - 2k), the front one just after (slot0 - 2k - 1),
// sorted by `sort0` (the creatures' sort of the tile), so she stands
// between them whenever she is at her spot and they stand alone when she is not.
export function gaps_add(sc, seen, add, slot0, sort0) {
  const lv = sc.lv;
  for (let k = 0; k < lv.dgap_n; k++) {
    if (seen(sc, lv.dgap_x[k] + APRON, lv.dgap_y[k] + APRON) === 0) continue;
    add(lv.dgap_y[k] * TILE + sort0 - 1, slot0 - 2 * k);
    add(lv.dgap_y[k] * TILE + sort0 + 1, slot0 - 2 * k - 1);
  }
}

// The rock of the list's offset `code` (2k the back rock of gap k, 2k + 1 the front), from the top left of her frame at her spot, east;
// turned about her frame to the west (the picture is GAP_W wide, GAP_REACH of it past the frame), through the land's table `look.lut` and
// then the pool's `look.rim` (null for none).
export function gap_draw(port, art, lv, code, look) {
  const k = code >> 1;
  const west = lv.dgap_face[k] < 0;
  const x = (lv.dgap_x[k] + APRON) * TILE + PAWN_DX - (west ? GAP_REACH : 0);
  const y = (lv.dgap_y[k] + APRON) * TILE + PAWN_DY;
  const pixels = (code & 1) === 1 ? art.creature_tuikis_dig.front : art.creature_tuikis_dig.back;
  const pic = pic_of(pixels, GAP_W, PAWN_SIZE, west);
  pic.rim = look.rim;
  port_blit(port, x, y, pic, look.lut);
}
