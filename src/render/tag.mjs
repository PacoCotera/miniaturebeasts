// Where the wild one's name tag stands (the reference's tagSpot, index.html :5939-5972): under her own feet, centred; when a thing it may
// not cover is in the way it slides down in steps and sideways, never toward a neighbour's side; above her only when no place below is
// clear. What a tag may not cover: the other wild ones, the pawn, the pods, the stones and the fruit lying on the ground (each with a
// margin), the tile a warned strike or a stray is aimed at, and the message box.
// Pure: the record in, rectangles in screen pixels out. The tag itself is drawn by ui/nametag.mjs.
import { TILE, APRON, BAR_H, PAWN_DX, PAWN_DY, FEAT_MAX } from '../data/walk.mjs';
import { CR_MAX, CREATURE_SIZE } from '../data/creatures.mjs';
import { FRUIT_PLACE_MAX, WORLD_POD_MAX } from '../data/hold.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import {
  TAG_H, TAG_PTR, TAG_MARGIN, TAG_TRY_N, TAG_TRY_DY, TAG_TRY_DX, TAG_VIEW_X0, TAG_VIEW_Y0, TAG_VIEW_X1, TAG_VIEW_Y1,
} from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { strike_warned_tile, strike_stray_tile } from '../state/strike.mjs';
import { wild_pose } from './fx.mjs';
import { bubble_shown, past_night_sight } from './wild-marks.mjs';
import { rect } from './blit.mjs';
import { creature_seen, find_seen, put_seen } from './veil.mjs';

const POINTER_W = 2;
const GAP = 2;                                              // the faced label beside or above her: this far from her picture
const ALERT_H = 9;                                           // the "!" or the sleep "z" above her head, when she shows it
const SHIFT = Int8Array.from([0, -4, 4, -8, 8, -12, 12]);    // beside her, level with her body: the shifts to try, nearest first
const ABOVE_NEAR = TILE >> 1;                               // above her, clear of the others: this far to a side at most
const NEAR_MARGIN = 2;                                      // the room kept round a neighbour in that round (TAG_MARGIN in the first)
const ROW_UP = ALERT_H + NEAR_MARGIN;                       // the higher row over her head: clear of the tiles beside her, their margin too
const FOOT = Math.max(TILE - 1, PAWN_DY + 33) + TAG_MARGIN;   // the row below her feet and the ring round them
// The creatures, the pawn, the stones, the fruit, the pods, the warned strike's tile, the stray's tile and the message box.
const BLOCK_MAX = CR_MAX + 1 + FEAT_MAX + FRUIT_PLACE_MAX + WORLD_POD_MAX + 3;

const block = new Int16Array(BLOCK_MAX * 4);                // x, y, w, h of each rectangle the tag keeps clear of
let block_n = 0;

export function tag_new() {
  // kept_*: the faced label's spot as picked (in place pixels), who it was picked for, where they stood, and the lift it was picked with.
  return {
    px: 0, py: 0, pw: 0, ph: 0, x: 0, y: 0, w: 0, h: 0,
    kept: 0, kept_id: 0, kept_cx: 0, kept_cy: 0, kept_tx: 0, kept_ty: 0, kept_lift: 0, kept_relaxed: 0, kept_cam_x: 0, kept_cam_y: 0,
  };
}

// What the tag is asked from, made once by its caller and filled before each ask: sc the scene the world was drawn from (the game, the
// level, the effects, the veil and the lamp), art her pictures, cam the camera, self her place in the creature list, name_w her name's
// width in screen pixels, now and motion the frame clock, msg the message box's rectangle on the screen ({ x, y, w, h }; h 0 when there
// is no box), her the rectangle of her whole picture (the "!" too when shown) and the pawn's middle, which the faced label keeps clear of
// (filled by tag_spot). render/ may not read ui/, so the ui side that owns the box fills msg.
export function tag_in_new() {
  const her = { x: 0, y: 0, w: CREATURE_SIZE, h: CREATURE_SIZE, mid_y: 0, pawn_x: 0 };
  const msg = { x: 0, y: 0, w: 0, h: 0 };
  return { sc: null, art: null, cam: null, self: 0, faced: 0, clear_only: 0, night_cross: 0, name_w: 0, now: 0, motion: 0, msg, her };
}

