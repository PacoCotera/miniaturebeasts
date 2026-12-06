// The top bar's corner map, kept out of main.mjs: the picture the screen shows (made once, in the module's memory), and the draw
// of his place into it after a press, only when something it shows has changed (render/cornermap.mjs). The flash of the tiles a
// Call lifted is the effects' (main-fx.mjs).
import { cornermap_new, cornermap_draw } from './render/cornermap.mjs';
import { corner_image } from './main-load.mjs';
import { fx_flash } from './main-fx.mjs';
import { screen_corner_changed } from './ui/screen.mjs';

const corner = cornermap_new();
let image = null;   // the picture's handles: { dsc, palette(), pixels() }

// The corner map's picture, in the module's memory with the page's palette: returns its image descriptor for the screen.
export function corner_build(lvgl, loaded) {
  image = corner_image(lvgl, loaded);
  return image.dsc;
}

// Draws the corner map for the game as it stands, and tells the screen when the picture changed.
export function corner_paint(game, loaded) {
  if (cornermap_draw(corner, image.pixels(), game, loaded, fx_flash()) === 1) screen_corner_changed();
}
