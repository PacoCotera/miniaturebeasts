// Bakes the light tables of the three parts of the day that had none of their own: dawn, morning and afternoon (midday stays clear; dusk and night are
// parity/bake-light.mjs's). Each table is a colour grade of the walk palette, snapped to the nearest colour the palette has, the way the reference's duskOf
// makes the dusk table (weights 3, 4, 2 on red, green, blue): the palette is full, so no table adds a colour. The grade, in float red/green/blue 0..255:
// saturation scale, brightness gain, a tint pulled in over the shadows (weight (1 - luma)^2) and one over the lights (weight luma^2), both by `amount`.
// The explorer's numbers, the kinds' and the core colours map to themselves; the tables are for the land, the props and the crowns.
// It writes assets/light/day.json and its source row. usage: node parity/bake-day-light.mjs
import { readFileSync } from 'node:fs';
import { sources_write } from '../tools/art-source.mjs';
import { SUIT_HALF } from '../src/data/light-steps.mjs';
import { GRADES, grade } from '../src/render/day-grade.mjs';

export { GRADES, grade };

// Number 198 is his suit's half-way orange (cc5413), so no table may send a colour to it and the land never shows it. The tables keep the
// row it had as a free number, the grade of 8b9260, and whatever would land on 198 goes to its twin 243 (8b9561) instead, as when 198
// was that colour.
const SUIT_HALF_WAS = 0x8b9260;
const TWIN = 243;

const unpack = (p) => [(p >> 16) & 255, (p >> 8) & 255, p & 255];

// CIE Lab of an 0..255 red, green, blue: the distance the snap measures, so a colour goes to the palette's nearest by eye, not by raw channels.
function lab(c) {
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const r = lin(c[0]), g = lin(c[1]), b = lin(c[2]);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const in_range = (ranges, name, i) => ranges.some((r) => r.name === name && r.spans.some(([a, b]) => i >= a && i <= b));

// Each grade's table over the palette: a colour the land draws (the tile set's, the free numbers') goes to the palette's nearest colour of its graded colour. The numbers
// the land never shows through a table (the core's, the explorer's) map to themselves; the kinds' numbers are never a target (the game writes the wild kinds' colours on them).
export function tables_make(palette, ranges) {
  const source = [];
  const target = [];
  const colour = (i) => (i === SUIT_HALF ? SUIT_HALF_WAS : palette[i]);
  for (let i = 1; i < 256; i++) {
    if (!palette[i] || in_range(ranges, 'kinds', i)) continue;
    target.push([i, lab(unpack(colour(i)))]);
    if (i >= 48 && (!in_range(ranges, 'explorer', i) || i === SUIT_HALF)) source.push(i);
  }
  const out = {};
  for (const [name, g] of Object.entries(GRADES)) {
    const t = Array.from({ length: 256 }, (_, i) => i);
    for (const i of source) {
      const want = lab(grade(unpack(colour(i)), g));
      let best = i, bd = Infinity;
      for (const [j, q] of target) {
        const d = (q[0] - want[0]) ** 2 + (q[1] - want[1]) ** 2 + (q[2] - want[2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      t[i] = best === SUIT_HALF ? TWIN : best;
    }
    out[name] = t;
  }
  return out;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const root = new URL('../', import.meta.url).pathname;
  const { tables: { 'walk/palette': palette }, ranges } = JSON.parse(readFileSync(root + 'assets/walk/palette.json', 'utf8'));
  const made = tables_make(palette, ranges);
  made.night[210] = 147; // the rock wall's pictures: their colour 210 keeps to rock at night (art's entry, not the grade's)
  made.morning[210] = 210; made.morning[234] = 234; // the rock wall's pictures keep their own grey in the morning (art's entries, not the grade's)
  const text = '{\n"format": 1,\n"tables": {\n'
    + Object.entries(made).map(([name, numbers]) => JSON.stringify('light/table_' + name) + ': ' + JSON.stringify(numbers)).join(',\n')
    + '\n}\n}\n';
  sources_write(root, 'light', [{ row: { name: 'light/day', origin: 'rewrite', path: 'parity/bake-day-light.mjs', made: 'made by a grade of the palette',
    by: 'parity/bake-day-light.mjs: a colour grade of each walk-palette colour for dawn, morning and afternoon, snapped to the nearest palette colour', desk: 'art',
    sign: 'table', licence: 'ours' }, text }]);
}
