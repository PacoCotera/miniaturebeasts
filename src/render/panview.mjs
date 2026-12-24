// The edge peek's picture (the reference's panOffset, panRaw and the window of drawWindow at 48 px): the walking view slid toward the arrow
// held against a refused step, as far as the call-hold view reaches, the place next door drawn beyond the place's own picture where the
// game holds it (as the whole-place peek lays its cells), the map's fog everywhere else. Free: the pawn stays on its tile, the veil is
// never lifted. Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H, TILE, APRON, PAN_MARGIN, PAN_ONE, DIR_UP, DIR_DOWN, DIR_LEFT } from '../data/walk.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { world_slot } from '../state/world.mjs';
import { world_draw, neighbour_draw } from './world.mjs';
import { world_new, world_fill } from './world-fill.mjs';
import { fog_fill, cell_fits } from './peek.mjs';
import { weather_light } from './world-ground.mjs';
import { port_of } from './blit.mjs';
import { scratch_ground as piece } from './scratch.mjs';

const scratch = world_new();                          // the place next door, its props and crowns listed
const off = { x: 0, y: 0 };                           // how far the view is slid
const ring = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];   // the eight cells round the place

function room(reach, space) {
  return Math.max(0, Math.min(reach, space));
}

// How far the view slides toward `slide.dir` when the slide is `slide.frac` (of PAN_ONE) out, to whole pixels, into out. `cam` is the
// camera in the place's own pixels (its picture's less the apron), `grid` the place's tiles ({ w, h }) and `hero` the pawn's centre in
// view pixels ({ x, y }). The view's edge ends half a view past the place's edge (your place and half the neighbour), stopping short
// where it would carry the pawn within PAN_MARGIN px of the view's far side.
export function pan_offset(out, slide, cam, grid, hero) {
  const { dir, frac } = slide;
  let distance = 0;
  if (dir === DIR_UP) distance = -room(cam.y + (VIEW_H >> 1), VIEW_H - PAN_MARGIN - hero.y);
  else if (dir === DIR_DOWN) distance = room(grid.height * TILE - (VIEW_H >> 1) - cam.y, hero.y - PAN_MARGIN);
  else if (dir === DIR_LEFT) distance = -room(cam.x + (VIEW_W >> 1), VIEW_W - PAN_MARGIN - hero.x);
  else distance = room(grid.width * TILE - (VIEW_W >> 1) - cam.x, hero.x - PAN_MARGIN);
  const moved = Math.floor((distance * frac + (PAN_ONE >> 1)) / PAN_ONE);
  out.x = dir === DIR_UP || dir === DIR_DOWN ? 0 : moved;
  out.y = dir === DIR_UP || dir === DIR_DOWN ? moved : 0;
}

// A place next door at (dx, dy) cells, if the game draws it beside this one: the world slot, or -1.
export function next_slot(game, held, places, dx, dy) {
  const x = game.cell % MAP_W + dx;
  const y = ((game.cell / MAP_W) | 0) + dy;
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return -1;
  const neighbour = world_slot(held, y * MAP_W + x);
  return cell_fits(game, places, game.slot, neighbour) ? neighbour : -1;
}

// Whether the view pixel (vx, vy) lies inside the box { x, y, w, h } given by the view's corner in that picture's pixels.
function inside(box, vx, vy) {
  return box.x + vx >= 0 && box.x + vx < box.w && box.y + vy >= 0 && box.y + vy < box.h;
}

// Copies the picture src into out for the place itself: every pixel inside its picture (the view's corner `corner` in that picture's
// pixels, `world` holding its size pic_w x pic_h), outside it only where not nothing (the rain).
function put(out, src, corner, world) {
  const own = { x: corner.x, y: corner.y, w: world.pic_w, h: world.pic_h };
  for (let vy = 0; vy < VIEW_H; vy++) {
    for (let vx = 0; vx < VIEW_W; vx++) {
      const at = vy * VIEW_W + vx;
      if (inside(own, vx, vy) || src[at] !== 0) out[at] = src[at];
    }
  }
}

// Copies the picture src into out for a place next door: every pixel inside the neighbour's picture (`near`: its corner in the view's
// pixels and its size) and outside the place's own (`own`, as put), nothing else; a pixel past the night's reach is 0 and is copied too,
// or the fog's ink would show through.
function put_next(out, src, own, near) {
  for (let vy = 0; vy < VIEW_H; vy++) {
    for (let vx = 0; vx < VIEW_W; vx++) {
      if (!inside(own, vx, vy) && inside(near, vx, vy)) out[vy * VIEW_W + vx] = src[vy * VIEW_W + vx];
    }
  }
}

// The place next door at the cell step `step` ([dx, dy]), drawn where it lies beside the place (`frame`: the world, the tile
// set, the scene, the view's corner `at` in the place's picture, the baked places, the place's tiles and the held world) and put
// in out outside the place's picture, inside its own.
function next_draw(out, frame, neighbour, step) {
  const { world, set, sc, at, places, tiles, held } = frame;
  const tx = step[0] * tiles.width;
  const ty = step[1] * tiles.height;
  const cx = at.x - tx * TILE;
  const cy = at.y - ty * TILE;
  const pic_w = (places[neighbour].width + 2 * places[neighbour].apron) * TILE;
  const pic_h = (places[neighbour].height + 2 * places[neighbour].apron) * TILE;
  if (cx >= pic_w || cx + VIEW_W <= 0 || cy >= pic_h || cy + VIEW_H <= 0) return;
  world_fill(scratch, places[neighbour], set);
  // the neighbour's own lists in force drop its decor
  neighbour_draw(port_of(piece, { x: cx, y: cy }), scratch, set, sc, { tx, ty, lv: held.lv[neighbour] });
  put_next(out, piece, { x: at.x, y: at.y, w: world.pic_w, h: world.pic_h }, { x: cx, y: cy, w: pic_w, h: pic_h });
}

// Draws the view slid into out (VIEW_W x VIEW_H palette numbers): `slid` = { world, cam, dir, frac } the place's world record, its camera,
// the arrow held and the slide's part (of PAN_ONE); the place at the camera moved on, with the places next door round it. sc is the walk's
// scene (render/world.mjs); loaded holds the tile set, the art, the baked places by slot and the realm; held the held world.
export function panview_draw(out, slid, loaded, sc, held) {
  const { world, cam } = slid;
  const game = sc.game;
  const tiles = { width: held.lv[game.slot].grid.width, height: held.lv[game.slot].grid.height };
  pan_offset(
    off, slid, { x: cam.x - APRON * TILE, y: cam.y - APRON * TILE }, tiles,
    { x: (game.x + APRON) * TILE + (TILE >> 1) - cam.x, y: (game.y + APRON) * TILE + (TILE >> 1) - cam.y }
  );
  const at = { x: cam.x + off.x, y: cam.y + off.y };
  fog_fill(out, loaded.realm);
  weather_light(sc);
  const frame = { world, set: loaded.set, sc, at, places: loaded.places, tiles, held };
  for (let k = 0; k < ring.length; k++) {
    const neighbour = next_slot(game, held, loaded.places, ring[k][0], ring[k][1]);
    if (neighbour >= 0) next_draw(out, frame, neighbour, ring[k]);
  }
  // the place is drawn last: the neighbours put only outside its picture and it only inside, so the one picture serves both
  world_draw(port_of(piece, at), world, loaded.set, loaded.art, sc);
  put(out, piece, at, world);
}
