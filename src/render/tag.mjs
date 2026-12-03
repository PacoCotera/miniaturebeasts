// Where the wild one's name tag stands (the reference's tagSpot, index.html :5939-5972): under her own feet, centred; when a thing it may
// not cover is in the way it slides down in steps and sideways, never
// toward a neighbour's side; above her only when no place below is clear. What a tag may not cover: the other wild ones, the pawn, the
// pods, the stones and the fruit lying on the ground, each with a margin.
// Pure: the record in, rectangles in screen pixels out. The tag itself is drawn by ui/nametag.mjs.
import { TILE, APRON, BAR_H, PAWN_DX, PAWN_DY, FEAT_MAX } from '../data/walk.mjs';
import { CR_MAX, LOIKA_SIZE, LOIKA_FRAME_IDLE } from '../data/creatures.mjs';
import { FRUIT_PLACE_MAX, WORLD_POD_MAX } from '../data/hold.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { TAG_H, TAG_PTR, TAG_MARGIN, TAG_SLIDE, TAG_VIEW_X0, TAG_VIEW_Y0, TAG_VIEW_X1, TAG_VIEW_Y1 } from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { wild_pose } from './fx.mjs';
import { strike_warned_tile, strike_stray_tile } from '../state/read-strike.mjs';
import { creature_seen, find_seen, put_seen } from './world.mjs';

const POINTER_W = 2;
const SLIDE_ROWS = 6;                                         // the tag may sit 0 to 5 slides lower than its first place
const SLIDE_SIDES = 5;                                        // and 0, 1 or 2 slides to either side
const TRY_N = SLIDE_ROWS * SLIDE_SIDES;
const BLOCK_MAX = CR_MAX + 1 + FEAT_MAX + FRUIT_PLACE_MAX + WORLD_POD_MAX + 3;   // the creatures, the pawn, the stones, the fruit, the pods, the warned strike's tile, the stray's, the message box

// The places to try below her, nearest first (a slide down counts as much as a slide aside): the reference sorts its list of tries by dy +
// |d|, the first of equals first.
const try_dy = new Int8Array(TRY_N);
const try_dx = new Int8Array(TRY_N);
{
  const order = [];
  for (let r = 0; r < SLIDE_ROWS; r++) for (const s of [0, 1, -1, 2, -2]) order.push([r * TAG_SLIDE, s * TAG_SLIDE]);
  order.sort((a, b) => a[0] + Math.abs(a[1]) - b[0] - Math.abs(b[1]));
  order.forEach((t, i) => { try_dy[i] = t[0]; try_dx[i] = t[1]; });
}

const block = new Int16Array(BLOCK_MAX * 4);                  // x, y, w, h of each rectangle the tag keeps clear of
let block_n = 0;

export function tag_new() {
  return { px: 0, py: 0, pw: 0, ph: 0, x: 0, y: 0, w: 0, h: 0 };
}

// What the tag is asked from, made once by its caller and filled before each ask: sc the scene the world was drawn from (the game, the level, the
// effects, the veil and the lamp), art her pictures, cam the camera, self her place in the creature list, name_w her name's width in screen
// pixels, now and motion the frame clock, msg the message box's rectangle on the screen ({ x, y, w, h }; h 0 when there is no box). render/ may
// not read ui/, so the ui side that owns the box fills msg.
export function tag_in_new() {
  return { sc: null, art: null, cam: null, self: 0, name_w: 0, now: 0, motion: 0, msg: { x: 0, y: 0, w: 0, h: 0 } };
}

// A rectangle to keep clear: the thing's box from (x0, y0) to (x1, y1) relative to its tile's corner (cx, cy), never smaller than the tile,
// and the margin round it.
function block_add(cx, cy, x0, y0, x1, y1) {
  block_put(cx + Math.min(0, x0) - TAG_MARGIN, cy + Math.min(0, y0) - TAG_MARGIN, Math.max(TILE, x1) - Math.min(0, x0) + 2 * TAG_MARGIN, Math.max(TILE, y1) - Math.min(0, y0) + 2 * TAG_MARGIN);
}

// A rectangle to keep clear as it is, with no margin.
function block_put(x, y, w, h) {
  const o = block_n * 4;
  block[o] = x;
  block[o + 1] = y;
  block[o + 2] = w;
  block[o + 3] = h;
  block_n++;
}

const meets = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

function block_meets(x, y, w, h) {
  for (let b = 0; b < block_n; b++) if (meets(x, y, w, h, block[b * 4], block[b * 4 + 1], block[b * 4 + 2], block[b * 4 + 3])) return 1;
  return 0;
}

function in_view(x, y, w, h) {
  return x >= TAG_VIEW_X0 && y >= TAG_VIEW_Y0 && x + w - 1 <= TAG_VIEW_X1 && y + h - 1 <= TAG_VIEW_Y1 ? 1 : 0;
}

// The row of her picture where she starts (its first row that is not clear), the tag's place when it goes above her.
function picture_top(art) {
  const pic = art.loika[LOIKA_FRAME_IDLE];
  for (let y = 0; y < LOIKA_SIZE; y++) for (let x = 0; x < LOIKA_SIZE; x++) if (pic[y * LOIKA_SIZE + x] !== 0) return y;
  return LOIKA_SIZE;
}

// The tile corner of place pixel (px, py) on the screen.
const screen_x = (px, cam) => px - cam.x;
const screen_y = (py, cam) => BAR_H + py - cam.y;

