// Your land as a picture (land-build-2c): the seed's patch with each tucked-away mibi's Companion frame set on it, drawn back to
// front by the row
// she stands on, so a nearer figure overlaps a farther one. The figures are the Companion's own 32 px game frames at 1x
// (assets/creature, in the
// creature pack: palette numbers, 0 clear); a frame is set by its drawn pixels, her feet on the standing point, never scaled.
// Pure: `art` is { palette, frames } (land-files.mjs), `patch` the decoded patch ({ w, h, rgba }).
import { C, RGB } from "./pixels.mjs";
import { tableOf } from "./light-grade.mjs";
import { ELDER_MARK_ROWS, ELDER_MARK_RGB } from "./elder-mark.mjs";
import { GRADES, grade as gradeOf } from "../../../src/render/day-grade.mjs";

// The mibi figures take half the ground's grade at dusk, night and dawn; landmarks and scenery take the whole.
const FIGURE_SHARE = 0.5;
const SIZE = 32;   // the Companion's frame is 32 x 32 (data/creatures.mjs CREATURE_SIZE)

// The clock's light on the whole view (the field's own grades, src/render/day-grade.mjs: dawn, dusk, night): `light` is the
// share of each, { dawn, dusk, night } (light-grade.mjs landLight), and a colour is the mix of itself and its graded self by
// those shares. null is the day. Remembered per colour, as a patch holds few. `share` takes that part of the grade only (the mibi
// figures take half: each kind's colours and face still read, a sleeper is found without the ring).
function lighter(light, share = 1) {
  if (!light) return null;
  const names = Object.keys(light).filter((name) => light[name] > 0), seen = new Map();
  const rest = 1 - share * names.reduce((sum, name) => sum + light[name], 0);
  return (colour) => {
    const key = (colour[0] << 16) | (colour[1] << 8) | colour[2];
    let got = seen.get(key);
    if (!got) {
      const rgb = colour.slice(0, 3), mixed = rgb.map((value) => value * rest);
      for (const name of names) {
        gradeOf(rgb, GRADES[name]).forEach((value, channel) => { mixed[channel] += value * light[name] * share; });
      }
      got = mixed.map((value) => Math.round(value)); seen.set(key, got);
    }
    return got;
  };
}

// The pixels of rows `from` to `to` of `out` (`width` wide) through the light; alpha as it is.
function setLight(out, width, [from, to], lit) {
  for (let at = from * width * 4; at < to * width * 4; at += 4) out.set(lit([out[at], out[at + 1], out[at + 2]]), at);
}

// The drawn box of a frame, [left, top, right, bottom] (right and bottom one past the last drawn pixel).
function drawnBox(pixels) {
  let left = SIZE, top = SIZE, right = 0, bottom = 0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!pixels[y * SIZE + x]) continue;
    left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  return [left, top, right, bottom];
}

// One of her pixels as a square of scale x scale, never blurred; what falls outside the picture is left out.
function setSquare(out, [width, height], rgba, [startX, startY], scale) {
  for (let down = 0; down < scale; down++) for (let along = 0; along < scale; along++) {
    const at = startX + along, line = startY + down;
    if (at >= 0 && at < width && line >= 0 && line < height) out.set(rgba, (line * width + at) * 4);
  }
}