// A rectangle to keep clear as it is, with no margin.
function block_put(x, y, width, height) {
  const at = block_n * 4;
  block[at] = x;
  block[at + 1] = y;
  block[at + 2] = width;
  block[at + 3] = height;
  block_n++;
}

// A thing's box ({ left, top, right, bottom }) relative to its tile's corner `corner` ({ x, y }, screen pixels), never smaller than the
// tile, and the margin round it.
function block_add(corner, box, margin) {
  const left = Math.min(0, box.left);
  const top = Math.min(0, box.top);
  block_put(
    corner.x + left - margin, corner.y + top - margin, Math.max(TILE, box.right) - left + 2 * margin,
    Math.max(TILE, box.bottom) - top + 2 * margin
  );
}

// Does the rectangle `box` ({ x, y, w, h }) meet rectangle `block_i` of the list to keep clear?
function box_meets(box, block_i) {
  const at = block_i * 4;
  const apart_x = box.x >= block[at] + block[at + 2] || block[at] >= box.x + box.w;
  const apart_y = box.y >= block[at + 1] + block[at + 3] || block[at + 1] >= box.y + box.h;
  return !apart_x && !apart_y;
}

// Does the rectangle meet any rectangle to keep clear?
function block_meets(box) {
  for (let block_i = 0; block_i < block_n; block_i++) if (box_meets(box, block_i)) return 1;
  return 0;
}

function in_view(x, y, width, height) {
  return x >= TAG_VIEW_X0 && y >= TAG_VIEW_Y0 && x + width - 1 <= TAG_VIEW_X1 && y + height - 1 <= TAG_VIEW_Y1 ? 1 : 0;
}

// The tile corner of place pixel (px, py) on the screen.
const screen_x = (px, cam) => px - cam.x;
const screen_y = (py, cam) => BAR_H + py - cam.y;

// His partner and the other wild ones that are not hiding and are within sight (the reference's `k.inS`: the distance, not the veil, for a
// wild one shows under the veil too, and creature_seen is that distance): each with the room its bubble, pips and flee lines take
// (creature `self` is the tag's own).
function actors_block(inp, margin) {
  const { sc, cam } = inp;
  const pl = game_here(sc.game);
  for (let i = 0; i < pl.cr_n; i++) {
    if (i === inp.self || pl.cr_hide[i] !== 0 || creature_seen(sc, pl.cr_x[i], pl.cr_y[i]) !== 1) continue;
    const pose = wild_pose(sc.fx, sc.game, i, inp.now, inp.motion);
    const box = { left: PAWN_DX - 4, top: PAWN_DY - 9, right: PAWN_DX + 36, bottom: PAWN_DY + 36 };
    block_add({ x: screen_x(pose.x, cam), y: screen_y(pose.y, cam) }, box, margin);
  }
  if (sc.game.partner < 0 || pl.pt_x < 0) return;   // his partner, where she stands in the place
  const body = { left: PAWN_DX, top: PAWN_DY, right: PAWN_DX + 32, bottom: PAWN_DY + 32 };
  block_add({ x: screen_x((pl.pt_x + APRON) * TILE, cam), y: screen_y((pl.pt_y + APRON) * TILE, cam) }, body, margin);
}

// The pawn, with the fruit he carries.
function pawn_block(sc, cam) {
  const pawn = sc.fx.pl;
  const with_fruit = { left: PAWN_DX, top: PAWN_DY - 6, right: PAWN_DX + 32, bottom: PAWN_DY + 32 };
  block_add({ x: screen_x(pawn.x, cam), y: screen_y(pawn.y, cam) }, with_fruit, TAG_MARGIN);
}

