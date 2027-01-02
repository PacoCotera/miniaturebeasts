// The ground of the world view as the walk shows it: the place's tiles and decals in the clock's light, the veil's dither over what is not
// seen. The walk (world.mjs) draws everything else on it; the watch view lies on it alone. Our own blitter, no LVGL call.
import { ground_draw } from './ground.mjs';
import { veil_apply, veil_pixel, veil_hidden } from './veil.mjs';
import { wl_new, wl_set } from './weather.mjs';
import { wayups_draw } from './wayup.mjs';
import { dither } from './cargo.mjs';
import { rect } from './blit.mjs';
import { BAR_H, VIEW_W, VIEW_H, TILE } from '../data/walk.mjs';
import { WICKLE_CLUMP_SPRITES } from '../data/round.mjs';
import { reach_edge_draw } from './reach-edge.mjs';

const REED_GREEN = 103, REED_GREY = 106;   // the reed's dark green, and the colour whose answer it takes in the storm and in the dark

// The weather's record for this frame: made when the scene first needs it, set from the game and the clock's level.
export function weather_light(sc) {
  if (sc.wl === undefined) sc.wl = wl_new(sc.light.tables);
  wl_set(sc.wl, sc.game, sc.light.level, sc.wart);
  return sc.wl;
}

// What the ground takes this frame: the storm's tables when the whole place is under it, else the clock's; wl the weather's soft edges when
// this frame has any (the band's or the fog's), else null; cam_x the port's left edge (what veil_pixel reads it with); wob scratch.
export function ground_tint(sc, port) {
  const wl = weather_light(sc), storm = wl.overcast !== 0;
  return {
    lut: storm ? wl.storm : sc.light.ground, dark: storm ? wl.veil_storm : sc.light.veil, dots: storm ? 1 : sc.light.dots,
    wl: wl.band !== 0 || wl.fog_on !== 0 ? wl : null, cam_x: port.x, wob: 0,
  };
}

// The ground's tint for the place next door, whose picture lies (tx, ty) tiles from the explorer's: the same tables as his own place (the
// storm, the night, the band), the fog's centre moved by the same tiles so the bank reaches on across the seam.
export function neighbour_tint(sc, port, tx, ty) {
  const look = ground_tint(sc, port);
  if (look.wl === null) return look;
  const fog_cx = look.wl.fog_cx - tx * TILE, fog_cy = look.wl.fog_cy - ty * TILE;
  look.wl = { ...look.wl, fog_cx, fog_cy, band_y: ty * TILE };   // band_y: the band's wavy edge reads his rows, no step at the seam
  return look;
}

// A reed's dark green (103) reads where a storm table or the dark table applies what 106 does (the bush's grey: pixel desk 12-24); 103 is
// in the bush's picture too, so the tables keep their own answer for it and only the reed's ink changes. A copy of the table, made as used.
function reed_pick(table) {
  const own = table.slice();
  own[REED_GREEN] = table[REED_GREY];
  return own;
}

// The ground's tint as a reed reads it: the storm tables and the dark one with the reed's green set (reed_pick); the clock's own as it is.
function reed_tint(sc, look) {
  const wl = look.wl, storm = sc.wl.storm;
  if (look.lut === storm) look.lut = reed_pick(storm);
  if (wl !== null) look.wl = { ...wl, storm: reed_pick(wl.storm), veil_storm: reed_pick(wl.veil_storm) };
  look.dark = reed_pick(look.dark);
  return look;
}

// The ink a prop is drawn with: `lut` (its tile's table), but a tall grass clump (data/round.mjs WICKLE_CLUMP_SPRITES) takes the light of
// the ground it stands on, each pixel by the ground's own dots (veil_pixel), the storm band's edge included: a tile's table whole would
// lie flat grey on a ground the band only dots.
// A reed takes it too when its picture crosses the veil's edge (reed_on_edge), each pixel by the ground under it. `reed`: null for what is
// not a reed, else whether the reed's picture crosses that edge; a reed's green reads as 106 in the storm and in the dark (reed_pick).
export function clump_ink(sc, port, kind, lut, reed = null) {
  const own = reed !== null;
  if (reed !== true && !WICKLE_CLUMP_SPRITES.includes(kind)) {
    return { lut: own && lut === sc.wl.storm ? reed_pick(lut) : lut, cut: null, light: null };
  }
  const look = ground_tint(sc, port);
  const tint = own ? reed_tint(sc, look) : look;
  return { lut: null, cut: null, light: (x, y, colour) => veil_pixel(sc.veil, tint, x + port.x, y + port.y, colour) };
}

