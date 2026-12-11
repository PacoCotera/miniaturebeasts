// Your land as a picture (land-build-2c): the seed's patch with each tucked-away mibi's Companion frame set on it, drawn back to
// front by the row
// she stands on, so a nearer figure overlaps a farther one. The figures are the Companion's own 32 px game frames at 1x
// (assets/creature, in the
// creature pack: palette numbers, 0 clear); a frame is set by its drawn pixels, her feet on the standing point, never scaled.
// Pure: `art` is { palette, frames } (land-files.mjs), `patch` the decoded patch ({ w, h, rgba }).
import { C, RGB } from "./pixels.mjs";

const SIZE = 32;   // the Companion's frame is 32 x 32 (data/creatures.mjs CREATURE_SIZE)

// The drawn box of a frame, [left, top, right, bottom] (right and bottom one past the last drawn pixel).
function drawnBox(pixels) {
  let left = SIZE, top = SIZE, right = 0, bottom = 0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!pixels[y * SIZE + x]) continue;
    left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  return [left, top, right, bottom];
}

// One figure: her frame set with the middle of its feet at (x, y), facing `flip`.
function setFigure(out, [width, height], art, { frame, x, y, flip }) {
  const pixels = art.frames[frame], [left, top, right, bottom] = drawnBox(pixels);
  const startX = Math.round(x - (right - left) / 2), startY = Math.round(y) - (bottom - top);
  for (let row = top; row < bottom; row++) for (let i = 0; i < right - left; i++) {
    const number = pixels[row * SIZE + (flip ? right - 1 - i : left + i)], at = startX + i, down = startY + row - top;
    if (!number || at < 0 || at >= width || down < 0 || down >= height) continue;
    const place = (down * width + at) * 4;
    out.set([art.palette[number * 3], art.palette[number * 3 + 1], art.palette[number * 3 + 2], 255], place);
  }
}

// A flat plate under a line of words (the empty land's one line): the spec's rect, colour and alpha.
function setPlate(out, [width, height], { rect: [left, top, across, down], colour, alpha }) {
  const [red, green, blue] = RGB[C[colour]], opacity = alpha / 255;
  const mix = (colour, under) => Math.round(colour * opacity + under * (1 - opacity));
  for (let row = Math.max(0, top); row < Math.min(height, top + down); row++) {
    for (let col = Math.max(0, left); col < Math.min(width, left + across); col++) {
      const place = (row * width + col) * 4;
      out.set([mix(red, out[place]), mix(green, out[place + 1]), mix(blue, out[place + 2])], place);
    }
  }
}

// request: { size: [width, height], at: [x, y] (where the patch's top left sits), ground (the colour under it), figures: [{ frame,
// x, y, flip }], plate }
export function landPicture(request, patch, art) {
  const [width, height] = request.size, out = new Uint8ClampedArray(width * height * 4), [red, green, blue] = RGB[C[request.ground]];
  for (let i = 0; i < width * height; i++) { out[i * 4] = red; out[i * 4 + 1] = green; out[i * 4 + 2] = blue; out[i * 4 + 3] = 255; }
  const [left, top] = request.at, across = Math.min(patch.w, width - left);
  for (let y = 0; y < patch.h && y + top < height; y++) {
    out.set(patch.rgba.subarray(y * patch.w * 4, (y * patch.w + across) * 4), ((y + top) * width + left) * 4);
  }
  for (const figure of [...request.figures].sort((near, far) => near.y - far.y)) setFigure(out, request.size, art, figure);
  if (request.plate) setPlate(out, request.size, request.plate);
  return { w: width, h: height, rgba: () => out };
}