// The tile (tx, ty) of the picture, apron counted, with its margin: what stands on it is drawn.
function tile_zone(cam, tx, ty) {
  const whole = { left: 0, top: 0, right: TILE, bottom: TILE };
  block_add({ x: screen_x(tx * TILE, cam), y: screen_y(ty * TILE, cam) }, whole, TAG_MARGIN);
}

// The same when the explorer sees what stands there.
function tile_block(sc, cam, tx, ty) {
  if (find_seen(sc, tx, ty) === 1) tile_zone(cam, tx, ty);
}

// The pods, the stones and the fruit lying on the ground, where they are in sight; fruit he put down also where only the sight reaches
// (put_seen: the veil does not hide it). The reference also keeps clear of the cave's crack ('d', with the ring round it once seen)
// and the lime pods ('i'): the level has no kind for 'i' and nothing says whether the crack (FEAT_CRACK) was seen, so they are left
// out until the state holds them.
function finds_block(sc, cam) {
  const pl = game_here(sc.game);
  for (let i = 0; i < pl.pod.count; i++) if (pl.pod.hid[i] === 0) tile_block(sc, cam, pl.pod.x[i] + APRON, pl.pod.y[i] + APRON);
  for (let feature_i = 0; feature_i < sc.lv.feat_n; feature_i++) {
    if (sc.lv.feat_kind[feature_i] === FEAT_STONE) tile_block(sc, cam, sc.lv.feat_x[feature_i] + APRON, sc.lv.feat_y[feature_i] + APRON);
  }
  for (let i = 0; i < pl.fruit.count; i++) {
    const tx = pl.fruit.x[i] + APRON;
    const ty = pl.fruit.y[i] + APRON;
    if ((pl.fruit.put[i] === 1 ? put_seen(sc, tx, ty) : find_seen(sc, tx, ty)) === 1) tile_zone(cam, tx, ty);
  }
}

const aimed = { x: 0, y: 0 };

// The tile a warned strike is aimed at and the tile a stray is aimed at, one turn before the bolt: a tile each, no margin. The tile is
// the place's own, apron not counted.
function strikes_block(sc, cam) {
  const strike = sc.game.strike;
  if (strike_warned_tile(strike, sc.game.cell, aimed) === 1) {
    block_put(screen_x((aimed.x + APRON) * TILE, cam), screen_y((aimed.y + APRON) * TILE, cam), TILE, TILE);
  }
  if (strike_stray_tile(strike, sc.game.cell, aimed) === 1) {
    block_put(screen_x((aimed.x + APRON) * TILE, cam), screen_y((aimed.y + APRON) * TILE, cam), TILE, TILE);
  }
}

// The message box, as the reference's msgGeom gives it: no margin, and nothing when the box is empty.
function message_block(msg) {
  if (msg.h > 0) block_put(msg.x, msg.y, msg.w, msg.h);
}

// Everything the tag keeps clear of, but the wild one it belongs to (creature `self`).
function blocks_fill(inp) {
  block_n = 0;
  actors_block(inp, TAG_MARGIN);
  pawn_block(inp.sc, inp.cam);
  finds_block(inp.sc, inp.cam);
  strikes_block(inp.sc, inp.cam);
  message_block(inp.msg);
  if (inp.faced === 1) block_put(inp.her.x, inp.her.y, inp.her.w, inp.her.h);
}

// What the faced one's tag keeps clear of when no place is clear of everything: the pawn, the message box and her own picture.
function blocks_fill_faced(inp) {
  block_n = 0;
  pawn_block(inp.sc, inp.cam);
  message_block(inp.msg);
  block_put(inp.her.x, inp.her.y, inp.her.w, inp.her.h);
}

