// Bakes the light tables of the three parts of the day that had none of their own: dawn, morning and afternoon (midday stays clear; dusk and night are
// parity/bake-light.mjs's). Each table is a colour grade of the walk palette, snapped to the nearest colour the palette has, the way the reference's duskOf
// makes the dusk table (weights 3, 4, 2 on red, green, blue): the palette is full, so no table adds a colour. The grade, in float red/green/blue 0..255:
// saturation scale, brightness gain, a tint pulled in over the shadows (weight (1 - luma)^2) and one over the lights (weight luma^2), both by `amount`.
// The explorer's numbers, the kinds' and the core colours map to themselves; the tables are for the land, the props and the crowns.
// It writes assets/light/day.json and its source row. usage: node parity/bake-day-light.mjs
import { readFileSync } from 'node:fs';
import { sources_write } from '../tools/art-source.mjs';

export const GRADES = {
  // cool and low: blue-violet shadows, a little desaturated, a faint warm rim on the lights
  dawn: { sat: 0.80, gain: 0.97, shade: [90, 135, 150], shade_amt: 0.36, lite: [255, 205, 160], lite_amt: 0.18, rgb: [0.94, 1.00, 1.05] },
  // fresh and clear: a touch cooler and brighter than midday, greens greener, blue-grey shadows
  morning: { sat: 1.16, gain: 1.08, shade: [60, 105, 160], shade_amt: 0.20, lite: [250, 245, 190], lite_amt: 0.10, rgb: [0.93, 1.03, 1.10] },
  // warm gold: yellows and greens lean warm, warmer brown shadows
  afternoon: { sat: 1.00, gain: 0.99, shade: [125, 85, 45], shade_amt: 0.24, lite: [255, 220, 120], lite_amt: 0.20, rgb: [1.08, 1.01, 0.88] },
  // the light running out: amber lights, plum shadows, darker and warmer than the afternoon
  dusk: { sat: 0.92, gain: 0.74, shade: [88, 52, 96], shade_amt: 0.40, lite: [255, 170, 90], lite_amt: 0.26, rgb: [1.10, 0.96, 0.92] },
  // moonlit: dark and blue, the lights a pale steel, cooler than dusk
  night: { sat: 0.72, gain: 0.42, shade: [20, 40, 92], shade_amt: 0.50, lite: [150, 180, 235], lite_amt: 0.30, rgb: [0.80, 0.96, 1.22] },
  // a tree at night (trunk and crown): the night's blue, a step darker, so a crown stands against the ground behind it
  crown: { sat: 0.70, gain: 0.30, shade: [14, 34, 70], shade_amt: 0.55, lite: [110, 150, 200], lite_amt: 0.22, rgb: [0.78, 0.98, 1.18] },
};

const unpack = (p) => [(p >> 16) & 255, (p >> 8) & 255, p & 255];

export function grade(c, g) {
  let [r, gr, b] = c;
  const l0 = (0.299 * r + 0.587 * gr + 0.114 * b) / 255;
  const y = 0.299 * r + 0.587 * gr + 0.114 * b;
  r = y + (r - y) * g.sat; gr = y + (gr - y) * g.sat; b = y + (b - y) * g.sat;
  r *= g.rgb[0] * g.gain; gr *= g.rgb[1] * g.gain; b *= g.rgb[2] * g.gain;
  const ws = (1 - l0) ** 2 * g.shade_amt, wl = l0 ** 2 * g.lite_amt;
  const mix = (v, t, w) => v + (t - v) * w;
  r = mix(r, g.shade[0], ws); gr = mix(gr, g.shade[1], ws); b = mix(b, g.shade[2], ws);
  r = mix(r, g.lite[0], wl); gr = mix(gr, g.lite[1], wl); b = mix(b, g.lite[2], wl);
  return [r, gr, b].map((v) => Math.max(0, Math.min(255, v)));
}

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
  for (let i = 1; i < 256; i++) {
    if (!palette[i] || in_range(ranges, 'kinds', i)) continue;
    target.push([i, lab(unpack(palette[i]))]);
    if (i >= 48 && !in_range(ranges, 'explorer', i)) source.push(i);
  }
  const out = {};
  for (const [name, g] of Object.entries(GRADES)) {
    const t = Array.from({ length: 256 }, (_, i) => i);
    for (const i of source) {
      const want = lab(grade(unpack(palette[i]), g));
      let best = i, bd = Infinity;
      for (const [j, q] of target) {
        const d = (q[0] - want[0]) ** 2 + (q[1] - want[1]) ** 2 + (q[2] - want[2]) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      t[i] = best;
    }
    out[name] = t;
  }
  return out;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const root = new URL('../', import.meta.url).pathname;
  const { tables: { 'walk/palette': palette }, ranges } = JSON.parse(readFileSync(root + 'assets/walk/palette.json', 'utf8'));
  const made = tables_make(palette, ranges);
  const text = '{\n"format": 1,\n"tables": {\n'
    + Object.entries(made).map(([name, numbers]) => JSON.stringify('light/table_' + name) + ': ' + JSON.stringify(numbers)).join(',\n')
    + '\n}\n}\n';
  sources_write(root, 'light', [{ row: { name: 'light/day', origin: 'rewrite', path: 'parity/bake-day-light.mjs', made: 'made by a grade of the palette',
    by: 'parity/bake-day-light.mjs: a colour grade of each walk-palette colour for dawn, morning and afternoon, snapped to the nearest palette colour', desk: 'art',
    sign: 'table', licence: 'ours' }, text }]);
}
