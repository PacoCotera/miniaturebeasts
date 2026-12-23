// The ground of the world view as the walk shows it: the place's tiles and decals in the clock's light, the veil's dither over what is not
// seen. The walk (world.mjs) draws everything else on it; the watch view lies on it alone. Our own blitter, no LVGL call.
import { ground_draw } from './ground.mjs';
import { veil_apply } from './veil.mjs';
import { wl_new, wl_set } from './weather.mjs';
import { wayups_draw } from './wayup.mjs';
import { dither } from './cargo.mjs';
import { rect } from './blit.mjs';
import { BAR_H, VIEW_W, VIEW_H } from '../data/walk.mjs';

// The weather's record for this frame: made when the scene first needs it, set from the game and the clock's level.
export function weather_light(sc) {
  if (sc.wl === undefined) sc.wl = wl_new(sc.light.tables);
  wl_set(sc.wl, sc.game, sc.light.level, sc.wart);
  return sc.wl;
}

// The ground is the tiles and decals, then the open ways up (so the veil and the light take them as they take the wall), then the veil.
// sc is the scene, as in world_draw (render/world.mjs).
export function world_ground_draw(port, world, set, sc) {
  const light = sc.light;
  const wl = weather_light(sc);
  const soft = wl.band !== 0 || wl.fog_on !== 0 ? wl : null;
  ground_draw(port, world.place, sc.lv, set);
  wayups_draw(port, sc.lv, sc, wl);
  if (wl.overcast !== 0) veil_apply(port, world, sc.veil, { lut: wl.storm, dark: wl.veil_storm, dots: 1 }, { at_x: 0, at_y: 0, wl: soft });
  else veil_apply(port, world, sc.veil, { lut: light.ground, dark: light.veil, dots: light.dots }, { at_x: 0, at_y: 0, wl: soft });
}

// The watch view's land is the place behind her, not a map to read: the view's panel colour (NIGHT) laid over the ground through a dither,
// 11 of 16 pixels, in every light (picture 04). view is the view's pixels; the rest as world_ground_draw.
const NIGHT = 2;
const WASH_LEVEL = 11;
export function world_watch_ground_draw(view, port, world, set, sc) {
  world_ground_draw(port, world, set, sc);
  dither(view, rect(0, BAR_H, VIEW_W, VIEW_H), NIGHT, WASH_LEVEL);
}
