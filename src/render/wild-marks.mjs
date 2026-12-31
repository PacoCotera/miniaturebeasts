// The marks the reference draws beside a wild one (drawCreature index.html f901589 :5867-5873): her bubble, the pips under a settling one
// and the drop on a wet one (the pixel desk's signed pictures, placed byte for byte), the glint over a Tuikis that glows, and the three
// short lines trailing a creature that flees, on the side she runs from. (x, y) is the corner of her picture, before her bob or her
// jiggle moves it, so the marks stay put while she bobs.
import {
  CREATURE_MOUTH_X, CREATURE_MOUTH_Y, CREATURE_SIZE, ST_ALERT, ST_APPROACH, ST_SEEK, ST_EAT, ST_FLEE, ST_GLOW, ST_SHAKE, ST_FULL,
  CREATURE_IDLE_FRAMES, ST_HIDDEN, ST_CURL,
} from '../data/creatures.mjs';
import { SP_TUIKIS, SP_PEPLOS, SP_WICKLE, SP_N, SP_FLAGS, SPF_EATS, SP_SETTLE, SETTLE_NONE, sp_naps } from '../data/species.mjs';
import { BUBBLE_NOTICE, BUBBLE_SETTLE, BUBBLE_FRUIT, BUBBLE_CURIOUS, BUBBLE_SLEEP, BUBBLE_PARTNER } from '../data/effects.mjs';
import { EASE_GONE } from '../data/ease.mjs';
import { game_here } from '../state/game.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { VIEW_W, VIEW_H, TILE, APRON } from '../data/walk.mjs';
import { glint_blit } from './takemarks.mjs';
import { glowing_of, drinking_of } from './wild-motion.mjs';
import { air_shaken } from './scene-pose.mjs';
import { partner_calms } from '../state/partner-lights.mjs';
import { HAB_NONE, HAB_DIG, ROW_GAZE, ROW_SWAY, GAZE_FRAME, BEATS, habit_row } from '../data/habit.mjs';
import { SWAY_FRAME } from '../data/sway.mjs';

const GLOW_DX = 20;
const GLOW_DY = 2;
const DIG_GLINT_DX = 34;   // her dig's glint stands up beside the corner of the brackets, clear of her face
const DIG_GLINT_DY = -8;
const FLEE_COLOUR = 7;   // the page's bone, palette number 7
const FLEE_W = 6;
const FLEE_LEFT_DX = -4;    // the lines trail her: left of her picture when she faces right,
const FLEE_RIGHT_DX = 30;   // right of it when she faces left
const FLEE_FIRST_DY = 14;
const FLEE_STEP_DY = 4;
const FLEE_LINES = 3;

const NO_BUBBLE = -1;
const BUBBLE_DX = 11;
const BUBBLE_DY = -9;
// Rows the startled "!" stands higher over a kind whose plume would hide behind it, by kind: the Peplos.
const NOTICE_LIFT = Uint8Array.from({ length: SP_N }, (_, sp) => (sp === SP_PEPLOS ? 2 : 0));
const PIPS = 4;
const PIP_DX = 2;
const PIP_STEP = 7;
const PIP_DY = 30;
const CALM_PER_PIP = 2;   // a pip lights for each two quiet actions, all four by the eighth
const DROP_DX = 25;   // on her head when she faces right; mirrored for one facing left
const DROP_DY = 6;
// Rows the drop stands lower on a Tuikis drawn curled: her head top is at row 2 standing, row 11 curled (signed 32 x 32 frames).
const DROP_CURL_LOWER = Uint8Array.from({ length: SP_N }, (_, sp) => (sp === SP_TUIKIS ? 9 : 0));

// The bubble a state wears whatever else is true: startled, curious, going for fruit.
function state_bubble(st, sp) {
  if (st === ST_ALERT) return BUBBLE_NOTICE;
  if (st === ST_APPROACH) return BUBBLE_CURIOUS;
  return st === ST_SEEK && (SP_FLAGS[sp] & SPF_EATS) !== 0 ? BUBBLE_FRUIT : NO_BUBBLE;
}

