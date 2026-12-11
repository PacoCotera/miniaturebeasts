// How the pixels of a source picture become the numbers of a pack: the one place a pack tool does it. An entry's row says which way in its
// `colours` word (docs/assets.md); a pack's job adds the way it needs here, never a copy of one elsewhere. The ways:
//   exact    a colour that is not in the palette stops the bake (the map's marks, the effects' glint and icons, the look's three marks)
//   nearest  a colour in the palette is its number, any other the palette's nearest colour (the stones, the props, the painted marks)
//   own      the picture's own colours, each a number in the order it first shows; the entry that follows the picture is that colour
//            list, 4 bytes a colour as 0xAARRGGBB, a clear pixel the colour 0 (the top bar's pieces, the wind marks, the faces, the cards)
//   sparse   not a picture: the lit pixels alone, each its place and its colour's number, as `exact` (the carry ring's frames)
//   strength not colours: a shadow's pixels are the rank of their alpha, 1 the strongest, 2 the next, 0 clear
//   share    not colours: a puff's pixels are their alpha in sixteenths (the weather's six puffs)
// A palette is the list of 256 colours of baked/walk-art.json as 0xRRGGBB; its `clear` is the number a clear pixel takes: 0 for the
// stones' palette, whose number 0 is no colour, 256 for the look and the effects, whose number 0 is the void colour of their outlines.
import { RING_PLACE_STEP } from '../src/data/ring.mjs';

const CLEAR_BELOW = 128;   // an alpha under this is no pixel: it is the palette's `clear`
const STRENGTHS = 2;
const SHARES = 16;

// The palette of a list of 256 colours: each colour's lowest number (a palette that clears at 0 has no colour at number 0). `kept_free` are
// numbers a picture never takes, neither by its colour nor as the nearest (the numbers a kind's colour may take, parity/palette-free.mjs).
export function palette_of(colours, clear = 0, kept_free = []) {
  const number_of = new Map();
  const free = new Set(kept_free);
  colours.forEach((colour, number) => {
    if ((number > 0 || clear !== 0) && !free.has(number) && !number_of.has(colour)) number_of.set(colour, number);
  });
  return { colours, number_of, clear, free };
}

// The nearest colour's number to `rgb` (0xRRGGBB), the first at the least distance; the green weighs most and the blue least. Never
// number 0: it is the clear or the void.
function nearest_number(palette, rgb) {
  let best = 1;
  let least = Infinity;
  for (let number = 1; number < palette.colours.length; number++) {
    const colour = palette.colours[number];
    if (colour === 0 || palette.free.has(number)) continue;
    const distance = 3 * (((colour >> 16) & 255) - (rgb >> 16)) ** 2 + 4 * (((colour >> 8) & 255) - ((rgb >> 8) & 255)) ** 2
      + 2 * ((colour & 255) - (rgb & 255)) ** 2;
    if (distance < least) { least = distance; best = number; }
  }
  return best;
}

// The pixels of a picture as numbers: a pixel under half opaque is the palette's clear, any other `number_of(0xRRGGBB)`.
function numbers_by({ width, height, data }, palette, number_of) {
  const numbers = [];
  for (let i = 0; i < width * height; i++) {
    const [red, green, blue, alpha] = data.subarray(i * 4, i * 4 + 4);
    numbers.push(alpha < CLEAR_BELOW ? palette.clear : number_of((red << 16) | (green << 8) | blue));
  }
  return numbers;
}

// `nearest`: the palette's colour if the pixel is one, else the nearest.
function numbers_nearest(picture, palette) {
  return numbers_by(picture, palette, (rgb) => palette.number_of.get(rgb) ?? nearest_number(palette, rgb));
}

// `exact`: the palette's colour; a pixel that is not one stops the bake.
function numbers_exact(picture, palette) {
  return numbers_by(picture, palette, (rgb) => {
    const number = palette.number_of.get(rgb);
    if (number === undefined) throw new Error('colour ' + rgb.toString(16).padStart(6, '0') + ' is not on the palette');
    return number;
  });
}