// The pawn and the other wild ones that are not hiding and are within sight (the reference's `k.inS`: the distance, not the veil: a wild one shows
// under the veil too, and creature_seen is that distance): each with the room its bubble, pips and flee lines take (creature `self` is the tag's own).
function actors_block(inp) {
  const { sc, cam } = inp;
  const pl = game_here(sc.g);
  for (let i = 0; i < pl.cr_n; i++) {
    if (i === inp.self || pl.cr_hide[i] !== 0 || creature_seen(sc, pl.cr_x[i], pl.cr_y[i]) !== 1) continue;
    const p = wild_pose(sc.fx, sc.g, i, inp.now, inp.motion);
    block_add(screen_x(p.x, cam), screen_y(p.y, cam), PAWN_DX - 4, PAWN_DY - 9, PAWN_DX + 36, PAWN_DY + 36);
  }
  block_add(screen_x(sc.fx.pl.x, cam), screen_y(sc.fx.pl.y, cam), PAWN_DX, PAWN_DY - 6, PAWN_DX + 32, PAWN_DY + 32);   // the pawn, with the fruit he carries
}

// The tile (tx, ty) of the picture, apron counted, with its margin: what stands on it is drawn.
function tile_zone(cam, tx, ty) {
  block_add(screen_x(tx * TILE, cam), screen_y(ty * TILE, cam), 0, 0, TILE, TILE);
}

// The same when the explorer sees what stands there.
function tile_block(sc, cam, tx, ty) {
  if (find_seen(sc, tx, ty) === 1) tile_zone(cam, tx, ty);
}

// The pods, the stones and the fruit lying on the ground, where they are in sight; fruit he put down also where only the sight reaches (put_seen:
// the veil does not hide it). The reference also keeps clear of the cave's crack ('d', with the ring round it once seen) and the lime pods ('i'):
// the rewrite's level has one kind for what a cave holds ('g', 'd' and 'n', FEAT_CAVE) and none for 'i', and nothing says whether the crack was seen,
// so they are left out until the state holds them.
function finds_block(sc, cam) {
  const pl = game_here(sc.g);
  for (let i = 0; i < pl.pod.n; i++) if (pl.pod.hid[i] === 0) tile_block(sc, cam, pl.pod.x[i] + APRON, pl.pod.y[i] + APRON);
  for (let s = 0; s < sc.lv.feat_n; s++) if (sc.lv.feat_kind[s] === FEAT_STONE) tile_block(sc, cam, sc.lv.feat_x[s] + APRON, sc.lv.feat_y[s] + APRON);
  for (let i = 0; i < pl.fruit.n; i++) {
    const tx = pl.fruit.x[i] + APRON;
    const ty = pl.fruit.y[i] + APRON;
    if ((pl.fruit.put[i] === 1 ? put_seen(sc, tx, ty) : find_seen(sc, tx, ty)) === 1) tile_zone(cam, tx, ty);
  }
}

const aimed = { x: 0, y: 0 };

// The tile a warned strike is aimed at and the tile a stray is aimed at, one turn before the bolt: a tile each, no margin. The tile is the place's own, apron not counted.
function strikes_block(sc, cam) {
  const s = sc.g.strike;
  if (strike_warned_tile(s, sc.g.cell, aimed) === 1) block_put(screen_x((aimed.x + APRON) * TILE, cam), screen_y((aimed.y + APRON) * TILE, cam), TILE, TILE);
  if (strike_stray_tile(s, sc.g.cell, aimed) === 1) block_put(screen_x((aimed.x + APRON) * TILE, cam), screen_y((aimed.y + APRON) * TILE, cam), TILE, TILE);
}

// The message box, as the reference's msgGeom gives it: no margin, and nothing when the box is empty.
function message_block(msg) {
  if (msg.h > 0) block_put(msg.x, msg.y, msg.w, msg.h);
}

// Everything the tag keeps clear of, but the wild one it belongs to (creature `self`).
function blocks_fill(inp) {
  block_n = 0;
  actors_block(inp);
  finds_block(inp.sc, inp.cam);
  strikes_block(inp.sc, inp.cam);
  message_block(inp.msg);
}

// The pointer and the panel both inside the view and clear of every block.
function spot_clear(o) {
  return in_view(o.px, o.py, o.pw, o.ph) && in_view(o.x, o.y, o.w, o.h) && block_meets(o.px, o.py, o.pw, o.ph) === 0 && block_meets(o.x, o.y, o.w, o.h) === 0 ? 1 : 0;
}


// Sets out to the tag of creature inp.self and returns 1, or returns 0 when no place is clear. The pointer is out.p*, the panel out.x, y, w, h;
// screen pixels.
export function tag_spot(out, inp) {
  const pose = wild_pose(inp.sc.fx, inp.sc.g, inp.self, inp.now, inp.motion);
  const x0 = screen_x(pose.x, inp.cam);
  const y0 = screen_y(pose.y, inp.cam);
  const w = inp.name_w + 10;
  const half = TILE >> 1;
  const foot = Math.max(TILE - 1, PAWN_DY + 33) + TAG_MARGIN;   // the row below her feet and the ring round them
  blocks_fill(inp);
  out.pw = POINTER_W;
  out.ph = TAG_PTR;
  out.w = w;
  out.h = TAG_H;
  out.px = x0 + half - 1;
  for (let t = 0; t < TRY_N; t++) {
    out.py = y0 + foot + 1 + try_dy[t];
    out.x = x0 + half - (w >> 1) + try_dx[t];
    out.y = out.py + TAG_PTR;
    if (spot_clear(out) === 1) return 1;
  }
  const top = PAWN_DY + picture_top(inp.art);
  out.py = y0 + top - TAG_MARGIN - TAG_PTR;
  out.x = x0 + half - (w >> 1);
  out.y = out.py - TAG_H;
  return spot_clear(out);
}
