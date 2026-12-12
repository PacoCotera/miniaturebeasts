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
// `scale` is a whole number (the close view draws each of her pixels as a square of scale x scale, never blurred).
function setFigure(out, [width, height], art, { frame, x, y, flip }, scale = 1) {
  const pixels = art.frames[frame], [left, top, right, bottom] = drawnBox(pixels);
  const startX = Math.round(x - ((right - left) * scale) / 2), startY = Math.round(y) - (bottom - top) * scale;
  for (let row = top; row < bottom; row++) for (let i = 0; i < right - left; i++) {
    const number = pixels[row * SIZE + (flip ? right - 1 - i : left + i)];
    if (!number) continue;
    const rgba = [art.palette[number * 3], art.palette[number * 3 + 1], art.palette[number * 3 + 2], 255];
    for (let down = 0; down < scale; down++) for (let along = 0; along < scale; along++) {
      const at = startX + i * scale + along, line = startY + (row - top) * scale + down;
      if (at < 0 || at >= width || line < 0 || line >= height) continue;
      out.set(rgba, (line * width + at) * 4);
    }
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

// One pixel of the picture: `canvas` is { out, size }, `colour` [red, green, blue], `opacity` 0 to 1 over what is there.
function put(canvas, col, row, colour, opacity = 1) {
  const { out, size: [width, height] } = canvas;
  if (col < 0 || row < 0 || col >= width || row >= height) return;
  const place = (row * width + col) * 4;
  for (let channel = 0; channel < 3; channel++) {
    out[place + channel] = Math.round(colour[channel] * opacity + out[place + channel] * (1 - opacity));
  }
}

// The ring: a thin ellipse round her feet (UI, drawn: a diagram mark, not a creature), the darker ink under the
// light so it reads on any ground.
function setRing(canvas, { x, y, rx, ry, colour }) {
  for (const [grow, shade] of [[1, "ink"], [0, colour]]) {
    const across = rx + grow, down = ry + grow, rgb = RGB[C[shade]];
    for (let row = Math.floor(y - down - 1); row <= Math.ceil(y + down + 1); row++) {
      for (let col = Math.floor(x - across - 1); col <= Math.ceil(x + across + 1); col++) {
        const reach = ((col - x) / across) ** 2 + ((row - y) / down) ** 2;
        if (reach >= 0.7 && reach <= 1.15) put(canvas, col, row, rgb);
      }
    }
  }
}

// The count badge of a shared place: a small pill with its number, the number set in a 3 x 5 pixel face at `scale`
// (a number is a diagram mark, drawn).
const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001",
  "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];
function badgeWidth(text, scale) { return text.length * 3 * scale + (text.length - 1) * scale; }
function setPill(canvas, { x, y, height, colour, alpha, scale }, across) {
  const round = height / 2, half = Math.max(round, across / 2 + scale + 1), fill = RGB[C[colour]];
  for (let row = Math.floor(y - round); row <= Math.ceil(y + round); row++) {
    for (let col = Math.floor(x - half); col <= Math.ceil(x + half); col++) {
      const centre = Math.max(x - half + round, Math.min(x + half - round, col));   // a pill: a disc swept along a line
      if ((col - centre) ** 2 + (row - y) ** 2 <= round * round) put(canvas, col, row, fill, alpha / 255);
    }
  }
}
function setDigits(canvas, { x, y, ink, scale }, text, across) {
  const digit = RGB[C[ink]], top = Math.round(y - (5 * scale) / 2), left = Math.round(x - across / 2);
  [...text].forEach((char, place) => DIGITS[+char].split("").forEach((bit, cell) => {
    if (bit !== "1") return;
    for (let down = 0; down < scale; down++) {
      for (let along = 0; along < scale; along++) {
        put(canvas, left + place * 4 * scale + (cell % 3) * scale + along, top + Math.floor(cell / 3) * scale + down, digit);
      }
    }
  }));
}
function setBadge(canvas, badge) {
  const text = String(badge.count), across = badgeWidth(text, badge.scale);
  setPill(canvas, badge, across);
  setDigits(canvas, badge, text, across);
}

// Her face on the label: her frame's drawn box shrunk to fit a square of `side` pixels by nearest pixel (the
// Companion's own frame, no new art).
function setFace(canvas, art, { frame, flip, x, y, side }) {
  const pixels = art.frames[frame], [left, top, right, bottom] = drawnBox(pixels), across = right - left, down = bottom - top;
  const scale = Math.max(across, down) / side, shownAcross = Math.max(1, Math.round(across / scale));
  const shownDown = Math.max(1, Math.round(down / scale));
  for (let row = 0; row < shownDown; row++) {
    for (let col = 0; col < shownAcross; col++) {
      const from = Math.min(across - 1, Math.floor(col * scale)), line = top + Math.min(down - 1, Math.floor(row * scale));
      const number = pixels[line * SIZE + (flip ? right - 1 - from : left + from)];
      if (!number) continue;
      const rgb = [art.palette[number * 3], art.palette[number * 3 + 1], art.palette[number * 3 + 2]];
      put(canvas, Math.round(x + (side - shownAcross) / 2) + col, Math.round(y + (side - shownDown) / 2) + row, rgb);
    }
  }
}

// request: { size: [width, height], at: [x, y] (where the patch's top left sits), ground (the colour under it), figures: [{ frame,
// x, y, flip }], scale (a whole number, 1 the whole view) and cam ([x, y] scaled pixels the close view starts into the patch), plate, ring: { x, y, rx, ry, colour } | null, badges: [{ x, y, count, height, colour, alpha, ink,
// scale }], label: { plate, faceBack, face } | null }
export function landPicture(request, patch, art) {
  const [width, height] = request.size, out = new Uint8ClampedArray(width * height * 4), [red, green, blue] = RGB[C[request.ground]];
  for (let i = 0; i < width * height; i++) { out[i * 4] = red; out[i * 4 + 1] = green; out[i * 4 + 2] = blue; out[i * 4 + 3] = 255; }
  const [left, top] = request.at, across = Math.min(patch.w, width - left), scale = request.scale ?? 1;
  if (scale === 1) for (let y = 0; y < patch.h && y + top < height; y++) {
    out.set(patch.rgba.subarray(y * patch.w * 4, (y * patch.w + across) * 4), ((y + top) * width + left) * 4);
  } else {   // the close view: the patch at a whole-number scale, the window starting `cam` (scaled pixels) into it
    const [camX, camY] = request.cam;
    for (let y = top; y < height; y++) {
      const from = Math.floor((y - top + camY) / scale); if (from < 0 || from >= patch.h) continue;
      for (let x = left; x < width; x++) {
        const at = Math.floor((x - left + camX) / scale); if (at < 0 || at >= patch.w) continue;
        const place = (y * width + x) * 4, source = (from * patch.w + at) * 4;
        out[place] = patch.rgba[source]; out[place + 1] = patch.rgba[source + 1]; out[place + 2] = patch.rgba[source + 2]; out[place + 3] = 255;
      }
    }
  }
  const canvas = { out, size: request.size };
  if (request.ring) setRing(canvas, request.ring);
  for (const figure of [...request.figures].sort((near, far) => near.y - far.y)) setFigure(out, request.size, art, figure, scale);
  for (const badge of request.badges ?? []) setBadge(canvas, badge);
  if (request.label) {
    setPlate(out, request.size, request.label.plate); setPlate(out, request.size, request.label.faceBack);
    setFace(canvas, art, request.label.face);
  }
  if (request.plate) setPlate(out, request.size, request.plate);
  return { w: width, h: height, rgba: () => out };
}
