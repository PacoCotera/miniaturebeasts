// The peek: the whole place on one screen while Call is held (the reference's drawLookAround for 'peek'), and half of each place next door that the game holds. Free: nothing in the game changes, no creature is
// drawn, the light is the day's clear one. Each place is drawn at 8 or 12 px a tile from the same ground, props and crowns the walk draws (cut into view-sized chunks, then read at the small size by nearest
// pixel). What is lifted is the one soft mask of the whole window of nine places (the walk's veil, opened in eighths of a tile and read at the size shown); a tile under the veil (and everything where no
// baked place lies) shows the map's fog; what stands on a lifted tile is drawn whole, over the fog. Then the bushes with fruit at the small size, the marks of what is left to take, and the explorer, each
// mark the reference's own picture 1:1 on its tile's bottom centre. Our own blitter, no LVGL call. Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, BAYER4, PLACE_MAX_W, PLACE_MAX_H, FEAT_BUSH, PEEK_TILE_BIG, PEEK_TILE_SMALL, PEEK_BIG_W, PEEK_BIG_H, BUSH_W, BUSH_H,
} from '../data/walk.mjs';
import { LOOK_MARK_YOU, LOOK_MARK_W, LOOK_MARK_H, LOOK_MARK_AX, LOOK_MARK_AY } from '../data/look.mjs';
import { game_place } from '../state/game.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { ground_draw } from './ground.mjs';
import { blit_rle } from './blit.mjs';
import { world_new, world_fill } from './world.mjs';
import { world_slot } from '../state/world.mjs';
import { veil_new, veil_make, veil_far_small } from './veil.mjs';
import { peekedge_draw } from './peekedge.mjs';

const NOTHING = 256;                              // a clear pixel of a mark (store/lookart.mjs)
const WIN = 3;                                    // the window is three places across and down
const chunk = new Uint8Array(VIEW_W * VIEW_H);    // one view-sized cut of a place's ground at full size
const spr = new Uint8Array(VIEW_W * VIEW_H);      // its props and crowns, 0 where there are none
const scratch = world_new();                      // the place being cut, its props and crowns listed
const mask = veil_new(WIN * PLACE_MAX_W, WIN * PLACE_MAX_H);   // the window's veil: one mask over the nine places
const far = new Uint8Array(WIN * PLACE_MAX_W * WIN * PLACE_MAX_H);
const slots = new Int16Array(WIN * WIN);          // the world's slot of each place of the window (row by row), -1 where none is drawn
const dark = new Uint8Array(WIN * WIN);           // 1 where a place of the window is not drawn: its dark meets the seen land on the soft edge (render/peekedge.mjs)
const cur = { g: null, lv: null, cell: 0 };       // the place being cut: its game, level and realm cell

// The tile size of the peek: 8 px for a baked place wider than 18 or taller than 22 tiles, else 12.
export function peek_tile(place) {
  return place.w > PEEK_BIG_W || place.h > PEEK_BIG_H ? PEEK_TILE_BIG : PEEK_TILE_SMALL;
}

// The map's fog over the whole view: the ink with the night's dots on the 4 x 4 ordered-dither grid.
export function fog_fill(view, realm) {
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) view[y * VIEW_W + x] = BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? realm.col_night : realm.col_ink;
  }
}

// Is tile (x, y) of the place in realm cell `cell` lifted? A picture of a place shows only the tiles a walk or a Call lifted, whichever place it is (the reference's veilMask: a plain tile no Call could
// reach is veiled too).
function tile_lifted(g, cell, x, y) {
  return (g.place[cell].seen[y] >>> x) & 1;
}

// Is tile (x, y) seen: lifted, or a tile no Call could ever reach, which the walk shows plainly (the reference's isSeen): what the bushes and marks stand on.
function tile_seen(g, lv, cell, x, y) {
  return tile_lifted(g, cell, x, y) | (lv.veilable[y * lv.grid.w + x] ^ 1);
}

// Has anything of the place in realm cell `cell` been lifted?
function cell_any_lifted(g, cell) {
  const seen = g.place[cell].seen;
  for (let y = 0; y < PLACE_MAX_H; y++) if (seen[y] !== 0) return 1;
  return 0;
}

// Is the held place of cell s one the window draws beside the place in slot0: as big as it, shown on the map, with something lifted in it (the reference lays no other)?
export function cell_fits(g, places, slot0, s) {
  return s >= 0 && places[s].w === places[slot0].w && places[s].h === places[slot0].h && g.rev[s] === 1 && cell_any_lifted(g, s) === 1;
}

// Which of the nine places are drawn: the place in play, and each cell round it that fits; a cell not drawn is dark.
function window_slots(g, held, places, slot0) {
  const cx = g.cell % MAP_W;
  const cy = (g.cell / MAP_W) | 0;
  for (let k = 0; k < WIN * WIN; k++) {
    const nx = cx + (k % WIN) - 1;
    const ny = cy + ((k / WIN) | 0) - 1;
    const s = nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H ? world_slot(held, ny * MAP_W + nx) : -1;
    const fits = cell_fits(g, places, slot0, s);
    slots[k] = fits ? s : -1;
    dark[k] = fits ? 0 : 1;
  }
  slots[WIN * WIN >> 1] = slot0;
  dark[WIN * WIN >> 1] = 0;
}

