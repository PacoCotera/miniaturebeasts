// Where the wild one's name tag stands (the reference's tagSpot, index.html :5939-5972): under her own feet, centred; when a thing it may not cover is in the way it slides down in steps and sideways, never
// toward a neighbour's side; above her only when no place below is clear. What a tag may not cover: the other wild ones, the pawn, the pods, the stones and the fruit lying on the ground, each with a margin.
// Pure: the record in, rectangles in screen pixels out. The tag itself is drawn by ui/nametag.mjs.
import { TILE, APRON, BAR_H, PAWN_DX, PAWN_DY, FEAT_MAX } from '../data/walk.mjs';
import { CR_MAX, LOIKA_SIZE, LOIKA_FRAME_IDLE } from '../data/creatures.mjs';
import { FRUIT_PLACE_MAX, WORLD_POD_MAX } from '../data/hold.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { TAG_H, TAG_PTR, TAG_MARGIN, TAG_SLIDE, TAG_VIEW_X0, TAG_VIEW_Y0, TAG_VIEW_X1, TAG_VIEW_Y1 } from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { wild_pose } from './fx.mjs';
import { sight_has } from '../rules/sight.mjs';
import { seen_is_seen } from '../rules/seen.mjs';

const POINTER_W = 2;
const SLIDE_ROWS = 6;                                         // the tag may sit 0 to 5 slides lower than its first place
const SLIDE_SIDES = 5;                                        // and 0, 1 or 2 slides to either side
const TRY_N = SLIDE_ROWS * SLIDE_SIDES;
const BLOCK_MAX = CR_MAX + 1 + FEAT_MAX + FRUIT_PLACE_MAX + WORLD_POD_MAX;

// The places to try below her, nearest first (a slide down counts as much as a slide aside): the reference sorts its list of tries by dy + |d|, the first of equals first.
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

// A rectangle to keep clear: the thing's box from (x0, y0) to (x1, y1) relative to its tile's corner (cx, cy), never smaller than the tile, and the margin round it.
function block_add(cx, cy, x0, y0, x1, y1) {
  const o = block_n * 4;
  block[o] = cx + Math.min(0, x0) - TAG_MARGIN;
  block[o + 1] = cy + Math.min(0, y0) - TAG_MARGIN;
  block[o + 2] = Math.max(TILE, x1) - Math.min(0, x0) + 2 * TAG_MARGIN;
  block[o + 3] = Math.max(TILE, y1) - Math.min(0, y0) + 2 * TAG_MARGIN;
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

// Everything the tag keeps clear of, but the wild one it belongs to (creature `self`).
function blocks_fill(g, lv, fx, cam, self, now, motion) {
  const pl = game_here(g);
  block_n = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    if (i === self || sight_has(g, pl.cr_x[i], pl.cr_y[i]) !== 1) continue;
    const p = wild_pose(fx, g, i, now, motion);
    block_add(screen_x(p.x, cam), screen_y(p.y, cam), PAWN_DX - 4, PAWN_DY - 9, PAWN_DX + 36, PAWN_DY + 36);   // her bubble, pips and flee lines
  }
  block_add(screen_x(fx.pl.x, cam), screen_y(fx.pl.y, cam), PAWN_DX, PAWN_DY - 6, PAWN_DX + 32, PAWN_DY + 32);   // the pawn, with the fruit he carries
  const origin = (tx, ty) => block_add(screen_x(tx * TILE, cam), screen_y(ty * TILE, cam), 0, 0, TILE, TILE);
  for (let i = 0; i < pl.pod.n; i++) if (pl.pod.hid[i] === 0 && seen_is_seen(g, lv, pl.pod.x[i], pl.pod.y[i]) === 1) origin(pl.pod.x[i] + APRON, pl.pod.y[i] + APRON);
  for (let s = 0; s < lv.feat_n; s++) if (lv.feat_kind[s] === FEAT_STONE && seen_is_seen(g, lv, lv.feat_x[s], lv.feat_y[s]) === 1) origin(lv.feat_x[s] + APRON, lv.feat_y[s] + APRON);
  for (let i = 0; i < pl.fruit.n; i++) if (seen_is_seen(g, lv, pl.fruit.x[i], pl.fruit.y[i]) === 1 || pl.fruit.put[i] === 1) origin(pl.fruit.x[i] + APRON, pl.fruit.y[i] + APRON);
}

// Sets out to the tag of creature `self` (a name `name_w` screen pixels wide) and returns 1, or returns 0 when no place is clear. The pointer is out.p*, the panel out.x, y, w, h; screen pixels.
export function tag_spot(out, g, lv, fx, art, cam, self, name_w, now, motion) {
  const pose = wild_pose(fx, g, self, now, motion);
  const x0 = screen_x(pose.x, cam);
  const y0 = screen_y(pose.y, cam);
  const w = name_w + 10;
  const half = TILE >> 1;
  const foot = Math.max(TILE - 1, PAWN_DY + 33) + TAG_MARGIN;   // the row below her feet and the ring round them
  blocks_fill(g, lv, fx, cam, self, now, motion);
  out.pw = POINTER_W;
  out.ph = TAG_PTR;
  out.w = w;
  out.h = TAG_H;
  out.px = x0 + half - 1;
  for (let t = 0; t < TRY_N; t++) {
    out.py = y0 + foot + 1 + try_dy[t];
    out.x = x0 + half - (w >> 1) + try_dx[t];
    out.y = out.py + TAG_PTR;
    if (in_view(out.px, out.py, out.pw, out.ph) && in_view(out.x, out.y, w, TAG_H) && block_meets(out.px, out.py, out.pw, out.ph) === 0 && block_meets(out.x, out.y, w, TAG_H) === 0) return 1;
  }
  const top = PAWN_DY + picture_top(art);
  out.py = y0 + top - TAG_MARGIN - TAG_PTR;
  out.x = x0 + half - (w >> 1);
  out.y = out.py - TAG_H;
  return in_view(out.px, out.py, out.pw, out.ph) && in_view(out.x, out.y, w, TAG_H) && block_meets(out.px, out.py, out.pw, out.ph) === 0 && block_meets(out.x, out.y, w, TAG_H) === 0 ? 1 : 0;
}
