// A place's pictures packed, and a seed's map.bin made from them (docs/map.md, 'The map file'). A row is the one byte 0 where it equals
// the row above (never the first row), else pairs of (run, colour) with a run
// of 1 to 255 whose runs add up to the row's width. Rows are not deflated: the same thirty lines unpack them in JS and in C (docs/map.md,
// 'Why rows packed this way').
// The file's bytes are made level by level (offset[level * 321 + cell] is where a place's picture starts), so cells are put in order, 0 to
// 319, a cell with no place with a picture of no bytes.
import {
  MAPFILE_MAGIC, MAPFILE_FORMAT, MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_CELLS, MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SURVEY_SIDE,
  MAPFILE_SURVEY_N, MAPFILE_LEVELS, MAPFILE_SCALE, MAPFILE_OFFSETS, MAPFILE_AT_FORMAT, MAPFILE_AT_SEED, MAPFILE_AT_PICTURES_BYTES,
  MAPFILE_AT_TOLD, MAPFILE_AT_FLAG_X, MAPFILE_AT_FLAG_Y, MAPFILE_AT_SURVEY, MAPFILE_AT_OFFSET, MAPFILE_HEADER,
} from '../data/mapfile.mjs';

// Packs the w x h picture into out at `at`; returns where the next byte goes.
export function pack_picture(pic, w, h, out, at) {
  let n = at;
  for (let y = 0; y < h; y++) {
    if (y > 0 && rows_equal(pic, w, y)) { out[n++] = 0; continue; }
    let x = 0;
    while (x < w) {
      const c = pic[y * w + x];
      let run = 1;
      while (x + run < w && run < 255 && pic[y * w + x + run] === c) run += 1;
      out[n++] = run;
      out[n++] = c;
      x += run;
    }
  }
  return n;
}

function rows_equal(pic, w, y) {
  for (let x = 0; x < w; x++) if (pic[y * w + x] !== pic[(y - 1) * w + x]) return false;
  return true;
}

// The record a file is made in, made once: the header and, for each level, the pictures packed so far.
export function mappack_new() {
  const m = {
    head: new Uint8Array(MAPFILE_HEADER), level: [], end: new Int32Array(MAPFILE_LEVELS),
    offset: new Uint32Array(MAPFILE_LEVELS * MAPFILE_OFFSETS), next: 0, out: null,
  };
  let worst = MAPFILE_HEADER;
  for (let level = 0; level < MAPFILE_LEVELS; level++) {
    const pixels = MAPFILE_TILES_W * MAPFILE_SCALE[level] * MAPFILE_TILES_H * MAPFILE_SCALE[level];
    m.level.push(new Uint8Array(MAPFILE_CELLS * pixels * 2));   // every place at its worst, a pair a pixel
    worst += m.level[level].length;
  }
  m.out = new Uint8Array(worst);
  return m;
}

// Starts a file for a seed; the record is used again for the next.
export function mappack_start(m, seed) {
  m.head.fill(0);
  m.end.fill(0);
  m.offset.fill(0);
  m.next = 0;
  m.head.set(MAPFILE_MAGIC, 0);
  head_put(m, MAPFILE_AT_FORMAT, 2, MAPFILE_FORMAT);
  m.head[6] = MAPFILE_CELLS_W;
  m.head[7] = MAPFILE_CELLS_H;
  m.head[8] = MAPFILE_TILES_W;
  m.head[9] = MAPFILE_TILES_H;
  m.head[10] = MAPFILE_SURVEY_SIDE;
  m.head[11] = MAPFILE_LEVELS;
  for (let level = 0; level < MAPFILE_LEVELS; level++) m.head[12 + level] = MAPFILE_SCALE[level];
  head_put(m, MAPFILE_AT_SEED, 4, seed);
}

function head_put(m, at, bytes, value) {
  for (let i = 0; i < bytes; i++) m.head[at + i] = (value >>> (8 * i)) & 0xff;
}

// The next cell's entry: place is null for a cell with no place, else { told, flag_x, flag_y, survey: 16 numbers, pic: [the three levels'
// pictures] }.
export function mappack_cell(m, place) {
  const cell = m.next;
  m.next += 1;
  for (let level = 0; level < MAPFILE_LEVELS; level++) {
    m.offset[level * MAPFILE_OFFSETS + cell] = m.end[level];
    if (place === null) continue;
    const w = MAPFILE_TILES_W * MAPFILE_SCALE[level];
    m.end[level] = pack_picture(place.pic[level], w, MAPFILE_TILES_H * MAPFILE_SCALE[level], m.level[level], m.end[level]);
  }
  if (place === null) return;
  m.head[MAPFILE_AT_TOLD + cell] = place.told;
  m.head[MAPFILE_AT_FLAG_X + cell] = place.flag_x;
  m.head[MAPFILE_AT_FLAG_Y + cell] = place.flag_y;
  m.head.set(place.survey.subarray(0, MAPFILE_SURVEY_N), MAPFILE_AT_SURVEY + cell * MAPFILE_SURVEY_N);
}

// The finished file: the 320 cells put, the offsets written with each level's pictures after those of the levels before it. Returns a view
// of the record's own bytes, good until the next file is started.
export function mappack_bytes(m) {
  let pictures = 0;
  for (let level = 0; level < MAPFILE_LEVELS; level++) {
    for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
      const at = level * MAPFILE_OFFSETS + cell;
      head_put(m, MAPFILE_AT_OFFSET + at * 4, 4, m.offset[at] + pictures);
    }
    head_put(m, MAPFILE_AT_OFFSET + (level * MAPFILE_OFFSETS + MAPFILE_CELLS) * 4, 4, pictures + m.end[level]);
    m.out.set(m.level[level].subarray(0, m.end[level]), MAPFILE_HEADER + pictures);
    pictures += m.end[level];
  }
  head_put(m, MAPFILE_AT_PICTURES_BYTES, 4, pictures);
  m.out.set(m.head, 0);
  return m.out.subarray(0, MAPFILE_HEADER + pictures);
}
