// The peek: the whole place on one screen while Call is held (the reference's drawLookAround for 'peek'), and half of each place next
// door that the game holds. Free: nothing in the game changes, no creature is drawn, the light is the day's clear one. Each place is
// drawn at 8 or 12 px a tile from the same ground, props and crowns the walk draws (cut into view-sized chunks, then read at the small
// size by nearest pixel); a tile still under the veil (and everything where no baked place lies) shows the map's fog. Our own blitter,
// no LVGL call. Whole numbers only.
import {
  VIEW_W, VIEW_H, TILE, APRON, BAYER4, PLACE_MAX_H, FEAT_BUSH, PEEK_TILE_BIG, PEEK_TILE_SMALL, PEEK_BIG_W, PEEK_BIG_H, PEEK_MARK,
} from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { ground_draw } from './ground.mjs';
import { blit_rle } from './blit.mjs';
import { world_new, world_fill } from './world.mjs';
import { world_slot } from '../state/world.mjs';

const chunk = new Uint8Array(VIEW_W * VIEW_H);   // one view-sized cut of a place at full size
const scratch = world_new();                     // the place being cut, its props and crowns listed

// The tile size of the peek: 8 px for a baked place wider than 18 or taller than 22 tiles, else 12.
export function peek_tile(place) {
  return place.w > PEEK_BIG_W || place.h > PEEK_BIG_H ? PEEK_TILE_BIG : PEEK_TILE_SMALL;
}

// The map's fog over the whole view: the ink with the night's dots on the 4 x 4 ordered-dither grid.
function fog_fill(view, realm) {
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) view[y * VIEW_W + x] = BAYER4[(y & 3) * 4 + (x & 3)] < 3 ? realm.col_night : realm.col_ink;
  }
}

// One sprite of the tile set on the chunk at (cx, cy), its anchor on (x, y) of the place's picture; no light and no cut disc.
function chunk_sprite(set, kind, x, y, cx, cy) {
  const s = set.sprites[kind];
  blit_rle(chunk, VIEW_W, VIEW_H, cx, cy, x - s.anchor48[0], y - s.anchor48[1], set.sprite_atlas, s.frames48[0], s.w48, s.h48, null, null);
}

// The props and crowns of the place being cut that fall in the chunk at (cx, cy).
function chunk_things(set, cx, cy) {
  const w = scratch;
  for (let n = 0; n < w.prop_n; n++) {
    const k = w.prop_order[n];
    chunk_sprite(set, w.prop_kind[k], w.prop_x[k], w.prop_y[k], cx, cy);
  }
  for (let i = 0; i < w.crown_n; i++) chunk_sprite(set, w.crown_kind[i], w.crown_x[i], w.crown_y[i], cx, cy);
}

// Is tile (x, y) of the place in realm cell `cell` lifted? In the place in play a tile no Call could ever reach is shown plainly too;
// a place next door shows only what was lifted there.
function tile_lifted(g, lv, cell, x, y) {
  const lifted = (g.place[cell].seen[y] >>> x) & 1;
  return cell === g.cell ? lifted | (lv.veilable[y * lv.grid.w + x] ^ 1) : lifted;
}

// The picture pixel (from the grid's corner, apron skipped) under the small pixel i of a place drawn Tp px a tile.
function source_at(i, Tp) {
  return APRON * TILE + (((2 * i + 1) * TILE / (2 * Tp)) | 0);
}

// One chunk of one place copied into the peek: every small pixel of the rectangle o whose source lies in the chunk at (cx, cy) and
// whose tile is lifted.
function chunk_copy(view, g, lv, cell, o, cx, cy) {
  for (let j = o.j0; j < o.j1; j++) {
    const v = source_at(j, o.Tp) - cy;
    if (v < 0 || v >= VIEW_H) continue;
    for (let i = o.i0; i < o.i1; i++) {
      const u = source_at(i, o.Tp) - cx;
      if (u < 0 || u >= VIEW_W) continue;
      if (!tile_lifted(g, lv, cell, (i / o.Tp) | 0, (j / o.Tp) | 0)) continue;
      view[(o.y + j) * VIEW_W + o.x + i] = chunk[v * VIEW_W + u];
    }
  }
}