// One figure: her frame set with the middle of its feet at (x, y), facing `flip`.
function setFigure(out, size, art, { frame, x, y, flip }, lit = null) {
  const pixels = art.frames[frame], [left, top, right, bottom] = drawnBox(pixels);
  const startX = Math.round(x - (right - left) / 2), startY = Math.round(y) - (bottom - top);
  for (let row = top; row < bottom; row++) for (let i = 0; i < right - left; i++) {
    const number = pixels[row * SIZE + (flip ? right - 1 - i : left + i)];
    if (!number) continue;
    const colour = [art.palette[number * 3], art.palette[number * 3 + 1], art.palette[number * 3 + 2]];
    const rgba = [...(lit ? lit(colour) : colour), 255];
    setSquare(out, size, rgba, [startX + i, startY + (row - top)], 1);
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

// The plates that are there, in order, each a flat plate over what is under it.
function setPlates(out, size, plates) { for (const plate of plates) if (plate) setPlate(out, size, plate); }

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
// light so it reads on any ground. Its line is about 2 px wide at any size (`reach`: px inside the ellipse).
function setRing(canvas, { x, y, rx, ry, colour }) {
  for (const [grow, shade] of [[1, "ink"], [0, colour]]) {
    const across = rx + grow, down = ry + grow, rgb = RGB[C[shade]], unit = Math.min(across, down * 3);
    for (let row = Math.floor(y - down - 1); row <= Math.ceil(y + down + 1); row++) {
      for (let col = Math.floor(x - across - 1); col <= Math.ceil(x + across + 1); col++) {
        const reach = (1 - Math.hypot((col - x) / across, (row - y) / down)) * unit;
        if (reach >= -1 && reach <= 1.4) put(canvas, col, row, rgb);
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

// Her face on the label: her frame's drawn box at 1x (never shrunk or stretched: the Companion's own frame, no new art), centred in
// the square of `side` pixels, which holds a whole frame.
function setFace(canvas, art, { frame, flip, x, y, side }) {
  const pixels = art.frames[frame], [left, top, right, bottom] = drawnBox(pixels), across = right - left, down = bottom - top;
  for (let row = 0; row < down; row++) {
    for (let col = 0; col < across; col++) {
      const number = pixels[(top + row) * SIZE + (flip ? right - 1 - col : left + col)];
      if (!number) continue;
      const rgb = [art.palette[number * 3], art.palette[number * 3 + 1], art.palette[number * 3 + 2]];
      put(canvas, Math.round(x + (side - across) / 2) + col, Math.round(y + (side - down) / 2) + row, rgb);
    }
  }
}


// What one output pixel of a figure shows: the picture's pixels it covers (a box [x0, x1, y0, y1] in picture pixels) averaged by their
// alpha, as the colour and the share drawn; null where nothing is drawn. Only her ink counts (alpha 128 and up, as the ink box is
// measured): the picture's own flat contact shadow is fainter, and its part inside the box would show cut off straight at her feet.
function coverOf(pixels, src, [x0, x1, y0, y1]) {
  let red = 0, green = 0, blue = 0, alpha = 0, weight = 0;
  for (let sy = Math.floor(y0); sy < Math.ceil(y1); sy++) {
    for (let sx = Math.floor(x0); sx < Math.ceil(x1); sx++) {
      if (sx < 0 || sy < 0 || sx >= pixels.w || sy >= pixels.h) continue;
      const cover = (Math.min(x1, sx + 1) - Math.max(x0, sx)) * (Math.min(y1, sy + 1) - Math.max(y0, sy));
      const at = (sy * pixels.w + sx) * 4, seen = src[at + 3] < 128 ? 0 : (src[at + 3] / 255) * cover;
      red += src[at] * seen; green += src[at + 1] * seen; blue += src[at + 2] * seen; alpha += seen; weight += cover;
    }
  }
  return alpha > 0 && weight > 0 ? { colour: [red / alpha, green / alpha, blue / alpha], opacity: alpha / weight } : null;
}

// A figure of the rooms (land-follow-3): the mibi's own room picture (`pixels`: { w, h, rgba }, its ink box `box` [dx, dy, W, H]),
// drawn `height` pixels tall with her feet on (x, y), facing `flip`, averaged down from the picture (never stretched up past it). In the
// shallows (`ramp` rows > 0) her lowest rows fade into the water, a straight alpha ramp to nothing at her foot line. Only the ink box is
// drawn: the picture's own flat contact shadow lies outside it, and the soft one of setShadow stands in.
function setPainted(canvas, { pixels, box: [dx, dy, boxW, boxH], x, y, height, flip }, ramp) {
  const scale = height / boxH, across = Math.max(1, Math.round(boxW * scale)), src = pixels.rgba();
  const left = Math.round(x - across / 2), top = Math.round(y) - height;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < across; col++) {
      const from = dx + (flip ? across - 1 - col : col) / scale, down = dy + row / scale;
      const seen = coverOf(pixels, src, [from, from + 1 / scale, down, down + 1 / scale]);
      if (seen) put(canvas, left + col, top + row, seen.colour, seen.opacity * (ramp ? Math.min(1, (height - row - 0.5) / ramp) : 1));
    }
  }
}

// How wide a figure is drawn: its ink box's width at its height.
const widthOf = ({ box: [, , boxW, boxH], height }) => Math.max(1, Math.round((boxW * height) / boxH));

// The soft shadow under a figure: an ellipse `width` of her width across and `ratio` of that tall, black at `alpha` in the centre and
// nothing at the rim, centred under her feet (a diagram mark, drawn).
function setShadow(canvas, figure, { width, ratio, alpha }) {
  const rx = Math.round((widthOf(figure) * width) / 2), ry = Math.max(2, Math.round(rx * ratio));
  const x = Math.round(figure.x), y = Math.round(figure.y);
  for (let row = y - ry; row <= y + ry; row++) for (let col = x - rx; col <= x + rx; col++) {
    const reach = Math.hypot((col - x) / rx, (row - y) / ry);
    if (reach < 1) put(canvas, col, row, [0, 0, 0], (alpha / 255) * (1 - reach));
  }
}

// Her body's width: the span [from, to) of her ink (alpha 128 and up, as the ink box is measured) in the lowest third of her ink box,
// in the box's own pixels: not her wings, tail or fin. Measured from her own picture, once for each picture.
const bodies = new Map();
function bodySpan(id, pixels, [dx, dy, boxW, boxH]) {
  const key = `${id}|${dx},${dy},${boxW},${boxH}`;
  if (!bodies.has(key)) {
    const src = pixels.rgba(); let from = boxW, to = 0;
    for (let row = dy + Math.floor((boxH * 2) / 3); row < dy + boxH; row++) for (let col = dx; col < dx + boxW; col++) {
      if (src[(row * pixels.w + col) * 4 + 3] < 128) continue;
      from = Math.min(from, col - dx); to = Math.max(to, col - dx + 1);
    }
    bodies.set(key, to > from ? [from, to] : [0, boxW]);
  }
  return bodies.get(key);
}

// The tight dark shadow on her foot line: an ellipse `width` of her body's width across and `ratio` of its own width tall, black at
// `alpha`, full until `solid` of the way out, then fading to nothing at the rim; centred on her body's span (mirrored with her).
function setTight(canvas, figure, pixels, { width, ratio, alpha, solid }) {
  const [from, to] = bodySpan(figure.id, pixels, figure.box), [, , boxW, boxH] = figure.box, scale = figure.height / boxH;
  const across = Math.max(1, Math.round(boxW * scale)), middle = (from + to) / 2, along = (figure.flip ? boxW - middle : middle) * scale;
  const x = Math.round(figure.x - across / 2) + along, y = Math.round(figure.y);
  const rx = ((to - from) * scale * width) / 2, ry = Math.max(1.5, rx * ratio);
  for (let row = Math.floor(y - ry); row <= Math.ceil(y + ry); row++) for (let col = Math.floor(x - rx); col <= Math.ceil(x + rx); col++) {
    const reach = Math.hypot((col + 0.5 - x) / rx, (row + 0.5 - y) / ry);
    if (reach < 1) put(canvas, col, row, [0, 0, 0], (alpha / 255) * Math.min(1, (1 - reach) / (1 - solid)));
  }
}

// The ring of a mibi in the shallows: centred on her body at her fade line, `width` of her width, a soft pale line (a diagram mark, drawn).
function setRipple(canvas, figure, { width, hidden, alpha }) {
  const rx = Math.round((widthOf(figure) * width) / 2), ry = Math.max(3, Math.round(rx * 0.22)), x = Math.round(figure.x);
  const y = Math.round(figure.y) - Math.round((figure.height * hidden) / 2), pale = [226, 240, 240], reach = Math.min(rx, ry * 3);
  for (let row = y - ry - 2; row <= y + ry + 2; row++) for (let col = x - rx - 2; col <= x + rx + 2; col++) {
    const line = Math.abs(Math.hypot((col - x) / rx, (row - y) / ry) - 1) * reach;
    if (line < 1.5) put(canvas, col, row, pale, (alpha / 255) * (1 - line / 1.5));
  }
}

// One standing figure of the close view: her soft shadow and (on dry ground) the tight dark one, her ring when she wades, then she.
function setStanding(canvas, figure, request, pixels) {
  setShadow(canvas, figure, request.shadow);
  if (figure.wade) setRipple(canvas, figure, request.ripple);
  else setTight(canvas, figure, pixels, request.shadow.tight);
  setPainted(canvas, { ...figure, pixels }, figure.wade ? Math.round(figure.height * request.ripple.hidden) : 0);
}

// The light on the place and the figures together (light-grade.mjs landGain), rows `from` to `to`: each colour times its `mul`, then
// made `desat` greyer (towards its own luma).
function setGrade(out, width, [from, to], { mul, desat }) {
  for (let at = from * width * 4; at < to * width * 4; at += 4) {
    const colour = [0, 1, 2].map((channel) => out[at + channel] * mul[channel]);
    const grey = 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2];
    for (let channel = 0; channel < 3; channel++) out[at + channel] = Math.round(colour[channel] + (grey - colour[channel]) * desat);
  }
}

// The close view's painted place; with her diary open it is carried `cam` px left, so she stays in the part the panel leaves.
function setPlace(out, request, place) {
  const cam = Math.max(0, Math.min(request.cam | 0, place.w - 1)), [width] = request.size;
  for (let row = 0; row < place.h; row++) {
    out.set(place.rgba.subarray((row * place.w + cam) * 4, (row + 1) * place.w * 4), (request.at[1] + row) * width * 4);
  }
}

// The ground under everything: the patch as it is, or (the close view) the painted place of her ground, as signed.
function setGround(out, request, patch, place) {
  if (place) { setPlace(out, request, place); return; }
  const [width, height] = request.size, [left, top] = request.at, across = Math.min(patch.w, width - left);
  for (let y = 0; y < patch.h && y + top < height; y++) {
    out.set(patch.rgba.subarray(y * patch.w * 4, (y * patch.w + across) * 4), ((y + top) * width + left) * 4);
  }
}

// The colour of the piece's pixels that one output pixel covers (`box`: [x0, x1, y0, y1] in the piece's pixels): the average weighted by
// alpha, so the edge keeps its colour; null when the box is mostly clear.
function markColour(piece, [x0, x1, y0, y1]) {
  const sum = [0, 0, 0]; let alpha = 0, count = 0;
  for (let line = y0; line < Math.min(y1, piece.height); line++) for (let along = x0; along < Math.min(x1, piece.width); along++, count++) {
    const from = (line * piece.width + along) * 4, weight = piece.rgba[from + 3];
    for (let channel = 0; channel < 3; channel++) sum[channel] += piece.rgba[from + channel] * weight;
    alpha += weight;
  }
  return count && alpha / count >= 128 ? [...sum.map((total) => Math.round(total / alpha)), 255] : null;
}

// A landmark piece (land-landmark-1) drawn at `scale` with the middle of its foot (its bottom row) at (footX, footY).
function setMark(out, [width, height], piece, { footX, footY, scale }, lit = null) {
  const across = Math.max(1, Math.round(piece.width * scale)), down = Math.max(1, Math.round(piece.height * scale));
  const left = Math.round(footX - across / 2), top = Math.round(footY) - down;
  const span = (at) => [Math.floor(at / scale), Math.max(Math.floor(at / scale) + 1, Math.ceil((at + 1) / scale))];
  for (let row = 0; row < down; row++) for (let col = 0; col < across; col++) {
    const at = [left + col, top + row];
    if (at[0] < 0 || at[1] < 0 || at[0] >= width || at[1] >= height) continue;
    const colour = markColour(piece, [...span(col), ...span(row)]);
    if (colour) out.set(lit ? [...lit(colour), 255] : colour, (at[1] * width + at[0]) * 4);
  }
}

// The figures and the landmarks of a request in one list, each with the row it stands on.
const byRow = (request) => [
  ...request.figures.map((one) => ({ row: one.y, figure: one })), ...(request.marks ?? []).map((one) => ({ row: one.footY, mark: one })),
];

// The figures and the landmarks (request.marks: [{ file, footX, footY, scale }]) back to front by the row they stand on: the Companion's
// frames, or (the close view) the rooms' pictures with shadow and ring. A landmark is drawn after a figure on its own row.
function setFigures(canvas, request, art, hands) {
  const things = byRow(request), lit = lighter(request.light), litFigure = lighter(request.light, FIGURE_SHARE);
  for (const { figure, mark } of things.sort((near, far) => near.row - far.row)) {
    if (mark) setMark(canvas.out, canvas.size, hands.markOf(mark.file), mark, lit);
    else if (request.place) setStanding(canvas, figure, request, hands.pixelsOf(figure.id));
    else setFigure(canvas.out, request.size, art, figure, litFigure);
  }
}

// The label of the ringed mibi: its plate, and (the whole view) the square behind her face and her face; the close view's has the
// name only, so nothing of her face is drawn there.
function setLabel(canvas, art, { plate, faceBack, face, mark }) {
  setPlate(canvas.out, canvas.size, plate);
  // an elder's family mark after her name
  if (mark) ELDER_MARK_ROWS.forEach((row, dy) => [...row].forEach((dot, dx) => {
    if (dot === "A") put(canvas, mark.left + dx, mark.top + dy, ELDER_MARK_RGB);
  }));
  if (!face) return;
  setPlate(canvas.out, canvas.size, faceBack);
  setFace(canvas, art, face);
}

// request: { size: [width, height], at: [x, y] (where the patch's top left sits), ground (the colour under it), figures: [{ frame,
// x, y, flip }] (the Companion's frames) or, in the close view, `place` (the file letter of the painted place) and figures
// [{ id, box, x, y, height, flip, wade }] (the rooms' own pictures: `pixelsOf(id)` gives { w, h, rgba }), plate, ring: { x, y, rx, ry,
// colour } | null, badges: [{ x, y, count, height, colour, alpha, ink, scale }], label: { plate, faceBack, face, mark: { x, y } | null } | null, ripple, shadow,
// marks (the landmarks picked, sorted with the figures by their foot row: [{ file, footX, footY, scale }]), grade (the light on the
// place and the figures, { mul: [r, g, b], desat }, or null), cam (px the place is carried left, 0 or none),
// panel (plates drawn last: her diary's), canvas (the scene's own size, with `cover`), cover ({ from: [x, y, w, h] its part to show, cx }:
// the finished scene scaled to fill `size`, see `covered`) }
// light (the whole view and the offer's: the clock's dawn, dusk and night shares, none by day: the land, the landmarks and
// the figures take it; the ring, label, badges and plates do not),
// frame: { rect, colour, width } round the ringed landmark of its ask (or none).
// `placeOf(letter)` gives the painted place's pixels.
export function landPicture(request, patch, art, hands = {}) {
  if (request.drawnBack) return drawnBack(request, patch, art, hands);
  if (!request.cover) return composed(request, patch, art, hands);
  const { from, cx } = request.cover, whole = composed({ ...request, size: request.canvas, cover: null }, patch, art, hands);
  return pictureOf(request.size, covered(whole.rgba(), request.canvas[0], request.size, from, cx));
}

// The scene as one picture scaled to cover `size` (the rest on your land fills the screen): the part `from` [left, top, across, down]
// of the composed scene, scaled together (painting, figures, shadows, rings) by the one factor that covers the height, smooth, and
// the sides cropped from `crop` (px of the scaled picture) on.
function covered(src, wholeWidth, [width, height], [left, top, across, down], crop) {
  const factor = height / down, out = new Uint8ClampedArray(width * height * 4);
  const clamp = (at, low, size) => Math.max(low, Math.min(at, low + size - 1));
  const blend = (near, far, along) => near * (1 - along) + far * along;
  const pixel = (col, row, part) => src[(row * wholeWidth + col) * 4 + part];
  for (let row = 0; row < height; row++) {
    const fromRow = top + (row + 0.5) / factor - 0.5, row0 = Math.floor(fromRow), downBy = fromRow - row0;
    const upper = clamp(row0, top, down), lower = clamp(row0 + 1, top, down);
    for (let col = 0; col < width; col++) {
      const fromCol = left + (col + crop + 0.5) / factor - 0.5, col0 = Math.floor(fromCol), acrossBy = fromCol - col0;
      const near = clamp(col0, left, across), far = clamp(col0 + 1, left, across);
      for (let part = 0; part < 4; part++) {
        const high = blend(pixel(near, upper, part), pixel(far, upper, part), acrossBy);
        const low = blend(pixel(near, lower, part), pixel(far, lower, part), acrossBy);
        out[(row * width + col) * 4 + part] = blend(high, low, downBy);
      }
    }
  }
  return out;
}

export const pictureOf = ([width, height], out) => ({ w: width, h: height, rgba: () => out });

// A patch's painting drawn smaller (the offer, land-patch-1): each output pixel is the average of the patch's pixels it covers, with
// its top left at `left`, `top`; what falls outside the picture is left out.
function setScaled(out, [width, height], patch, [left, top], scale) {
  const across = Math.round(patch.w * scale), down = Math.round(patch.h * scale);
  for (let row = 0; row < down; row++) for (let col = 0; col < across; col++) {
    const at = [left + col, top + row]; if (at[0] < 0 || at[1] < 0 || at[0] >= width || at[1] >= height) continue;
    const colour = averageOf(patch, [col, row].map((at) => [at / scale, (at + 1) / scale]));
    if (colour) out.set(colour, (at[1] * width + at[0]) * 4);
  }
}

// The average colour of the patch's pixels in the box [[x0, x1], [y0, y1]] (at least one pixel), or null outside the patch.
function averageOf(patch, [[x0, x1], [y0, y1]]) {
  const sum = [0, 0, 0, 255], first = [Math.floor(x0), Math.floor(y0)];
  const last = [Math.max(first[0] + 1, Math.ceil(x1)), Math.max(first[1] + 1, Math.ceil(y1))];
  let count = 0;
  const [stopX, stopY] = [Math.min(last[0], patch.w), Math.min(last[1], patch.h)];
  for (let line = first[1]; line < stopY; line++) for (let col = first[0]; col < stopX; col++, count++) {
    for (let channel = 0; channel < 3; channel++) sum[channel] += patch.rgba[(line * patch.w + col) * 4 + channel];
  }
  return count ? sum.map((total, channel) => (channel < 3 ? Math.round(total / count) : 255)) : null;
}

// A frame round a rect: `width` px, drawn inside it.
function setFrame(canvas, { rect: [left, top, across, down], colour, width }) {
  const rgb = RGB[C[colour]];
  for (let row = top; row < top + down; row++) for (let col = left; col < left + across; col++) {
    if (row < top + width || row >= top + down - width || col < left + width || col >= left + across - width) put(canvas, col, row, rgb);
  }
}

// A dashed outline round a rect (a free place): dashes `dash` px long with `gap` px between, `width` px wide, drawn inside it.
function setDashed(canvas, { rect: [left, top, across, down], colour, width, dash, gap }) {
  const rgb = RGB[C[colour]], on = (along) => along % (dash + gap) < dash;
  for (let row = top; row < top + down; row++) for (let col = left; col < left + across; col++) {
    const side = row < top + width || row >= top + down - width, edge = col < left + width || col >= left + across - width;
    if ((side && on(col - left)) || (edge && on(row - top))) put(canvas, col, row, rgb);
  }
}

// The land's own mist under the offer: the patch's left edge, `mist` px of it (pure mist on every row of every patch), tiled over the
// whole picture (turned over at each end, so no seam shows), so the mist that edges each patch is the mist all round them.
function setMist(out, [width, height], patch, mist) {
  for (let row = 0; row < height; row++) for (let col = 0; col < width; col++) {
    const turn = row % (2 * patch.h), at = turn < patch.h ? turn : 2 * patch.h - 1 - turn;
    const from = (at * patch.w + (col % mist)) * 4;
    out.set(patch.rgba.subarray(from, from + 4), (row * width + col) * 4);
  }
}

// A figure of the offer's view kept inside its patch (`within`: [left, top, right, bottom] of the patch's drawn rect) by its own drawn
// size: moved down or in just enough, never more; the feet's place is kept when the figure already fits.
function keptIn(art, one) {
  if (!one.within) return one;
  const [left, top, right, bottom] = drawnBox(art.frames[one.frame]), [west, north, east, south] = one.within;
  const half = Math.ceil((right - left) / 2), clamp = (value, low, high) => Math.min(Math.max(value, low), Math.max(low, high));
  return { ...one, x: clamp(one.x, west + half, east - half), y: clamp(one.y, north + bottom - top, south) };
}

// The offer's view (`request.drawnBack`: { scale, places: [{ id, x, y }] every patch of the land and the offered one with where each one's
// top left stands, frame, outlines (rects of the free places, dashed as `dash`) }): the paintings drawn back, a frame round the offered
// one, the Companion's frames at 1x on them, the words' plate.
function drawnBack(request, patch, art, { otherOf, markOf }) {
  const [width, height] = request.size, out = new Uint8ClampedArray(width * height * 4), [red, green, blue] = RGB[C[request.ground]];
  for (let i = 0; i < width * height; i++) { out[i * 4] = red; out[i * 4 + 1] = green; out[i * 4 + 2] = blue; out[i * 4 + 3] = 255; }
  const { scale, places, frame, mist, outlines, dash } = request.drawnBack, canvas = { out, size: request.size };
  setMist(out, request.size, patch, mist);
  for (const place of places) {
    setScaled(out, request.size, place.id === request.patch ? patch : otherOf(place.id), [place.x, place.y], scale);
  }
  const lit = lighter(request.light);
  if (lit) setLight(out, width, [0, height], lit);   // the land, mist and ground take the light; outlines, frame, words do not
  for (const rect of outlines) setDashed(canvas, { rect, ...dash });
  setFrame(canvas, frame);
  const figures = request.figures.map((one) => keptIn(art, one)), litFigure = lighter(request.light, FIGURE_SHARE);
  const things = byRow({ ...request, figures });
  for (const { figure, mark } of things.sort((near, far) => near.row - far.row)) {
    if (mark) setMark(out, request.size, markOf(mark.file), mark, lit); else setFigure(out, request.size, art, figure, litFigure);
  }
  setPlates(out, request.size, [request.plate]);
  return pictureOf(request.size, out);
}

// The landmark ask's other spots, each outlined dashed.
function setOutlines(canvas, request) {
  for (const rect of request.outlines ?? []) setDashed(canvas, { rect, ...request.dash });
}

// The whole view's land under everything takes the clock's light (the close view has its own, `grade`, over all of it).
function setWholeLight(out, request) {
  if (request.light) setLight(out, request.size[0], [0, request.size[1]], lighter(request.light));
}

function composed(request, patch, art, hands) {
  const { placeOf } = hands;
  const [width, height] = request.size, out = new Uint8ClampedArray(width * height * 4), [red, green, blue] = RGB[C[request.ground]];
  for (let i = 0; i < width * height; i++) { out[i * 4] = red; out[i * 4 + 1] = green; out[i * 4 + 2] = blue; out[i * 4 + 3] = 255; }
  const place = request.place ? placeOf(request.place) : null, canvas = { out, size: request.size };
  setGround(out, request, patch, place);
  setWholeLight(out, request);
  if (request.ring) setRing(canvas, request.ring);
  setOutlines(canvas, request);
  if (request.frame) setFrame(canvas, request.frame);   // the landmark ask's frame round the ringed piece
  setFigures(canvas, request, art, hands);
  if (request.grade) setGrade(out, width, [request.at[1], request.at[1] + place.h], request.grade);
  for (const badge of request.badges ?? []) setBadge(canvas, badge);
  if (request.label) setLabel(canvas, art, request.label);
  setPlates(out, request.size, [request.plate, ...(request.panel ?? [])]);   // the empty land's line, or her diary's panel (the close view)
  return pictureOf(request.size, out);
}