// The veil of the window: a tile is far where its place is not drawn or the tile is not lifted.
function window_veil(g, held) {
  const w = held.lv[slots[WIN * WIN >> 1]].grid.w;
  const h = held.lv[slots[WIN * WIN >> 1]].grid.h;
  const row = WIN * w;
  for (let k = 0; k < WIN * WIN; k++) {
    const cell = slots[k];
    const lv = cell >= 0 ? held.lv[cell] : null;
    for (let ty = 0; ty < h; ty++) {
      for (let tx = 0; tx < w; tx++) far[((((k / WIN) | 0) * h + ty) * row) + (k % WIN) * w + tx] = lv && tile_lifted(g, cell, tx, ty) ? 0 : 1;
    }
  }
  veil_make(mask, far, row, WIN * h);
}

// One sprite of the tile set on the sprite chunk at (cx, cy), its anchor on (x, y) of the place's picture; no light and no cut disc.
function chunk_sprite(set, kind, x, y, cx, cy) {
  const s = set.sprites[kind];
  blit_rle(spr, VIEW_W, VIEW_H, cx, cy, x - s.anchor48[0], y - s.anchor48[1], set.sprite_atlas, s.frames48[0], s.w48, s.h48, null, null);
}

// Is the tile a picture point (x, y) stands on lifted? A point in the apron reads the grid's nearest tile.
function point_lifted(x, y) {
  const w = cur.lv.grid.w;
  const h = cur.lv.grid.h;
  const tx = Math.min(w - 1, Math.max(0, Math.floor(x / TILE) - APRON));
  const ty = Math.min(h - 1, Math.max(0, Math.floor(y / TILE) - APRON));
  return tile_lifted(cur.g, cur.cell, tx, ty);
}

// The props and crowns of the place being cut that stand on a lifted tile, drawn whole on the sprite chunk at (cx, cy).
function chunk_things(set, cx, cy) {
  const w = scratch;
  spr.fill(0);
  for (let n = 0; n < w.prop_n; n++) {
    const k = w.prop_order[n];
    if (point_lifted(w.prop_x[k], w.prop_y[k])) chunk_sprite(set, w.prop_kind[k], w.prop_x[k], w.prop_y[k], cx, cy);
  }
  for (let i = 0; i < w.crown_n; i++) {
    if (point_lifted(w.crown_x[i], w.crown_y[i])) chunk_sprite(set, w.crown_kind[i], w.crown_x[i], w.crown_y[i], cx, cy);
  }
}

// The picture pixel (from the grid's corner, apron skipped) under the small pixel i of a place drawn Tp px a tile. The reference draws the place at 2 Tp px a tile and keeps the second pixel of every two: that
// pixel is the middle of its block of the picture's pixels, which is the one read here.
function source_at(i, Tp) {
  return APRON * TILE + (((4 * i + 3) * TILE / (4 * Tp)) | 0);
}

// One chunk of one place copied into the peek: every small pixel of the rectangle o whose source lies in the chunk at (cx, cy). A prop or crown is drawn where it is; the ground where the veil's mask
// leaves it clear.
function chunk_copy(view, o, cx, cy) {
  for (let j = o.j0; j < o.j1; j++) {
    const v = source_at(j, o.Tp) - cy;
    if (v < 0 || v >= VIEW_H) continue;
    for (let i = o.i0; i < o.i1; i++) {
      const u = source_at(i, o.Tp) - cx;
      if (u < 0 || u >= VIEW_W) continue;
      let c = spr[v * VIEW_W + u];
      if (c === 0) {
        c = chunk[v * VIEW_W + u];
        if (c === 0 || veil_far_small(mask, o.Tp, o.wu + i, o.wv + j) === 1) continue;
      }
      view[(o.y + j) * VIEW_W + o.x + i] = c;
    }
  }
}

// The place (level lv, realm cell `cell`) with its corner at (x, y) of the view, Tp px a tile, k its place in the window (row by row): only the part inside the view is cut and copied.
function place_peek(view, set, g, place, lv, cell, x, y, Tp, k) {
  const o = {
    x, y, Tp, i0: Math.max(0, -x), j0: Math.max(0, -y), i1: Math.min(lv.grid.w * Tp, VIEW_W - x), j1: Math.min(lv.grid.h * Tp, VIEW_H - y),
    wu: (k % WIN) * lv.grid.w * Tp, wv: ((k / WIN) | 0) * lv.grid.h * Tp,
  };
  if (o.i0 >= o.i1 || o.j0 >= o.j1) return;
  cur.g = g;
  cur.lv = lv;
  cur.cell = cell;
  world_fill(scratch, place, set);
  const px1 = source_at(o.i1 - 1, Tp);
  const py1 = source_at(o.j1 - 1, Tp);
  for (let cy = source_at(o.j0, Tp); cy <= py1; cy += VIEW_H) {
    for (let cx = source_at(o.i0, Tp); cx <= px1; cx += VIEW_W) {
      ground_draw(chunk, place, lv, set, cx, cy);
      chunk_things(set, cx, cy);
      chunk_copy(view, o, cx, cy);
    }
  }
}

