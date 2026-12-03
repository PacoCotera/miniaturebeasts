// The edge peek's picture (the reference's panOffset, panRaw and the window of drawWindow at 48 px): the walking view slid toward the arrow
// held against a refused step, as far as the call-hold view reaches, the place next door drawn beyond the place's own picture where the
// game holds it (as the whole-place peek lays its cells), the map's fog everywhere else. Free: the pawn stays on its tile, the veil is
// never lifted. Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, TILE, APRON, PAN_MARGIN, PAN_ONE, DIR_UP, DIR_DOWN, DIR_LEFT } from '../data/walk.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { world_slot } from '../state/world.mjs';
import { world_new, world_fill, world_draw, neighbour_draw } from './world.mjs';
import { fog_fill, cell_fits } from './peek.mjs';

const place_view = new Uint8Array(VIEW_W * VIEW_H);   // the explorer's place as the walk draws it
const next_view = new Uint8Array(VIEW_W * VIEW_H);    // one place next door
const scratch = world_new();                          // the place next door, its props and crowns listed
const off = { x: 0, y: 0 };                           // how far the view is slid
const ring = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];   // the eight cells round the place

function room(reach, space) {
  return Math.max(0, Math.min(reach, space));
}

// How far the view slides toward dir when the slide is frac (of PAN_ONE) out, to whole pixels, into off. (c_x, c_y) is the camera in the
// place's own pixels (its picture's less the apron), grid_w and grid_h the place's tiles, and (hero_x, hero_y) the pawn's centre in view
// pixels. The view's edge ends half a view past the place's edge (your place and half the neighbour), stopping short where it would carry
// the pawn within PAN_MARGIN px of the view's far side.
export function pan_offset(out, dir, frac, c_x, c_y, grid_w, grid_h, hero_x, hero_y) {
  let distance = 0;
  if (dir === DIR_UP) distance = -room(c_y + (VIEW_H >> 1), VIEW_H - PAN_MARGIN - hero_y);
  else if (dir === DIR_DOWN) distance = room(grid_h * TILE - (VIEW_H >> 1) - c_y, hero_y - PAN_MARGIN);
  else if (dir === DIR_LEFT) distance = -room(c_x + (VIEW_W >> 1), VIEW_W - PAN_MARGIN - hero_x);
  else distance = room(grid_w * TILE - (VIEW_W >> 1) - c_x, hero_x - PAN_MARGIN);
  const moved = Math.floor((distance * frac + (PAN_ONE >> 1)) / PAN_ONE);
  out.x = dir === DIR_UP || dir === DIR_DOWN ? 0 : moved;
  out.y = dir === DIR_UP || dir === DIR_DOWN ? moved : 0;
}

// A place next door at (dx, dy) cells, if the game draws it beside this one: the world slot, or -1.
function next_slot(game, held, places, slot, dx, dy) {
  const x = game.cell % MAP_W + dx;
  const y = ((game.cell / MAP_W) | 0) + dy;
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return -1;
  const neighbour = world_slot(held, y * MAP_W + x);
  return cell_fits(game, places, slot, neighbour) === 1 ? neighbour : -1;
}

// Copies the picture src into out where it is not nothing; the pixels inside the place's picture (the view's corner (x, y) in that
// picture's pixels, size pic_w x pic_h) only when `inside` is 1.
function put(out, src, x, y, pic_w, pic_h, inside) {
  for (let vy = 0; vy < VIEW_H; vy++) {
    const row_in = y + vy >= 0 && y + vy < pic_h;
    for (let vx = 0; vx < VIEW_W; vx++) {
      const at = vy * VIEW_W + vx;
      const in_pic = row_in && x + vx >= 0 && x + vx < pic_w ? 1 : 0;
      if (in_pic === 1 ? inside === 1 : src[at] !== 0) out[at] = src[at];
    }
  }
}

// The place next door at (dx, dy) cells, drawn where it lies beside the place (the view's corner at (x, y) in the place's picture) and put
// in out outside the place's picture.
function next_draw(out, world, set, sc, x, y, neighbour, places, dx, dy, tiles, held) {
  const tx = dx * tiles.w;
  const ty = dy * tiles.h;
  const cx = x - tx * TILE;
  const cy = y - ty * TILE;
  const pic_w = (places[neighbour].w + 2 * places[neighbour].apron) * TILE;
  const pic_h = (places[neighbour].h + 2 * places[neighbour].apron) * TILE;
  if (cx >= pic_w || cx + VIEW_W <= 0 || cy >= pic_h || cy + VIEW_H <= 0) return;
  world_fill(scratch, places[neighbour], set);
  // the neighbour's own lists in force drop its decor
  neighbour_draw(next_view, scratch, set, { x: cx, y: cy }, sc, tx, ty, held.lv[neighbour]);
  put(out, next_view, x, y, world.pic_w, world.pic_h, 0);
}

// Draws the view slid dir by frac (of PAN_ONE) into out (VIEW_W x VIEW_H palette numbers): the place at the camera cam moved on, with the
// places next door round it. sc is the walk's scene (render/world.mjs), world the place's world record, slot its slot in the held world,
// places the baked places by slot.
export function panview_draw(out, world, set, art, cam, dir, frac, sc, held, places, realm, slot) {
  const game = sc.g;
  const tiles = { w: held.lv[slot].grid.w, h: held.lv[slot].grid.h };
  pan_offset(
    off, dir, frac, cam.x - APRON * TILE, cam.y - APRON * TILE, tiles.w, tiles.h, (game.x + APRON) * TILE + (TILE >> 1) - cam.x,
    (game.y + APRON) * TILE + (TILE >> 1) - cam.y
  );
  const at = { x: cam.x + off.x, y: cam.y + off.y };
  world_draw(place_view, world, set, art, at, sc);
  fog_fill(out, realm);
  for (let k = 0; k < ring.length; k++) {
    const neighbour = next_slot(game, held, places, slot, ring[k][0], ring[k][1]);
    if (neighbour >= 0) next_draw(out, world, set, sc, at.x, at.y, neighbour, places, ring[k][0], ring[k][1], tiles, held);
  }
  put(out, place_view, at.x, at.y, world.pic_w, world.pic_h, 1);
}