// A kind that takes fruit and that he knows wears the fruit bubble while he carries one, unless it is eating or running.
function takes_fruit_carried(game, pl, i) {
  const sp = pl.cr_sp[i];
  const busy = pl.cr_st[i] === ST_EAT || pl.cr_st[i] === ST_FLEE;
  return game.carry === 1 && (SP_FLAGS[sp] & SPF_EATS) !== 0 && dock_known_has(game.dock, sp) === 1 && !busy;
}

// Asleep in the open: the state rules/moment.mjs calls napping (a kind that naps after her meal, in the full state). A creature only
// drawn curled (a Tuikis tucked in from the rain, a planted Azkon) is not in it.
export const asleep = (pl, i) => pl.cr_st[i] === ST_FULL && sp_naps(pl.cr_sp[i]) === 1;

// Which bubble she wears, in the reference's order (bubbleOf, :3641), then the sleep bubble last: any other bubble of today wins.
// The partner's "~" is for a wild one her calm reaches, last: any other bubble of today wins; of a herd one wears it (bubble_draw).
function bubble_of(game, pl, i) {
  const by_state = state_bubble(pl.cr_st[i], pl.cr_sp[i]);
  if (by_state !== NO_BUBBLE) return by_state;
  if (takes_fruit_carried(game, pl, i)) return BUBBLE_FRUIT;
  if (SP_SETTLE[pl.cr_sp[i]] !== SETTLE_NONE && pl.cr_calm[i] >= 1 && pl.cr_st[i] !== ST_GLOW) return BUBBLE_SETTLE;
  return asleep(pl, i) ? BUBBLE_SLEEP : partner_bubble(game, pl, i);
}

// The partner's "~" over a wild one her calm reaches (not one hiding, running or bolted).
function partner_bubble(game, pl, i) {
  const reached = pl.cr_st[i] !== ST_HIDDEN && pl.cr_st[i] !== ST_FLEE && pl.cr_ease[i] < EASE_GONE;
  return reached && partner_calms(game, i) === 1 ? BUBBLE_PARTNER : NO_BUBBLE;
}

// Does she show a bubble now (the "!", the "...", the fruit, the sleep "z")? The faced label stands above it.
export const bubble_shown = (game, pl, i) => bubble_of(game, pl, i) !== NO_BUBBLE;

// Where the fruit bubble's top left lies for a kind with a mouth point (data/creatures.mjs): centred on her mouth, on the side she faces.
function mouth_at(pl, i, pic, x, y) {
  const sp = pl.cr_sp[i];
  const mx = pl.cr_face[i] < 0 ? CREATURE_SIZE - 1 - CREATURE_MOUTH_X[sp] : CREATURE_MOUTH_X[sp];
  return { x: x + mx - (pic.width >> 1), y: y + CREATURE_MOUTH_Y[sp] - (pic.height >> 1) };
}

const has_mouth = (sp) => sp < CREATURE_MOUTH_X.length && CREATURE_MOUTH_X[sp] >= 0;

// The frame of the gaze creature i is in (the same as render/wild-motion.mjs gaze_pose draws), or -1 when she does not gaze.
function gaze_frame_of(pl, i) {
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  return habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_GAZE ? GAZE_FRAME[Math.max(0, Math.min(beat, BEATS - 1))] : -1;
}

// A Wickle's own sign and squares step aside while she gazes, in the two leaning beats of her sway, and while she drinks.
function sign_aside(pl, i) {
  const beat = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  const sways = habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_SWAY && beat >= 0;
  if (gaze_frame_of(pl, i) >= 0 || (sways && SWAY_FRAME[Math.min(beat, BEATS - 1)] >= CREATURE_IDLE_FRAMES)) return true;
  return pl.cr_sp[i] === SP_WICKLE && drinking_of(pl, i);
}

// Does creature i wear the settling bubble, her sign not stepped aside?
const settling = (game, pl, i) => bubble_of(game, pl, i) === BUBBLE_SETTLE && !sign_aside(pl, i);

