// The band's flash of each beat on the map (the reference's FX.bolts, :5452): a 1 px cream outline round the cell it fell on, for
// MAPFLASH_MS. Drawn over the weather and before the strike, as the reference's order has it. The layer's record says which cells and
// when they began (main-fx.mjs). Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPFILE_CELLS_W, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';
import { MAPFLASH_MS } from '../data/map.mjs';
import { COLOUR_CREAM } from '../data/hold.mjs';

// One pixel of the view in cream, when it lies in the view.
function pixel_put(view, x, y) {
  if (x >= 0 && y >= 0 && x < VIEW_W && y < VIEW_H) view[y * VIEW_W + x] = COLOUR_CREAM;
}

// The outline of the rectangle with its top left at (x, y), `width` wide and `height` high.
function outline_put(view, x, y, width, height) {
  for (let i = 0; i < width; i++) {
    pixel_put(view, x + i, y);
    pixel_put(view, x + i, y + height - 1);
  }
  for (let j = 0; j < height; j++) {
    pixel_put(view, x, y + j);
    pixel_put(view, x + width - 1, y + j);
  }
}

// The flashes of the layer's record that are still alive, on the window `win`: none for a cell off the window.
export function mapflash_draw(view, layer, win) {
  const width = MAPFILE_TILES_W * win.scale;
  const height = MAPFILE_TILES_H * win.scale;
  for (let k = 0; k < layer.flash_n; k++) {
    if (layer.now - layer.flash_at[k] >= MAPFLASH_MS) continue;
    const i = (layer.flash_cell[k] % MAPFILE_CELLS_W) - win.col;
    const j = ((layer.flash_cell[k] / MAPFILE_CELLS_W) | 0) - win.row;
    if (i < 0 || j < 0 || i >= win.cols || j >= win.rows) continue;
    outline_put(view, win.x + i * width, win.y + j * height, width, height);
  }
}