// The colour of pixel `i` as 0xAARRGGBB; a clear pixel (alpha 0) is the one colour 0, whatever its red, green and blue.
function pixel_colour(data, i) {
  if (data[i * 4 + 3] === 0) return 0;
  return ((data[i * 4 + 3] << 24) | (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2]) >>> 0;
}

// The colours of a picture as 0xAARRGGBB, each once, in the order they first show.
function own_colours({ width, height, data }) {
  const found = new Map();
  for (let i = 0; i < width * height; i++) {
    const colour = pixel_colour(data, i);
    if (!found.has(colour)) found.set(colour, found.size);
  }
  return found;
}

// `own`: each pixel is the place of its colour in the picture's colour list.
function numbers_own(picture) {
  const found = own_colours(picture);
  return Array.from({ length: picture.width * picture.height }, (_, i) => found.get(pixel_colour(picture.data, i)));
}

// `strength`: the rank of each pixel's alpha among the picture's alphas; a shadow has two strengths and the pack's blend tables are two.
function numbers_strength({ width, height, data }) {
  const alphas = new Set();
  for (let i = 0; i < width * height; i++) if (data[i * 4 + 3] > 0) alphas.add(data[i * 4 + 3]);
  if (alphas.size !== STRENGTHS) throw new Error('a shadow has ' + alphas.size + ' strengths, the pack knows ' + STRENGTHS);
  const ranked = [...alphas].sort((one, other) => other - one);
  return Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] === 0 ? 0 : ranked.indexOf(data[i * 4 + 3]) + 1));
}

// A picture at `scale` times its size, each pixel the nearest one (the page draws with smoothing off): 1 is the picture itself, 2 the
// pictures the Case and the Log show at twice the size.
export function picture_scaled(picture, scale) {
  if (scale === undefined || scale === 1) return picture;
  if (scale !== 2) throw new Error('scale ' + scale + ' is not built; the scales are 2');
  const { width, height, data } = picture;
  const out = new Uint8ClampedArray(width * height * 16);
  for (let y = 0; y < height * 2; y++) {
    for (let x = 0; x < width * 2; x++) {
      const near = ((y >> 1) * width + (x >> 1)) * 4;
      out.set(data.subarray(near, near + 4), (y * width * 2 + x) * 4);
    }
  }
  return { width: width * 2, height: height * 2, data: out };
}

// `share`: not colours: a puff's pixel is its alpha in sixteenths, 0 clear and 16 the whole tone (the alpha is the share x 255 / 16).
function numbers_share({ width, height, data }) {
  return Array.from({ length: width * height }, (_, i) => Math.round((data[i * 4 + 3] * SHARES) / 255));
}

// `sparse`: the lit pixels of a picture of mostly clear ones, as exact numbers: each is its place along the rows times RING_PLACE_STEP plus
// its colour's number (the carry ring's frames, whose 771 px squares hold a few thousand lit pixels).
function numbers_sparse(picture, palette) {
  const lit = [];
  numbers_exact(picture, palette).forEach((number, place) => { if (number !== palette.clear) lit.push(place * RING_PLACE_STEP + number); });
  return lit;
}

const WAYS = {
  exact: numbers_exact, nearest: numbers_nearest, own: numbers_own, strength: numbers_strength, share: numbers_share,
  sparse: numbers_sparse,
};

// A decoded picture ({ width, height, data } of tools/png.mjs) as numbers, the way an entry's `colours` word says.
export function picture_numbers(word, picture, palette) {
  if (!Object.hasOwn(WAYS, word)) throw new Error('colours "' + word + '" is not built; the ways are ' + Object.keys(WAYS).join(', '));
  return WAYS[word](picture, palette);
}

// The colour table that follows a picture of the `own` way: its colours as 0xAARRGGBB, in the order of their numbers.
export function picture_colours(picture) {
  return [...own_colours(picture).keys()];
}