// A picture of a mark with its top left on (x, y) of the view, clipped to the view.
function mark_blit(view, look, which, x, y) {
  const w = LOOK_MARK_W[which];
  const h = LOOK_MARK_H[which];
  const pixels = look.mark[which];
  for (let j = Math.max(0, -y); j < Math.min(h, VIEW_H - y); j++) {
    for (let i = Math.max(0, -x); i < Math.min(w, VIEW_W - x); i++) {
      if (pixels[j * w + i] !== NOTHING) view[(y + j) * VIEW_W + x + i] = pixels[j * w + i];
    }
  }
}

// A mark standing on tile (tx, ty) of the place whose corner is (x0, y0): its anchor on the tile's bottom centre.
function mark_stand(view, look, which, x0, y0, Tp, tx, ty) {
  mark_blit(view, look, which, x0 + tx * Tp + (Tp >> 1) - LOOK_MARK_AX[which], y0 + ty * Tp + Tp - LOOK_MARK_AY[which]);
}

// A bush with fruit drawn small, by nearest pixel (the reference's blitScaled: a canvas drawImage at Tp / 48 with smoothing off): its picture's size rounded, each pixel read at the middle of the one it covers.
function bush_small(view, pic, x, y, Tp) {
  const dw = Math.max(1, Math.round(BUSH_W * Tp / TILE));
  const dh = Math.max(1, Math.round(BUSH_H * Tp / TILE));
  for (let j = Math.max(0, -y); j < Math.min(dh, VIEW_H - y); j++) {
    const sy = Math.floor((2 * j + 1) * BUSH_H / (2 * dh));
    for (let i = Math.max(0, -x); i < Math.min(dw, VIEW_W - x); i++) {
      const c = pic[sy * BUSH_W + Math.floor((2 * i + 1) * BUSH_W / (2 * dw))];
      if (c !== 0) view[(y + j) * VIEW_W + x + i] = c;
    }
  }
}

// The bushes with fruit of the place (level lv, realm cell `cell`) whose tile is lifted, drawn at Tp px a tile from the place's corner (x0, y0).
function bushes_small(view, g, art, lv, cell, x0, y0, Tp) {
  const pl = game_place(g, cell);
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_BUSH || pl.bare[s] === 1 || tile_seen(g, lv, cell, lv.feat_x[s], lv.feat_y[s]) === 0) continue;
    const pic = art.bush_mirror[lv.feat_id[s]] ? art.bush_full_m : art.bush_full;
    bush_small(view, pic, x0 + Math.round(lv.feat_x[s] * Tp + ((TILE - BUSH_W) >> 1) * Tp / TILE), y0 + Math.round(lv.feat_y[s] * Tp + (TILE - BUSH_H) * Tp / TILE), Tp);
  }
}

// Draws the peek into view (VIEW_W x VIEW_H palette numbers): the place the game stands in, centred, and the baked places of the eight cells round it, each half in view. held: the world record
// (store/set.mjs), places: the baked places by slot, set: the tile set, realm: the realm's colours, art: the walk art (the bushes), look: the look art (store/lookart.mjs), items: what is to take (rules/peek.mjs).
export function peek_draw(view, g, held, places, set, realm, art, look, items) {
  const slot = world_slot(held, g.cell);
  const lv = held.lv[slot];
  const Tp = peek_tile(places[slot]);
  const x0 = Math.round(VIEW_W / 2 - lv.grid.w / 2 * Tp);
  const y0 = Math.round(VIEW_H / 2 - lv.grid.h / 2 * Tp);
  window_slots(g, held, places, slot);
  window_veil(g, held);
  fog_fill(view, realm);
  for (let k = 0; k < WIN * WIN; k++) {
    if (slots[k] >= 0) place_peek(view, set, g, places[slots[k]], held.lv[slots[k]], slots[k], x0 + ((k % WIN) - 1) * lv.grid.w * Tp, y0 + (((k / WIN) | 0) - 1) * lv.grid.h * Tp, Tp, k);
  }
  for (let k = 0; k < WIN * WIN; k++) {   // the bushes of the places round the place, then the dark's edge over them, then the place's own bushes
    if (slots[k] >= 0 && k !== WIN * WIN >> 1) bushes_small(view, g, art, held.lv[slots[k]], slots[k], x0 + ((k % WIN) - 1) * lv.grid.w * Tp, y0 + (((k / WIN) | 0) - 1) * lv.grid.h * Tp, Tp);
  }
  peekedge_draw(view, dark, look.fog, x0, y0, lv.grid.w * Tp, lv.grid.h * Tp, realm.col_night, realm.col_ink);
  bushes_small(view, g, art, lv, slot, x0, y0, Tp);
  for (let i = 0; i < items.n; i++) mark_stand(view, look, items.mark[i], x0, y0, Tp, items.x[i], items.y[i]);
  mark_stand(view, look, LOOK_MARK_YOU, x0, y0, Tp, g.x, g.y);
}