// Does creature k stand in the picture where he can see her: her whole tile in the view, not hidden, inside the sight of the hour?
function in_picture(port, sc, pl, k) {
  const x = (pl.cr_x[k] + APRON) * TILE - port.x, y = (pl.cr_y[k] + APRON) * TILE - port.y;
  if (pl.cr_hide[k] !== 0 || x < 0 || y < 0 || x + TILE > VIEW_W || y + TILE > VIEW_H) return false;
  const reach = sc.wl === undefined ? 0 : sc.wl.d2;
  const dx = pl.cr_x[k] - sc.game.x, dy = pl.cr_y[k] - sc.game.y;
  return reach === 0 || dx * dx + dy * dy <= reach;
}

// The one in the picture nearest to him that `wears` a mark (the first of the list on a tie), or -1.
function nearest_of(port, sc, pl, wears) {
  const game = sc.game;
  let best = -1;
  let best_d = Infinity;
  for (let k = 0; k < pl.cr_n; k++) {
    const away = Math.max(Math.abs(pl.cr_x[k] - game.x), Math.abs(pl.cr_y[k] - game.y));
    if (away < best_d && wears(sc, pl, k) && in_picture(port, sc, pl, k)) { best_d = away; best = k; }
  }
  return best;
}

// Which settling one wears the four squares: the one whose name shows (sc.st.tag, a creature's id) when she settles, else the nearest
// settling one in the picture. The others wear their bubble only. While the named one plays a habit nobody wears them (-1): he watches her.
function pips_holder(port, sc, pl) {
  const named = named_shown(port, sc, pl);
  return named >= 0 && pl.cr_hab[named] !== HAB_NONE ? -1 : holder(port, sc, pl, settles);
}

// The one whose name shows (sc.st.tag, a creature's id), when she stands in the picture; else -1.
function named_shown(port, sc, pl) {
  const named = pl.cr_id.indexOf(sc.st === undefined ? -1 : sc.st.tag);
  return named >= 0 && named < pl.cr_n && in_picture(port, sc, pl, named) ? named : -1;
}

// Who wears a mark only one wears: the one whose name shows when she `wears` it, else the nearest in the picture who does.
function holder(port, sc, pl, wears) {
  const named = named_shown(port, sc, pl);
  return named >= 0 && wears(sc, pl, named) ? named : nearest_of(port, sc, pl, wears);
}

const settles = (sc, pl, k) => settling(sc.game, pl, k);
// The partner's "~" is for one her calm reaches who is not drawn curled (her curl state, or asleep at her bed: fx.curled).
const curled = (sc, pl, k) => pl.cr_st[k] === ST_CURL || (sc.fx !== undefined && ((sc.fx.curled >> k) & 1) === 1);
const calmed = (sc, pl, k) => bubble_of(sc.game, pl, k) === BUBBLE_PARTNER && !curled(sc, pl, k);

// Her bubble over her picture (a Wickle's steps aside: sign_aside), or the fruit bubble at her mouth.
function bubble_draw(port, sc, i, x, y) {
  const pl = game_here(sc.game);
  const bubble = bubble_of(sc.game, pl, i);
  if (bubble === NO_BUBBLE || (bubble === BUBBLE_SETTLE && sign_aside(pl, i))) return;
  if (bubble === BUBBLE_PARTNER && holder(port, sc, pl, calmed) !== i) return;   // one "~" in a herd
  const pic = sc.marks.bubble[bubble];
  const fruit = bubble === BUBBLE_FRUIT && has_mouth(pl.cr_sp[i]);
  const lift = Number(bubble === BUBBLE_NOTICE) * NOTICE_LIFT[pl.cr_sp[i]];
  const at = fruit ? mouth_at(pl, i, pic, x, y) : { x: x + BUBBLE_DX, y: y + BUBBLE_DY - lift };
  glint_blit(port, pic, at.x, at.y, null);
}

