// How the pixels of a source picture become the numbers of a pack: the one place a pack tool does it. An entry's row says which way in its
// `colours` word (docs/assets.md); a pack's job adds the way it needs here, never a copy of one elsewhere. The ways the old bakers had:
//   exact    a colour that is not in the palette stops the bake (the map's marks; built by the job of the pack that needs it)
//   nearest  a colour in the palette is its number, any other the palette's nearest colour (the stones, the props)
//   own      the picture's own colour list is the table that follows it (the cards; built by the job of the pack that needs it)
//   strength not colours: a shadow's pixels are the rank of their alpha, 1 the strongest, 2 the next, 0 clear
// A palette is the list of 256 colours of baked/walk-art.json as 0xRRGGBB, index 0 unused; a colour of 0 is a number nothing takes.
const CLEAR_BELOW = 128;   // an alpha under this is no pixel: its number is 0
const STRENGTHS = 2;

// The palette of a list of 256 colours: each colour's lowest number (number 0 is nothing, never a colour's).
export function palette_of(colours) {
  const number_of = new Map();
  colours.forEach((colour, number) => { if (number > 0 && !number_of.has(colour)) number_of.set(colour, number); });
  return { colours, number_of };
}

// The nearest colour's number to `rgb` (0xRRGGBB), the first at the least distance; the green weighs most and the blue least.
function nearest_number(palette, rgb) {
  let best = 1;
  let least = Infinity;
  for (let number = 1; number < palette.colours.length; number++) {
    const colour = palette.colours[number];
    if (colour === 0) continue;
    const distance = 3 * (((colour >> 16) & 255) - (rgb >> 16)) ** 2 + 4 * (((colour >> 8) & 255) - ((rgb >> 8) & 255)) ** 2
      + 2 * ((colour & 255) - (rgb & 255)) ** 2;
    if (distance < least) { least = distance; best = number; }
  }
  return best;
}

// `nearest`: a picture's pixels as palette numbers, 0 where the alpha is under half.
function numbers_nearest({ width, height, data }, palette) {
  const numbers = [];
  for (let i = 0; i < width * height; i++) {
    const [red, green, blue, alpha] = data.subarray(i * 4, i * 4 + 4);
    if (alpha < CLEAR_BELOW) { numbers.push(0); continue; }
    const rgb = (red << 16) | (green << 8) | blue;
    numbers.push(palette.number_of.get(rgb) ?? nearest_number(palette, rgb));
  }
  return numbers;
}

// `strength`: the rank of each pixel's alpha among the picture's alphas; a shadow has two strengths and the pack's blend tables are two.
function numbers_strength({ width, height, data }) {
  const alphas = new Set();
  for (let i = 0; i < width * height; i++) if (data[i * 4 + 3] > 0) alphas.add(data[i * 4 + 3]);
  if (alphas.size !== STRENGTHS) throw new Error('a shadow has ' + alphas.size + ' strengths, the pack knows ' + STRENGTHS);
  const ranked = [...alphas].sort((one, other) => other - one);
  return Array.from({ length: width * height }, (_, i) => (data[i * 4 + 3] === 0 ? 0 : ranked.indexOf(data[i * 4 + 3]) + 1));
}

const WAYS = { nearest: numbers_nearest, strength: numbers_strength };

// A decoded picture ({ width, height, data } of tools/png.mjs) as numbers, the way an entry's `colours` word says.
export function picture_numbers(word, picture, palette) {
  if (!Object.hasOwn(WAYS, word)) throw new Error('colours "' + word + '" is not built; the ways are ' + Object.keys(WAYS).join(', '));
  return WAYS[word](picture, palette);
}
