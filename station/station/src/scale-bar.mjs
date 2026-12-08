// The track of a scale bar on the hatch card (hatchcard.json regions.rows.bar.track; picture 11 of the Station walk): the bar itself
// shows its scale, one end's colour running to the other's, dimmed toward the panel so the marks on it stay the brightest thing.
// The two colours are the trait's own (coat-colours.mjs); the ends are rounded like the bar. Pure: the same request gives the same bytes.
// `from`, `to` are "#rrggbb"; `ground` is an RGB triple; `dim` is how much of the trait's colour stays (0..1).
const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

// What the asset cache reads of a picture: its size and its pixels.
class Picture { constructor(width, height, pixels) { this.w = width; this.h = height; this.rgba = () => pixels; } }

export function scaleBarPicture({ size: [width, height], radius, from, to, dim, ground }) {
  const start = channels(from), end = channels(to), out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    // a corner pixel is in when its centre is within `radius` of the corner circle's centre (all doubled to stay whole)
    const toLeft = Math.max(2 * radius - (2 * x + 1), (2 * x + 1) - 2 * (width - radius), 0);
    const toTop = Math.max(2 * radius - (2 * y + 1), (2 * y + 1) - 2 * (height - radius), 0);
    if (toLeft * toLeft + toTop * toTop > 4 * radius * radius) continue;
    const along = width > 1 ? x / (width - 1) : 0, at = (y * width + x) * 4;
    for (let channel = 0; channel < 3; channel++) {
      const colour = start[channel] + (end[channel] - start[channel]) * along;
      out[at + channel] = Math.round(ground[channel] + (colour - ground[channel]) * dim);
    }
    out[at + 3] = 255;
  }
  return new Picture(width, height, out);
}
