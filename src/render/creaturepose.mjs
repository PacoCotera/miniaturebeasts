// Which baked picture a wild creature shows (world.mjs draws it): the Loika's, Untuva's, Tuikis's and Rupar's own eat and curled
// frames, and the Azkon's curled frames.
import { SP_LOIKA, SP_AZKON, SP_UNTUVA, SP_TUIKIS, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import { eat_vector, near_dx, near_dy } from './eat-fruit.mjs';
import { wickle_drop, wickle_in_grass, lean_of } from './wild-motion.mjs';
import { game_here } from '../state/game.mjs';
import { tdig_head } from './tuikis-dig.mjs';
import { pic_of, port_blit } from './blit.mjs';
import { wl_sprite_table } from './weather.mjs';
import { TILE, APRON, FRUIT_W, FRUIT_H, FRUIT_GROUND_DX, FRUIT_GROUND_DY } from '../data/walk.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { WILD_DRINK_LEAN_X, WILD_DRINK_LEAN_Y, WICKLE_DRINK_LEAN_X } from '../data/effects.mjs';

// The eat frames of a kind: the Untuva's, the Tuikis's, the Azkon's, the Rupar's, the Tuliko's or the Loika's.
function eat_art(art, kind) {
  if (kind === SP_TULIKO) return art.creature_tuliko_eat;
  if (kind === SP_AZKON) return art.creature_azkon_eat;
  if (kind === SP_UNTUVA) return art.creature_untuva_eat;
  if (kind === SP_RUPAR) return art.creature_rupar_eat;
  return kind === SP_TUIKIS ? art.creature_tuikis_eat : art.creature_eat;
}

// The drink frames of a kind: the Peplos's, the Wickle's or the Tuikis's.
function drink_art(art, kind) {
  if (kind === SP_WICKLE) return art.creature_wickle_drink;
  return kind === SP_PEPLOS ? art.creature_peplos_drink : art.creature_tuikis_drink;
}

// The flee frames of a kind: the Tuikis's own, the Loika's for the others.
function flee_art(art, kind) {
  return kind === SP_TUIKIS ? art.creature_tuikis_flee : art.creature_flee;
}
// The picture of a pose that lies or settles: the Tuliko's hop or air, the Wickle's gaze, the Rupar's sun, the Peplos's frames.
const settled_art = (art, pose) => (pose.hop >= 0 ? art.creature_tuliko_hop[pose.hop]
  : pose.air >= 0 ? art.creature_tuliko_air[pose.air]
  : pose.gaze >= 0 ? art.creature_wickle_gaze[pose.gaze]
  : pose.slat >= 0 ? art.creature_rupar_slat[pose.slat]
  : pose.bounce >= 0 ? art.creature_peplos_bob[pose.bounce] : art.creature_peplos_settled[pose.settled]);

// The picture of a pose that is not the step frame: drink (the Tuikis's or the Peplos's at a dew cup), settled (the Peplos), eat,
// alert, shake, else the frame itself.
export function pose_or(art, pose, frame, kind) {
  if (tdig_head(pose.tdig) === 1) return art.creature_tuikis_dig.head;   // a Tuikis's head is in (render/tuikis-dig.mjs)
  if (pose.drink >= 0) return drink_art(art, kind)[pose.drink];
  if (Math.max(pose.settled, pose.slat, pose.bounce, pose.gaze, pose.air, pose.hop) >= 0) return settled_art(art, pose);
  if (pose.eat >= 0) return eat_art(art, kind)[pose.eat];
  if (pose.alert >= 0) return art.creature_alert[pose.alert];
  if (pose.flinch >= 0) return art.creature_untuva_flinch[pose.flinch];   // 0 her flinch, 1 her sniff
  if (pose.planted >= 0) return art.creature_azkon_planted[pose.planted];
  if (pose.flee >= 0) return flee_art(art, kind)[pose.flee];
  return pose.shake >= 0 ? art.creature_shake[pose.shake] : frame;
}

// Does the kind have curled frames of its own (the others fall to the Loika's in curl_art, which is wrong for a partner)?
export function curl_own(kind) {
  return kind === SP_LOIKA || kind === SP_AZKON || kind === SP_TUIKIS || kind === SP_UNTUVA || kind === SP_RUPAR
    || kind === SP_PEPLOS || kind === SP_WICKLE || kind === SP_TULIKO ? 1 : 0;
}

// The curled frames of a sleeper: the saddled one's, the Untuva's, the Azkon's, the Tuikis's, the Rupar's, the Tuliko's or the Loika's.
export function curl_art(art, kind, saddled) {
  if (saddled) return art.creature_saddled_curl;
  if (kind === SP_AZKON) return art.creature_azkon_curl;
  if (kind === SP_TUIKIS) return art.creature_tuikis_curl;
  if (kind === SP_RUPAR) return art.creature_rupar_curl;
  if (kind === SP_PEPLOS) return art.creature_peplos_curl;
  if (kind === SP_WICKLE) return art.creature_wickle_curl;
  if (kind === SP_TULIKO) return art.creature_tuliko_curl;
  return kind === SP_UNTUVA ? art.creature_untuva_curl : art.creature_curl;
}

// The row under her lowest pixel in the picture `pixels` (size x size): her soles' line. Kept for each picture.
const soles = new WeakMap();
function sole_line(pixels, size) {
  let line = soles.get(pixels);
  if (line === undefined) {
    line = size;
    while (line > 0 && !pixels.subarray(size * (line - 1), size * line).some((pixel) => pixel !== 0)) line -= 1;
    soles.set(pixels, line);
  }
  return line;
}

// How many rows of her picture `pixels` (size x size) are drawn when she is drawn lower (`lean`, drink_lean) in the grass: the rows
// that fall below the line her soles stand on out of the grass are not, she sinks into it. All of them for the others.
export const sunk_height = (pixels, size, lean) => (lean.sink === 1 ? sunk_by(pixels, size, lean.y) : size);

// The same for a picture drawn `drop` pixels lower: the rows above the line its soles stand on, less the drop.
export const sunk_by = (pixels, size, drop) => Math.max(0, Math.min(size, sole_line(pixels, size) - drop));

// Does creature i lean toward the cup at `slot`? At her flowers the Peplos's cr_fid is a default or stale slot, not a cup she walked to:
// she leans only toward a cup beside her. The Wickle (drawn from the side) only toward one east or west of her.
function leans_to(lv, pl, i, slot) {
  const dx = Math.abs(lv.feat_x[slot] - pl.cr_x[i]);
  const dy = Math.abs(lv.feat_y[slot] - pl.cr_y[i]);
  if (pl.cr_sp[i] === SP_PEPLOS) return dx + dy === 1 ? 1 : 0;
  return pl.cr_sp[i] !== SP_WICKLE || (dx === 1 && dy === 0) ? 1 : 0;
}

// Where a Tuikis or a Wickle drinking or an Azkon eating fruit is drawn from her tile (the Wickle also lower in tall grass: sink 1, the
// rows below her soles' line are not drawn). The drinker goes toward her cup (cr_fid keeps its place in the level's list): her `lean`
// (0 to 1) of WILD_DRINK_LEAN_X pixels east or west (the Wickle's frames stand 20 px from the cup, the signed look is 3:
// WICKLE_DRINK_LEAN_X), else of WILD_DRINK_LEAN_Y pixels north or south (not the Wickle). The eater goes by the vector from her mouth to
// her fruit (eat-fruit.mjs). Only what is drawn moves, never her tile. Returns { x, y, sink, top, asleep, grass }
// (the same object each time; creature_draw sets top, the row her lowered picture is drawn from).
const DRINK_LEAN_X = [WILD_DRINK_LEAN_X, WICKLE_DRINK_LEAN_X];   // by sink: the others', the Wickle's
const leaned = { x: 0, y: 0, sink: 0, top: 0, asleep: 0, grass: 0 };
export function drink_lean(lv, pl, i, pose) {
  leaned.x = 0;
  leaned.y = wickle_drop(lv, pl, i, pose);   // 0 for any but the Wickle
  leaned.sink = Number(pl.cr_sp[i] === SP_WICKLE);
  leaned.asleep = pose.asleep;
  leaned.grass = wickle_in_grass(lv, pl, i, pose);
  if (pose.eat >= 0 && pose.lean > 0) {   // an Azkon eating fruit beside her (eat-fruit.mjs)
    eat_vector(pose.face, pose.side, leaned, lean_of(pl.cr_sp[i]));
    leaned.x = Math.round(leaned.x * pose.lean);
    leaned.y = Math.round(leaned.y * pose.lean);
    return leaned;
  }
  const slot = pl.cr_fid[i];
  if (pose.drink < 0 || slot < 0 || slot >= lv.feat_n || lv.feat_kind[slot] !== FEAT_CUP) return leaned;
  if (leans_to(lv, pl, i, slot) === 0) return leaned;
  const dx = Math.sign(lv.feat_x[slot] - pl.cr_x[i]);
  if (dx !== 0) leaned.x = Math.round(dx * DRINK_LEAN_X[leaned.sink] * pose.lean);
  else leaned.y += Math.round(Math.sign(lv.feat_y[slot] - pl.cr_y[i]) * WILD_DRINK_LEAN_Y * (1 - leaned.sink) * pose.lean);
  return leaned;
}

// Draws the fruit an Azkon or a Tuliko eats (pose.ghost, wild-motion.mjs), on the tile beside her that it lay on, through the light the
// fruit on the ground has. It sinks (lean.drop) pixels as she leans in, so that at her bite it lies at her mouth's line and not above it.
export function ghost_draw(port, art, sc, i, pose) {
  if (pose.ghost === 0 || pose.eat < 0) return;
  const pl = game_here(sc.game);
  const x = pl.cr_x[i] + near_dx(pose.ghost) + APRON, y = pl.cr_y[i] + near_dy(pose.ghost) + APRON;
  const picture = pic_of(art.fruit, FRUIT_W, FRUIT_H, false);
  const table = wl_sprite_table(sc.wl, x, y, port.x, sc.light.art);
  const drop = Math.round(lean_of(pl.cr_sp[i]).drop * pose.lean);
  port_blit(port, x * TILE + FRUIT_GROUND_DX, y * TILE + FRUIT_GROUND_DY + drop, picture, table);
}
