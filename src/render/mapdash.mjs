// A one-pixel dashed line into the view, the one function behind the storm's two edges and the reach's square on the map
// (render/mapweather.mjs, render/map.mjs). Our own blitter, no LVGL call. Whole numbers only.
import { VIEW_W, VIEW_H } from '../data/walk.mjs';

// The line `line` ({ x, y, len, vertical }) from (x, y): len pixels down when vertical is 1 and across when it is 0, drawn dash.on pixels
// then left dash.off, the first dash starting at (x, y); the pixels off the view are not drawn.
export function dash_line(view, line, dash, colour) {
  const period = dash.on + dash.off;
  for (let i = 0; i < line.len; i++) {
    if (i % period >= dash.on) continue;
    const x = line.vertical === 1 ? line.x : line.x + i;
    const y = line.vertical === 1 ? line.y + i : line.y;
    if (x >= 0 && y >= 0 && x < VIEW_W && y < VIEW_H) view[y * VIEW_W + x] = colour;
  }
}
