// The ground of the world view as the walk shows it: the place's tiles and decals in the clock's light, the veil's dither over what is not
// seen. The walk (world.mjs) draws everything else on it; the watch view lies on it alone. Our own blitter, no LVGL call.
import { ground_draw } from './ground.mjs';
import { veil_apply } from './veil.mjs';
import { wl_new, wl_set } from './weather.mjs';

// The weather's record for this frame: made when the scene first needs it, set from the game and the clock's level.
export function weather_light(sc) {
  if (sc.wl === undefined) sc.wl = wl_new(sc.light.tables);
  wl_set(sc.wl, sc.game, sc.light.level);
  return sc.wl;
}

// sc as in world_draw (render/world.mjs).
export function world_ground_draw(port, world, set, sc) {
  const light = sc.light;
  const wl = weather_light(sc);
  const soft = wl.band !== 0 || wl.fog_on !== 0 ? wl : null;
  ground_draw(port, world.place, sc.lv, set);
  if (wl.overcast !== 0) veil_apply(port, world, sc.veil, { lut: wl.storm, dark: wl.veil_storm, dots: 1 }, { at_x: 0, at_y: 0, wl: soft });
  else veil_apply(port, world, sc.veil, { lut: light.ground, dark: light.veil, dots: light.dots }, { at_x: 0, at_y: 0, wl: soft });
}