// What the faced one's tag keeps clear of next: every animal (a neighbour's bubble may be touched by the 2 px margin, not covered),
// the pawn, the message box and her own picture; it may cover a stone, a fruit or a pod.
function blocks_fill_animals(inp) {
  blocks_fill_faced(inp);
  actors_block(inp, NEAR_MARGIN);
}

// The pointer and the panel both inside the view and clear of every block.
function spot_clear(spot) {
  if (in_view(spot.px, spot.py, spot.pw, spot.ph) === 0 || in_view(spot.x, spot.y, spot.w, spot.h) === 0) return 0;
  return block_meets(rect(spot.px, spot.py, spot.pw, spot.ph)) === 0 && block_meets(rect(spot.x, spot.y, spot.w, spot.h)) === 0 ? 1 : 0;
}

// Tries the places below her in turn; returns 1 at the first that is clear.
function spot_below(out, x0, y0) {
  const half = TILE >> 1;
  const width = out.w;
  for (let attempt = 0; attempt < TAG_TRY_N; attempt++) {
    out.py = y0 + FOOT + 1 + TAG_TRY_DY[attempt];
    out.x = x0 + half - (width >> 1) + TAG_TRY_DX[attempt];
    out.y = out.py + TAG_PTR;
    if (spot_clear(out) === 1) return 1;
  }
  return 0;
}

// The place below her in turn, then the one above her (with its pointer); returns 1 at the first that is clear.
function spot_find(out, inp, x0, y0) {
  if (spot_below(out, x0, y0) === 1) return 1;
  out.py = y0 + PAWN_DY + inp.art.loika_top - TAG_MARGIN - TAG_PTR;
  out.x = x0 + (TILE >> 1) - (out.w >> 1);
  out.y = out.py - TAG_H;
  return spot_clear(out);
}

// A faced label with no pointer: a plain box at (x, y); its pointer is dropped (zero size at the box's corner).
function spot_plain(out, x, y) {
  out.x = x;
  out.y = y;
  out.px = x;
  out.py = y;
  out.pw = 0;
  out.ph = 0;
  return spot_clear(out);
}

// The faced label beside her, touching her side with a GAP and level with her body (shifted a little up or down when it must): first on
// the side away from the pawn, then the other. A plain box, no pointer. Returns 1 when one is clear.
function spot_beside(out, her) {
  const pawn_left = her.pawn_x < her.x + (her.w >> 1);
  const body = her.mid_y - (TAG_H >> 1);
  for (let side = 0; side < 2; side++) {
    const right = (side === 0) === pawn_left;
    const x = right ? her.x + her.w + GAP : her.x - GAP - out.w;
    for (let shift_i = 0; shift_i < SHIFT.length; shift_i++) if (spot_plain(out, x, body + SHIFT[shift_i]) === 1) return 1;
  }
  return 0;
}

// The faced label above her head (above the "!" when shown), moved sideways by the least that brings it inside the view and clear
// of the pawn and the box. A plain box, no pointer.
function spot_above(out, her) {
  const base_x = her.x + (her.w >> 1) - (out.w >> 1);
  for (let try_i = 0; try_i < 2 * (TAG_VIEW_X1 - TAG_VIEW_X0 + 1); try_i++) {
    const away = try_i >> 1;
    if (spot_plain(out, base_x + ((try_i & 1) === 0 ? -away : away), her.y - GAP - TAG_H) === 1) return 1;
  }
  return 0;
}