function bubbles_draw(port, sc, i, x, y) {
  const pl = game_here(sc.game);
  bubble_draw(port, sc, i, x, y);
  if (pips_holder(port, sc, pl) === i) {
    const lit = Math.min(PIPS, Math.floor(pl.cr_calm[i] / CALM_PER_PIP));
    for (let k = 0; k < PIPS; k++) {
      glint_blit(port, k < lit ? sc.marks.pip_on : sc.marks.pip_off, x + PIP_DX + k * PIP_STEP, y - sc.sunk + PIP_DY, null);
    }
  }
  const wet = pl.cr_wet[i] !== 0 && pl.cr_st[i] !== ST_SHAKE && !air_shaken(pl, i);
  if (wet) drop_draw(port, sc, i, x, y);
}

// The wet drop on her head: on the side she faces, and lower on a Tuikis drawn curled.
function drop_draw(port, sc, i, x, y) {
  const pl = game_here(sc.game);
  const pic = sc.marks.drop;
  const dx = pl.cr_face[i] < 0 ? CREATURE_SIZE - DROP_DX - pic.width : DROP_DX;
  const dy = DROP_DY + (curled(sc, pl, i) ? DROP_CURL_LOWER[pl.cr_sp[i]] : 0);
  glint_blit(port, pic, x + dx, y + dy, null);
}

// One flee line: FLEE_W pixels of bone from the place pixel (x, y), inside the view.
function flee_line(port, x, y) {
  const view_y = y - port.y;
  if (view_y < 0 || view_y >= VIEW_H) return;
  for (let i = 0; i < FLEE_W; i++) {
    const view_x = x + i - port.x;
    if (view_x >= 0 && view_x < VIEW_W) port.pixels[view_y * VIEW_W + view_x] = FLEE_COLOUR;
  }
}

// The glint over a Tuikis that glows: at her tail, and for her dig up beside the corner of the brackets, clear of her face.
// sc.ember is 1 when her tail ember was just drawn over her (render/ember.mjs): it takes the glint's place.
function glow_glint(port, sc, i, x, y) {
  const pl = game_here(sc.game);
  if (glowing_of(pl, i) === 0 || pl.cr_sp[i] !== SP_TUIKIS || sc.ember === 1 || sc.glint === null) return;
  const dig = pl.cr_hab[i] === HAB_DIG;
  glint_blit(port, sc.glint, x + (dig ? DIG_GLINT_DX : GLOW_DX), y + (dig ? DIG_GLINT_DY : GLOW_DY), null);
}

// While the day changes over to or from the night, the clear or dusk picture still shows her; she is hidden at night past the night's sight
// (the sight the night picture of the change keeps), and so is her sign: no bubble, pips, glint, corner marks or name tag hangs over a
// creature the night hides. `cross`: light.night_cross of the frame (light.mjs night_cross_of).
export function past_night_sight(sc, pl, i, cross) {
  if (cross !== 1) return false;
  const dx = pl.cr_x[i] - sc.game.x, dy = pl.cr_y[i] - sc.game.y;
  return dx * dx + dy * dy > sc.wl.night_d2;
}

// Does a creature stand on tile (x, y) of the place and the night hide her? Her corner marks (world.mjs over_draw) are hidden with her.
export function sign_tile_hidden(sc, x, y) {
  const pl = game_here(sc.game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_x[i] === x && pl.cr_y[i] === y && past_night_sight(sc, pl, i, sc.light.night_cross)) return true;
  }
  return false;
}

// (x, y): her drawn picture's place; sc.sunk: how far it is drawn down into grass (the settling pips hang from her tile's foot, not sunk).
export function wild_marks_draw(port, sc, i, x, y) {
  const pl = game_here(sc.game);
  if (past_night_sight(sc, pl, i, sc.light.night_cross)) return;
  if (sc.marks !== null) bubbles_draw(port, sc, i, x, y);
  glow_glint(port, sc, i, x, y);
  if (pl.cr_st[i] !== ST_FLEE || sc.rest === 1) return;
  const lines_x = pl.cr_face[i] < 0 ? x + FLEE_RIGHT_DX : x + FLEE_LEFT_DX;
  for (let k = 0; k < FLEE_LINES; k++) flee_line(port, lines_x, y + FLEE_FIRST_DY + k * FLEE_STEP_DY);
}