// At night a reed's ring (134, 144) is drawn as the reed's own colours (110, 126), before the table and the veil, so it fades with its
// reed (pixel desk 12-24). The water's glints keep 134 and 144. `ink` is the reed's, changed in place; lut copies are made once each.
const RING_OWN = Uint8Array.from({ length: 256 }, (_, colour) => (colour === 134 ? 110 : colour === 144 ? 126 : colour));
const ring_luts = new WeakMap();
function reed_ring_ink(sc, ink) {
  if (sc.light.veil !== sc.light.veil_night) return;
  const was = ink.light;
  if (was !== null) { ink.light = (x, y, colour) => was(x, y, RING_OWN[colour]); return; }
  let lut = ring_luts.get(ink.lut);
  if (lut === undefined) {
    lut = ink.lut.slice();
    lut[134] = ink.lut[110];
    lut[144] = ink.lut[126];
    ring_luts.set(ink.lut, lut);
  }
  ink.lut = lut;
}

// A lamped prop (a tree's trunk or a reed) is dark where the night's lamp does not reach, as the ground is; a reed's ring fades with it.
export function lamp_ink(sc, ink, reed) {
  ink.lamp = sc.light;
  if (reed) reed_ring_ink(sc, ink);
}

// Whether the picture of sprite `kind` laid with its foot at `at` lies over a tile under the veil, or next to one (the veil's edge is
// rounded inside the tiles beside a hidden one): only such a reed is lit pixel by pixel; the others as their tile.
export function reed_on_edge(sc, set, kind, at) {
  const left = at.x - set.sprite_ax[kind], top = at.y - set.sprite_ay[kind];
  const x1 = Math.floor((left + set.sprite_w[kind] - 1) / TILE) + 1, y1 = Math.floor((top + set.sprite_h[kind] - 1) / TILE) + 1;
  for (let ty = Math.floor(top / TILE) - 1; ty <= y1; ty++) {
    for (let tx = Math.floor(left / TILE) - 1; tx <= x1; tx++) if (veil_hidden(sc.veil, tx, ty)) return true;
  }
  return false;
}

// The ground is the tiles and decals, then the open ways up (so the veil and the light take them as they take the wall), then the veil.
// sc is the scene, as in world_draw (render/world.mjs).
function ground_under_draw(port, world, set, sc) {
  const tint = ground_tint(sc, port);
  ground_draw(port, world.place, sc.lv, set);
  wayups_draw(port, sc.lv, sc, weather_light(sc));
  veil_apply(port, world, sc.veil, tint, { at_x: 0, at_y: 0, wl: tint.wl });
}

// The walk's ground: as above, with the ripple on a side the walk is refused for water, and the Probe's reach line on it where the place's
// edge is the reach's edge (render/reach-edge.mjs).
export function world_ground_draw(port, world, set, sc) {
  ground_under_draw(port, world, set, sc);
  const tint = ground_tint(sc, port);
  reach_edge_draw(port, sc.game, sc.lv, world.realm, (x, y, colour) => veil_pixel(sc.veil, tint, x, y, colour));
}

// The watch view's land is the place behind her, not a map to read: the view's panel colour (NIGHT) laid over the ground through a dither,
// 11 of 16 pixels, in every light (picture 04). view is the view's pixels; the rest as world_ground_draw.
const NIGHT = 2;
const WASH_LEVEL = 11;
export function world_watch_ground_draw(view, port, world, set, sc) {
  ground_under_draw(port, world, set, sc);
  dither(view, rect(0, BAR_H, VIEW_W, VIEW_H), NIGHT, WASH_LEVEL);
}