// The faced label over her head with its stem pointing down at her middle (above her bubble when one is shown): at most half a tile to a
// side (the stem stays over her middle, so inside the label), in `rows` rows, the second ROW_UP higher. 1 when one is clear.
function spot_over(out, her, rows) {
  const base_x = her.x + (her.w >> 1) - (out.w >> 1);
  const reach = Math.min(ABOVE_NEAR, (out.w >> 1) - POINTER_W - 1);
  out.pw = POINTER_W;
  out.ph = TAG_PTR;
  out.px = her.x + (her.w >> 1) - 1;
  for (let row = 0; row < rows; row++) {
    out.py = her.y - GAP - TAG_PTR - row * ROW_UP;
    out.y = out.py - TAG_H;
    for (let try_i = 0; try_i < 2 * (reach + 1); try_i++) {
      out.x = base_x + ((try_i & 1) === 0 ? -(try_i >> 1) : try_i >> 1);
      if (spot_clear(out) === 1) return 1;
    }
  }
  return 0;
}

// How many rows over her head the label may try: the second, one bubble higher, only when the animals themselves take the first.
function over_rows(out, inp) {
  block_n = 0;
  actors_block(inp, NEAR_MARGIN);
  return spot_over(out, inp.her, 1) === 1 ? 1 : 2;
}

// The faced one, no place clear of everything: first one clear of every animal, the pawn, the box and her own picture (over her head,
// then beside her; it may cover a stone, a fruit or a pod), then today's last resort, not for one with inp.clear_only (she plays or sleeps
// and he does not face her). out.kept_relaxed tells which round it came from.
function pick_faced(out, inp, x0, y0) {
  const her = inp.her;
  her.pawn_x = screen_x(inp.sc.fx.pl.x, inp.cam) + (TILE >> 1);
  const rows = over_rows(out, inp);
  blocks_fill_animals(inp);
  if (spot_over(out, her, rows) === 1 || spot_beside(out, her) === 1) { out.kept_relaxed = 2; return 1; }
  if (inp.clear_only === 1) return 0;
  out.kept_relaxed = 1;
  out.pw = POINTER_W;
  out.ph = TAG_PTR;
  out.px = x0 + (TILE >> 1) - 1;
  blocks_fill_faced(inp);
  if (spot_below(out, x0, y0) === 1) return 1;
  return spot_beside(out, her) === 1 ? 1 : spot_above(out, her);
}

// Picks the tag of creature inp.self: the places below her in turn, then above her; for the faced one it hardly gives up (see tag_spot).
function tag_pick(out, inp, lift) {
  const pose = wild_pose(inp.sc.fx, inp.sc.game, inp.self, inp.now, inp.motion);
  const here = game_here(inp.sc.game);
  // the faced one's spot is kept, so it is taken from her tile, not from her sliding pose
  const x0 = screen_x(inp.faced === 1 ? (here.cr_x[inp.self] + APRON) * TILE : pose.x, inp.cam);
  const y0 = screen_y(inp.faced === 1 ? (here.cr_y[inp.self] + APRON) * TILE : pose.y, inp.cam);
  out.pw = POINTER_W;
  out.ph = TAG_PTR;
  out.w = inp.name_w + 10;
  out.h = TAG_H;
  out.px = x0 + (TILE >> 1) - 1;
  const her = inp.her;
  her.x = x0 + PAWN_DX;
  her.y = y0 + PAWN_DY - lift;
  her.h = CREATURE_SIZE + lift;
  her.mid_y = y0 + PAWN_DY + (CREATURE_SIZE >> 1);
  out.kept_relaxed = 0;   // 1 when the place found may cover the other wild ones and more; 2 when only stones, fruit and pods
  blocks_fill(inp);
  if (spot_find(out, inp, x0, y0) === 1) return 1;
  return inp.faced === 1 ? pick_faced(out, inp, x0, y0) : 0;
}

// Her rectangle, as her tile's: the picture and the lift above her head.
function her_set(inp, cx, cy, lift) {
  const her = inp.her;
  her.x = screen_x((cx + APRON) * TILE, inp.cam) + PAWN_DX;
  her.y = screen_y((cy + APRON) * TILE, inp.cam) + PAWN_DY - lift;
  her.h = CREATURE_SIZE + lift;
  her.mid_y = her.y + lift + (CREATURE_SIZE >> 1);
  her.pawn_x = screen_x(inp.sc.fx.pl.x, inp.cam) + (TILE >> 1);
}

