// The start flag in the place being drawn, and where the marks that would lie under it stand instead (render/mapmarks.mjs). The flag is
// drawn last, so a mark under it steps aside to the nearest spot of the place clear of the flag and of every other mark.
import { MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAP_SIZE_CLOSE, MAPPIECE_FLAG_20 } from '../data/map.mjs';

// Where marks that stepped aside from the flag came to rest (x, y, wide, high each): a later mark stays clear. Only the flag's place has a
// flag, so only one place has any.
const landed = [];

// The boxes (x, y, wide, high) of the flag's place's other marks clear of the flag, noted first: a mark stepping aside keeps clear of them.
const kept = [];

// Where a mark's top left goes (aside).
export const stand = { x: 0, y: 0 };

// A new draw: nothing has stepped aside and nothing is noted.
export function flag_clear() {
  landed.length = 0;
  kept.length = 0;
}

// The flag's picture in the place `cell` (corner (left, top)) of the scene, wholly inside the place as middle_blit draws it, into the
// scene's flag_* fields (flag_wide is 0 for a place with no flag) and place_* edges.
export function flag_place(scene, cell, left, top) {
  const art = scene.art;
  const scale = scene.win.scale;
  scene.place_left = left;
  scene.place_right = left + MAPFILE_TILES_W * scale;
  scene.place_top = top;
  scene.place_bottom = top + MAPFILE_TILES_H * scale;
  const flagged = cell === scene.game.start_cell && scene.map.ok === 1;
  scene.flag_wide = flagged && scene.size !== MAP_SIZE_CLOSE ? art.widths[MAPPIECE_FLAG_20] : 0;   // the close size draws no flag
  if (scene.flag_wide === 0) return;
  scene.flag_high = art.heights[MAPPIECE_FLAG_20];
  const x = left + scene.map.flag_x[cell] * scale + (scale >> 1) - (scene.flag_wide >> 1);
  const y = top + scene.map.flag_y[cell] * scale + (scale >> 1) - (scene.flag_high >> 1);
  scene.flag_left = Math.min(Math.max(x, left), scene.place_right - scene.flag_wide);
  scene.flag_top = Math.min(Math.max(y, top), scene.place_bottom - scene.flag_high);
}

// Does the box (x, y, wide, high) lie over the flag?
export function on_flag(scene, x, y, wide, high) {
  const across = x < scene.flag_left + scene.flag_wide && x + wide > scene.flag_left;
  return scene.flag_wide !== 0 && across && y < scene.flag_top + scene.flag_high && y + high > scene.flag_top;
}

// Does the box (x, y, wide, high) lie over any box of `list` (x, y, wide, high each)?
function over_any(list, x, y, wide, high) {
  for (let at = 0; at < list.length; at += 4) {
    const across = x < list[at] + list[at + 2] && x + wide > list[at];
    if (across && y < list[at + 1] + list[at + 3] && y + high > list[at + 1]) return true;
  }
  return false;
}

// Notes the box of a mark in the flag's place if it stands clear of the flag: a mark stepping aside keeps clear of it.
export function note_kept(scene, x, y, wide, high) {
  if (!on_flag(scene, x, y, wide, high)) kept.push(x, y, wide, high);
}

// Does the box lie over the flag or over a mark that stepped aside? Only the flag's place has either.
export function taken(scene, x, y, wide, high) {
  return on_flag(scene, x, y, wide, high) || (scene.flag_wide !== 0 && over_any(landed, x, y, wide, high));
}

// A wide by high mark with its top left at (x, y) that lies under the flag is moved to the nearest spot of the whole place clear of the
// flag and of every mark noted or stepped aside, into `stand`; unmoved when it does not touch the flag or the place holds no clear
// spot. Where it lands is noted for the marks after it.
export function aside(scene, x, y, wide, high) {
  stand.x = x;
  stand.y = y;
  if (!on_flag(scene, x, y, wide, high)) return;
  let best = -1;
  for (let at = scene.place_top; at + high <= scene.place_bottom; at++) {
    for (let side = scene.place_left; side + wide <= scene.place_right; side++) {
      const away = (side - x) * (side - x) + (at - y) * (at - y);
      if (best >= 0 && away >= best) continue;
      if (taken(scene, side, at, wide, high) || over_any(kept, side, at, wide, high)) continue;
      best = away;
      stand.x = side;
      stand.y = at;
    }
  }
  if (best >= 0) landed.push(stand.x, stand.y, wide, high);
}
