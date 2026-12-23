// The palette numbers a colour that the 256 do not hold may take. The palette's source (assets/walk/palette.json) says which numbers those
// are: its ranges `kinds` (the wild kinds' colours, which a baker takes again each run) and `free`. `undrawn_slots` finds them from the
// whole tile set: no frame of any tile or sprite of it (bar the named list below), no picture of a pack laid on
// the walk palette (the pieces, the walk, the effects, the map's marks, the hold, the look and the weather), not the amber of the marks
// round the faced tile, and not where a light table sends such a number. A test holds the source's free numbers to it, so a place baked
// later that draws one fails there.
import { readFileSync, readdirSync } from 'node:fs';
import { COLOUR_AMBER } from '../src/data/walk.mjs';
import {
  PACK_HEADER, PACK_ENTRY, PACK_AT_ENTRY_N, PACK_E_AT, PACK_E_N, PACK_E_WIDE, PACK_E_KIND, PACK_KIND_PICTURE, PACK_NAME, PACK_EXT,
  PACK_WALK, PACK_LOOK, PACK_FX, PACK_WEATHER, PACK_MAPMARKS, PACK_HOLD, PACK_PIECES,
} from '../src/data/pack-file.mjs';

// The packs whose pictures are laid on the walk palette's numbers. The creature and the probe packs are not here: they are laid on the
// kinds' numbers on purpose.
const WALK_PALETTE_PACKS = [PACK_WALK, PACK_LOOK, PACK_FX, PACK_WEATHER, PACK_MAPMARKS, PACK_HOLD, PACK_PIECES];

// The pictures of the tile set that stand in no baked place of the 48 seeds and that no code draws: tiles 272 to 304 and two cliff
// sprites. They still hold numbers of the kinds, so they are left out of the count on purpose; a picture put in a place must leave this
// list first. undrawn_slots says so on stderr each time it leaves them out.
export const NOWHERE_TILES = Array.from({ length: 33 }, (_, k) => 272 + k);
export const NOWHERE_SPRITES = ['cliff-way-up-u', 'wayup-dug'];

// The numbers of a range of the palette's source: its spans [first, last], each inclusive.
export function range_numbers(palette_source, name) {
  const range = palette_source.ranges.find((one) => one.name === name);
  if (range === undefined) throw new Error('assets/walk/palette.json has no range "' + name + '"');
  return range.spans.flatMap(([first, last]) => Array.from({ length: last - first + 1 }, (_, k) => first + k));
}

// The numbers a kind's colour may take, lowest first: the `kinds` range and the `free` one.
export function free_slots() {
  const source = JSON.parse(readFileSync(new URL('../assets/walk/palette.json', import.meta.url), 'utf8'));
  return [...range_numbers(source, 'kinds'), ...range_numbers(source, 'free')].sort((one, other) => one - other);
}

// The numbers a picture on the walk palette must not take: the free ones, and every number a light table sends to a free one (a picture
// that took it would be drawn on a free number once lit; undrawn_slots counts that as drawn).
export function kept_slots() {
  const set = JSON.parse(readFileSync(new URL('../assets/tiles/tileset.json', import.meta.url), 'utf8'));
  const free = free_slots();
  const kept = new Set(free);
  for (const table of set.lightTables) {
    const map = table.map || table;
    for (let number = 0; number < 256; number++) if (free.includes(map[number])) kept.add(number);
  }
  return [...kept];
}

// Marks the palette numbers a tile set's sprite holds, in every frame: its rows are records [skip, n, n numbers] ended by [0, 0].
function sprite_mark(used, rle, s) {
  for (const offset of s.frames48) {
    let p = offset;
    for (let row = 0; row < s.h48; row++) {
      for (;;) {
        const skip = rle[p++], n = rle[p++];
        if (skip === 0 && n === 0) break;
        for (let k = 0; k < n; k++) used[rle[p + k]] = 1;
        p += n;
      }
    }
  }
}

// Marks the numbers the pictures of an art pack hold (a number over 255 is a pixel the picture leaves clear).
function pack_mark(used, family) {
  const bytes = readFileSync(new URL('../baked/pack/' + PACK_NAME[family] + PACK_EXT, import.meta.url));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const count = view.getUint16(PACK_AT_ENTRY_N, true);
  for (let e = 0; e < count; e++) {
    const row = PACK_HEADER + PACK_ENTRY * e;
    if (bytes[row + PACK_E_KIND] !== PACK_KIND_PICTURE) continue;
    const at = view.getUint32(row + PACK_E_AT, true), n = view.getUint32(row + PACK_E_N, true), wide = bytes[row + PACK_E_WIDE];
    for (let k = 0; k < n; k++) {
      const number = wide === 1 ? bytes[at + k] : view.getUint16(at + 2 * k, true);
      if (number < 256) used[number] = 1;
    }
  }
}

export function undrawn_slots() {
  const tiles = new URL('../assets/tiles/', import.meta.url);
  const set = JSON.parse(readFileSync(new URL('tileset.json', tiles), 'utf8'));
  const atlas = readFileSync(new URL('atlas48.bin', tiles));
  const sprite_atlas = readFileSync(new URL('sprite-atlas48.bin', tiles));
  const used = new Uint8Array(256);
  used[COLOUR_AMBER] = 1;
  for (let id = 0; id < set.tiles.length; id++) {
    if (NOWHERE_TILES.includes(id)) continue;
    for (const fr of set.tiles[id].frames) for (let i = 0; i < 2304; i++) used[atlas[fr * 2304 + i]] = 1;
  }
  for (const sprite of set.sprites) if (!NOWHERE_SPRITES.includes(sprite.name)) sprite_mark(used, sprite_atlas, sprite);
  for (const family of WALK_PALETTE_PACKS) pack_mark(used, family);
  const drawn = used.slice();
  for (const t of set.lightTables) { const map = t.map || t; for (let i = 0; i < 256; i++) if (drawn[i] && map[i] !== undefined) used[map[i]] = 1; }
  process.stderr.write('palette-free: not counted, drawn in no place: tiles 272-304, sprites ' + NOWHERE_SPRITES.join(', ') + '\n');
  const free = [];
  for (let i = 1; i < 256; i++) if (!used[i]) free.push(i);
  return free;
}