// Is the kept spot still hers: the same creature and width, neither she nor he on another tile, the same lift above her head?
function kept_same(out, inp, cx, cy, lift) {
  const pl = game_here(inp.sc.game);
  if (out.kept !== 1 || out.kept_id !== pl.cr_id[inp.self] || out.w !== inp.name_w + 10) return 0;
  if (out.kept_cx !== cx || out.kept_cy !== cy) return 0;
  const tx = Math.floor(inp.sc.fx.pl.x / TILE);
  const ty = Math.floor(inp.sc.fx.pl.y / TILE);
  return out.kept_tx === tx && out.kept_ty === ty && out.kept_lift === lift ? 1 : 0;
}

// The kept spot, still good? The same creature, neither she nor he on another tile, the same lift above her head, and nothing in it:
// her own picture (as her tile's, her pose and frames do not count), the pawn, the message box and, unless it was picked where they may be
// covered, the other things the tag keeps clear of.
function kept_holds(out, inp, cx, cy, lift) {
  if (kept_same(out, inp, cx, cy, lift) === 0) return 0;
  if (inp.clear_only === 1 && out.kept_relaxed === 1) return 0;   // a spot that may cover animals is not kept for one he does not face
  const dx = out.kept_cam_x - inp.cam.x;
  const dy = out.kept_cam_y - inp.cam.y;
  out.px += dx; out.x += dx; out.py += dy; out.y += dy;
  out.kept_cam_x = inp.cam.x;
  out.kept_cam_y = inp.cam.y;
  her_set(inp, cx, cy, lift);
  if (out.kept_relaxed === 1) blocks_fill_faced(inp);
  else if (out.kept_relaxed === 2) blocks_fill_animals(inp);
  else blocks_fill(inp);
  return spot_clear(out);
}

// Sets out to the tag of creature inp.self and returns 1, or returns 0 when no place is clear. The pointer is out.p*, the panel
// out.x, y, w, h; screen pixels. For the creature he faces (inp.faced 1) it hardly gives up: no clear place, then one that may cover
// the other wild ones, stones, fruit, pods and the strike mark, but clear of every animal: over her head (a stem pointing down at her,
// at most half a tile aside), then beside her; then one that may cover the other wild ones: beside her on the side away from the pawn,
// then the other side, then above her head (plain boxes, no pointer). Never on her own picture, the pawn or the message box, and inside
// the view; else hidden.
// The faced one's spot is picked once and kept while he faces her and neither moves to another tile; picked again when something comes
// into it or her bubble comes or goes. The lift above her head is her bubble's (the "!", the "...", the sleep "z"): the label clears it.
export function tag_spot(out, inp) {
  const pl = game_here(inp.sc.game);
  if (past_night_sight(inp.sc, pl, inp.self, inp.night_cross)) { out.kept = 0; return 0; }   // the night hides her: her name goes with her
  const lift = bubble_shown(inp.sc.game, pl, inp.self) ? ALERT_H : 0;
  if (inp.faced !== 1) { out.kept = 0; return tag_pick(out, inp, lift); }
  if (kept_holds(out, inp, pl.cr_x[inp.self], pl.cr_y[inp.self], lift) === 1) return 1;
  out.kept = 0;
  if (tag_pick(out, inp, lift) === 0) return 0;
  out.kept = 1;
  out.kept_id = pl.cr_id[inp.self];
  out.kept_cx = pl.cr_x[inp.self];
  out.kept_cy = pl.cr_y[inp.self];
  out.kept_tx = Math.floor(inp.sc.fx.pl.x / TILE);
  out.kept_ty = Math.floor(inp.sc.fx.pl.y / TILE);
  out.kept_lift = lift;
  out.kept_cam_x = inp.cam.x;
  out.kept_cam_y = inp.cam.y;
  return 1;
}
