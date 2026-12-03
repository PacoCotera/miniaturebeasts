// A place's picture reduced for the map, and the survey made from it (docs/map.md, 'Who writes it'). Whole numbers only: there is no float
// in this module, every test is `count * 100 >= percent * pixels`.
// A level's block is MAPFILE_TILE_PX / scale pixels square of the place drawn whole. A block takes one colour, by the first rule that
// holds:
// 1. props win their block (the levels the rules name): props and crowns cover at least the props percent of it, and the colour is the
// commonest of those prop pixels;
// 2. a colour on the keep list keeps its block: the row's colours together cover at least the row's percent of it, and the colour is the
// commoner of them;
//   3. otherwise the commonest colour of the block.
// A tie goes to the lowest palette number. The rules are data (baked/land-rules/map-shrink.json), handed in as a record; no file is read
// here.
import {
  MAPFILE_SCALE, MAPFILE_LEVELS, MAPFILE_TILE_PX, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_BLOCK_W, MAPFILE_BLOCK_H, MAPFILE_SURVEY_SIDE,
} from '../data/mapfile.mjs';

const COLOURS = 256;
export const SHRINK_KEEP_MAX = 4;            // rows of the keep list
export const SHRINK_KEEP_COLOURS_MAX = 8;    // colours in a row

// The record the rules and the colour counts live in, made once. rules: the parsed map-shrink.json ({ format: 1, props: { percent, px:
// [scales] }, keep: [{ colours, percent: { "<scale>": percent } }] }).
export function shrink_new(rules) {
  if (rules.format !== 1 || rules.keep.length > SHRINK_KEEP_MAX) {
    throw new Error('map-shrink.json: a format or a keep list this module does not read');
  }
  const sh = {
    props_pct: rules.props.percent, props_level: new Uint8Array(MAPFILE_LEVELS),
    keep_n: rules.keep.length, keep_colour_n: new Uint8Array(SHRINK_KEEP_MAX),
    keep_colour: new Uint8Array(SHRINK_KEEP_MAX * SHRINK_KEEP_COLOURS_MAX),
    keep_pct: new Int32Array(SHRINK_KEEP_MAX * MAPFILE_LEVELS),
    hist: new Uint16Array(COLOURS), props_hist: new Uint16Array(COLOURS),
  };
  for (let level = 0; level < MAPFILE_LEVELS; level++) {
    sh.props_level[level] = rules.props.px.includes(MAPFILE_SCALE[level]) ? 1 : 0;
    for (let r = 0; r < sh.keep_n; r++) sh.keep_pct[r * MAPFILE_LEVELS + level] = rules.keep[r].percent[String(MAPFILE_SCALE[level])];
  }
  for (let r = 0; r < sh.keep_n; r++) {
    if (rules.keep[r].colours.length > SHRINK_KEEP_COLOURS_MAX) {
      throw new Error('map-shrink.json: a keep row with more colours than the record holds');
    }
    sh.keep_colour_n[r] = rules.keep[r].colours.length;
    for (let i = 0; i < rules.keep[r].colours.length; i++) sh.keep_colour[r * SHRINK_KEEP_COLOURS_MAX + i] = rules.keep[r].colours[i];
  }
  return sh;
}

// Counts the colours of the w x h block of pic (rows `stride` wide) at (x0, y0) into sh.hist; where props is given, the colours of its
// prop pixels into sh.props_hist too. Returns how many prop pixels there are.
function block_tally(sh, pic, props, stride, x0, y0, w, h) {
  sh.hist.fill(0);
  sh.props_hist.fill(0);
  let prop_n = 0;
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const c = pic[y * stride + x];
      sh.hist[c] += 1;
      if (props !== null && props[y * stride + x] !== 0) { sh.props_hist[c] += 1; prop_n += 1; }
    }
  }
  return prop_n;
}

// The commonest colour of a count table; a tie goes to the lowest number.
function hist_best(hist) {
  let best = 0;
  for (let c = 1; c < COLOURS; c++) if (hist[c] > hist[best]) best = c;
  return best;
}

// Keep row r at this level: the colour it keeps the block with, or -1 when its colours cover less of the block than its percent.
function keep_colour_of(sh, r, level, pixels) {
  const n = sh.keep_colour_n[r];
  let total = 0;
  let best = -1;
  for (let i = 0; i < n; i++) {
    const c = sh.keep_colour[r * SHRINK_KEEP_COLOURS_MAX + i];
    total += sh.hist[c];
    if (best < 0 || sh.hist[c] > sh.hist[best] || (sh.hist[c] === sh.hist[best] && c < best)) best = c;
  }
  return total * 100 >= sh.keep_pct[r * MAPFILE_LEVELS + level] * pixels ? best : -1;
}

// The colour of the block just tallied (block_tally), by the three rules in their order.
function block_colour(sh, level, prop_n, pixels) {
  if (sh.props_level[level] === 1 && prop_n * 100 >= sh.props_pct * pixels) return hist_best(sh.props_hist);
  for (let r = 0; r < sh.keep_n; r++) {
    const kept = keep_colour_of(sh, r, level, pixels);
    if (kept >= 0) return kept;
  }
  return hist_best(sh.hist);
}

// The picture of one place, pic (w x h palette numbers, a tile MAPFILE_TILE_PX across) with its props and crowns apart in props (non-zero
// where a pixel is theirs), reduced to level 0, 1 or 2 into out (w x h / block).
export function shrink_level(sh, level, pic, props, w, h, out) {
  const size = MAPFILE_TILE_PX / MAPFILE_SCALE[level];
  const across = (w / size) | 0;
  for (let by = 0; by < ((h / size) | 0); by++) {
    for (let bx = 0; bx < across; bx++) {
      const prop_n = block_tally(sh, pic, props, w, bx * size, by * size, size, size);
      out[by * across + bx] = block_colour(sh, level, prop_n, size * size);
    }
  }
}

// The survey of a place: its 1 px a tile picture (MAPFILE_TILES_W x MAPFILE_TILES_H) cut in MAPFILE_SURVEY_SIDE x MAPFILE_SURVEY_SIDE
// blocks of 6 x 7 tiles, each its commonest colour, into out (16 numbers, row by row).
export function survey_make(sh, small, out) {
  for (let by = 0; by < MAPFILE_SURVEY_SIDE; by++) {
    for (let bx = 0; bx < MAPFILE_SURVEY_SIDE; bx++) {
      block_tally(sh, small, null, MAPFILE_TILES_W, bx * MAPFILE_BLOCK_W, by * MAPFILE_BLOCK_H, MAPFILE_BLOCK_W, MAPFILE_BLOCK_H);
      out[by * MAPFILE_SURVEY_SIDE + bx] = hist_best(sh.hist);
    }
  }
}