// The place (level lv, realm cell `cell`) with its corner at (x, y) of the view, Tp px a tile: only the part inside the view is cut
// and copied.
function place_peek(view, set, g, place, lv, cell, x, y, Tp) {
  const o = {
    x, y, Tp, i0: Math.max(0, -x), j0: Math.max(0, -y), i1: Math.min(lv.grid.w * Tp, VIEW_W - x), j1: Math.min(lv.grid.h * Tp, VIEW_H - y),
  };
  if (o.i0 >= o.i1 || o.j0 >= o.j1) return;
  world_fill(scratch, place, set);
  const px1 = source_at(o.i1 - 1, Tp);
  const py1 = source_at(o.j1 - 1, Tp);
  for (let cy = source_at(o.j0, Tp); cy <= py1; cy += VIEW_H) {
    for (let cx = source_at(o.i0, Tp); cx <= px1; cx += VIEW_W) {
      ground_draw(chunk, place, set, cx, cy);
      chunk_things(set, cx, cy);
      chunk_copy(view, g, lv, cell, o, cx, cy);
    }
  }
}

// A filled square of the mark's colour, clipped to the view.
function square(view, x, y, size, colour) {
  for (let j = Math.max(0, y); j < Math.min(VIEW_H, y + size); j++) {
    for (let i = Math.max(0, x); i < Math.min(VIEW_W, x + size); i++) view[j * VIEW_W + i] = colour;
  }
}

// A take mark on tile (tx, ty) of the place whose corner is (x0, y0): an amber square in the tile's middle.
function take_mark(view, x0, y0, Tp, tx, ty, colour) {
  square(view, x0 + tx * Tp + ((Tp - PEEK_MARK) >> 1), y0 + ty * Tp + ((Tp - PEEK_MARK) >> 1), PEEK_MARK, colour);
}

// What is still there to take in the place in play: a bush with fruit, a pod lying; each where its tile is lifted.
function take_marks(view, g, lv, x0, y0, Tp, colour) {
  const pl = game_here(g);
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] === FEAT_BUSH && !pl.bare[s] && tile_lifted(g, lv, g.cell, lv.feat_x[s], lv.feat_y[s])) {
      take_mark(view, x0, y0, Tp, lv.feat_x[s], lv.feat_y[s], colour);
    }
  }
  for (let i = 0; i < pl.pod.n; i++) {
    if (tile_lifted(g, lv, g.cell, pl.pod.x[i], pl.pod.y[i])) take_mark(view, x0, y0, Tp, pl.pod.x[i], pl.pod.y[i], colour);
  }
}

// The explorer: a cream square on his tile inside a 2 px orange frame the tile's size.
function you_mark(view, g, x0, y0, Tp, realm) {
  square(view, x0 + g.x * Tp, y0 + g.y * Tp, Tp, realm.col_orange);
  square(view, x0 + g.x * Tp + 2, y0 + g.y * Tp + 2, Tp - 4, realm.col_cream);
}

// Draws the peek into view (VIEW_W x VIEW_H palette numbers): the place the game stands in, centred, and the baked places of the eight
// cells round it, each half in view. held: the world record (store/set.mjs), places: the baked places by slot, set: the tile set,
// realm: the realm's colours.
export function peek_draw(view, g, held, places, set, realm) {
  const slot = world_slot(held, g.cell);
  const lv = held.lv[slot];
  const Tp = peek_tile(places[slot]);
  const x0 = Math.round(VIEW_W / 2 - lv.grid.w / 2 * Tp);
  const y0 = Math.round(VIEW_H / 2 - lv.grid.h / 2 * Tp);
  fog_fill(view, realm);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = g.cell % MAP_W + dx;
      const ny = ((g.cell / MAP_W) | 0) + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const s = world_slot(held, ny * MAP_W + nx);
      if (s >= 0) place_peek(view, set, g, places[s], held.lv[s], ny * MAP_W + nx, x0 + dx * lv.grid.w * Tp, y0 + dy * lv.grid.h * Tp, Tp);
    }
  }
  take_marks(view, g, lv, x0, y0, Tp, realm.col_amber);
  you_mark(view, g, x0, y0, Tp, realm);
}
