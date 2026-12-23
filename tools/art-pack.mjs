// Makes the fifteen art packs of docs/art-format.md in baked/pack/, each from its manifest and the sources in assets/<pack>/ (the pieces:
// docs/assets.md; docs/art-format.md, 'The writer and the sources'). The game fetches the packs only.
// The entry's number goes in the family's data/ file.
// --check makes the packs again and compares them byte for byte with the ones in git (exit code 1 when one differs or is missing).
// usage: node tools/art-pack.mjs [--check]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { pack_write, pack_size, PACK_WRITE_OK } from '../src/land/pack-write.mjs';
import {
  PACK_KIND_TABLE, PACK_KIND_PICTURE, PACK_NAME, PACK_EXT, PACK_TILES, PACK_WALK, PACK_CREATURE, PACK_HUD, PACK_LOOK, PACK_FX, PACK_WEATHER,
  PACK_MAPMARKS, PACK_HOLD, PACK_PIECES, PACK_LIGHT, PACK_DAYSTRIP, PACK_FACES, PACK_CARDS, PACK_PROBE,
} from '../src/data/pack-file.mjs';
import { MAPMARK_CLEAR } from '../src/data/map.mjs';
import { mapmark_tile_cleared } from './mapmark-tile.mjs';
import { cover_table } from '../src/render/veil-cover.mjs';
import { CARD_COLOURS } from '../src/data/cards.mjs';
import { FAM_NONE, FAM_SWEEPS, FAM_TREES, FAM_ROCKS, FAM_REEDS, SPRITE_FLAG_CLIFF, SPRITE_FLAG_HOLLOW } from '../src/data/creatures.mjs';
import { SPRITE_NO_CROWN, SPRITE_FLAG_STAND } from '../src/data/tileset.mjs';
import { manifest_read, picture_read, table_read, bytes_read } from './art-source.mjs';
import { kept_slots } from '../parity/palette-free.mjs';
import { palette_of, picture_numbers, picture_colours, picture_scaled } from './art-colours.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const BAKED = ROOT + 'baked/';
const PACKS = BAKED + 'pack/';

function wide_of(numbers) {
  let top = 0;
  for (const number of numbers) if (number > top) top = number;
  if (top > 65535) return 4;
  return top > 255 ? 2 : 1;
}

// A table of whole numbers in the narrowest width that holds them, or in `wide` when the family says one.
function table(numbers, wide = wide_of(numbers)) {
  return { kind: PACK_KIND_TABLE, wide, w: 0, h: 0, dx: 0, dy: 0, numbers };
}

// A picture of w x h numbers as the baker has them, laid at (dx, dy) in its box where the family has one.
function pic(width, height, numbers, dx = 0, dy = 0) {
  return { kind: PACK_KIND_PICTURE, wide: wide_of(numbers), w: width, h: height, dx, dy, numbers };
}

// A baker's picture { w, h, pixels, dx?, dy? } (the pictures of palette numbers).
function pic_of(picture) {
  return pic(picture.w, picture.h, picture.pixels, picture.dx || 0, picture.dy || 0);
}

// The walk view's 256 colours as 0xRRGGBB: entry 0 of the walk pack, from its table source, which also says what each number is for.
function walk_colours() {
  return table_read(ROOT, 'walk/palette').tables['walk/palette'];
}

// The walk palette with the kinds' colours put on their numbers, as the game does when it loads the creature pack: the kinds' pictures are
// laid on it, and so are the Probe's icons. The dark body of her icon is the page's colour 0, held at the lowest number above 0 (142
// today): the number follows the creature art and the picture keeps the colour.
function kinds_palette() {
  const tables = table_read(ROOT, 'creature/tables').tables;
  const colours = walk_colours().slice();
  tables['creature/palette-extra_at'].forEach((at, i) => { colours[at] = tables['creature/palette-extra_colour'][i]; });
  return palette_of(colours);
}

// The walk pack: the explorer's frames are `exact` on the palette and the bush and the fruit the nearest colour, a clear pixel number 0.
function walk_entries() {
  return manifest_entries('walk', palette_of(walk_colours()));
}

// The look's and the effects' pictures are laid on the walk art's palette whole: its number 0 is the void colour of the outlines, and
// a clear pixel is number 256, which is why those pictures are 2 bytes a pixel.
function walk_palette() {
  return palette_of(walk_colours(), 256);
}

// The weather's pictures are `exact` on the walk palette (a clear pixel is number 0); a puff is its share in sixteenths.
function weather_entries() {
  return manifest_entries('weather', palette_of(walk_colours()));
}

// The pixel desk's tile (the dark fill and its frame, walk palette numbers 2 and 3) is not part of a mark on the map.
const MAPMARK_TILE = { fill: 2, frame: 3, clear: MAPMARK_CLEAR };

// The marks are `exact` on the walk palette, a clear pixel number 256 (MAPMARK_CLEAR), the tile taken off each.
function mapmarks_entries() {
  return manifest_read(ROOT, 'mapmarks').entries.map((row) => {
    const source = picture_read(ROOT, row.from);
    const pixels = picture_numbers(row.colours, source, walk_palette());
    return pic_of(mapmark_tile_cleared({ w: source.width, h: source.height, pixels }, MAPMARK_TILE));
  });
}

// The entries of a pack made from its manifest, one a row in the row's order: a picture row's source through the row's `colours` word at
// the row's dx, dy, the source doubled first where the row's `scale` is 2; a `sparse` row is a table of the lit pixels of its picture; a
// table row of the `own` colours is the colour list of its picture (`own_table` makes the entry of it: 4 bytes a colour unless the pack
// says otherwise), any other its own table in its table source, found by the row's name; a table row with `by` is made by our own code,
// the function it names (no source file holds it).
const MADE_BY = { 'cover_table of src/render/veil-cover.mjs': cover_table };

function manifest_entries(pack, palette, own_table = (colours) => table(colours, 4)) {
  return manifest_read(ROOT, pack).entries.map((row) => {
    if (row.by !== undefined) return table(MADE_BY[row.by]());
    if (row.colours === 'sparse') return table(picture_numbers('sparse', picture_read(ROOT, row.from), palette));
    if (row.kind === 'table' && row.colours !== 'own') return table(table_read(ROOT, row.from).tables[row.name]);
    const source = picture_scaled(picture_read(ROOT, row.from), row.scale);
    if (row.kind === 'table') return own_table(picture_colours(source));
    return pic(source.width, source.height, picture_numbers(row.colours, source, palette), row.dx, row.dy);
  });
}

// The page's palette the props were baked against: the 48 core colours (the first 48 of the walk pack's) and the tile set's 208.
function page_palette() {
  const core = walk_colours().slice(0, 48);
  return palette_of([...core, ...table_read(ROOT, 'tiles/tileset').palette], 0, kept_slots());
}

// The pieces were baked against the page's palette. The walk pack's own table holds five other colours in its last five places (251 to
// 255), so a colour of the stones that is one of those five is the nearest colour here, as it was baked, not the walk table's exact number.
function pieces_entries() {
  return manifest_entries('pieces', page_palette());
}

function light_entries() {
  return manifest_entries('light');
}

// A card's table: CARD_COLOURS colours of 4 bytes (blue, green, red, alpha), the ones the card does not hold 0. A card is opaque and has
// no more colours than the table has places.
function card_table(colours) {
  if (colours.length > CARD_COLOURS || colours.some((colour) => colour >>> 24 !== 255)) {
    throw new Error('a card is opaque, in at most ' + CARD_COLOURS + ' colours');
  }
  const bytes = new Array(CARD_COLOURS * 4).fill(0);
  colours.forEach((colour, i) => { bytes.splice(i * 4, 4, colour & 255, (colour >> 8) & 255, (colour >> 16) & 255, 255); });
  return table(bytes, 1);
}

function creature_entries() {
  return manifest_entries('creature', kinds_palette());
}

function probe_entries() {
  return manifest_entries('probe', kinds_palette());
}

// The family of a sprite from the first word of its kind: what the reference's famOf tells the haunt
// rules (tall grass, a tree, a boulder, a reed).
function sprite_fam(kind) {
  if (kind.startsWith('tall-grass')) return FAM_SWEEPS;
  if (kind.startsWith('tree-')) return FAM_TREES;
  if (kind.startsWith('boulder')) return FAM_ROCKS;
  return kind.startsWith('reed') ? FAM_REEDS : FAM_NONE;
}

function sprite_flag(kind) {
  const cliff = kind.startsWith('cliff-') || kind.startsWith('way-up') ? SPRITE_FLAG_CLIFF : 0;
  const stand = /^(stump|boulder-brown|boulder-grey|rock-a|rock-b|rock-turf)(-m)?$/.test(kind) ? SPRITE_FLAG_STAND : 0;
  return cliff | stand | (kind === 'tree-hollow' ? SPRITE_FLAG_HOLLOW : 0);
}

// The tile set's pack: its sources are the two atlases, `tiles/tileset` (the palette, the light tables, each tile and sprite by name),
// the pixel desk's told table and the kinds that block (assets/tiles/, docs/assets.md 'The tile set').
function tiles_entries() {
  const art = table_read(ROOT, 'tiles/tileset');
  const sprites = art.sprites;
  const light = (name) => art.lightTables.find((light_table) => light_table.name === name).map;
  return [
    table(art.palette, 4), table(bytes_read(ROOT, 'tiles/atlas')), table(bytes_read(ROOT, 'tiles/sprite-atlas')),
    table(sprites.map((k) => k.w48), 2), table(sprites.map((k) => k.h48), 2), table(sprites.map((k) => k.anchor48[0]), 2),
      table(sprites.map((k) => k.anchor48[1]), 2),
    table(sprites.map((k) => k.frames48[0]), 4), table(sprites.map((k) => (k.canopy < 0 ? SPRITE_NO_CROWN : k.canopy)), 2),
    table(sprites.map((k) => sprite_fam(k.kind)), 1), table(sprites.map((k) => sprite_flag(k.kind)), 1),
    table(art.tiles.map((tile) => tile.frames[0]), 2), table(light('dark')), table(table_read(ROOT, 'tiles/told').table),
    table(table_read(ROOT, 'tiles/blocks').tables['tiles/table_blocked']),
    table(light('fade')),
  ];
}

const FAMILIES = [
  [PACK_TILES, tiles_entries], [PACK_WALK, walk_entries], [PACK_CREATURE, creature_entries], [PACK_HUD, () => manifest_entries('hud')],
    [PACK_LOOK, () => manifest_entries('look', walk_palette())],
  [PACK_FX, () => manifest_entries('fx', walk_palette())], [PACK_WEATHER, weather_entries], [PACK_MAPMARKS, mapmarks_entries],
  [PACK_HOLD, () => manifest_entries('hold', page_palette())],
  [PACK_PIECES, pieces_entries], [PACK_LIGHT, light_entries], [PACK_DAYSTRIP, () => manifest_entries('daystrip')],
  [PACK_FACES, () => manifest_entries('faces')], [PACK_CARDS, () => manifest_entries('cards', undefined, card_table)],
  [PACK_PROBE, probe_entries],
];

function made(family, entries_of) {
  const entries = entries_of();
  const out = new Uint8Array(pack_size(entries));
  const code = pack_write(family, entries, out);
  if (code !== PACK_WRITE_OK) throw new Error(PACK_NAME[family] + ': pack_write says ' + code);
  return out;
}

const check = process.argv.includes('--check');
let wrong = 0;
if (!check) mkdirSync(PACKS, { recursive: true });
for (const [family, entries_of] of FAMILIES) {
  const file = PACKS + PACK_NAME[family] + PACK_EXT;
  const out = made(family, entries_of);
  if (!check) writeFileSync(file, out);
  const same = existsSync(file) && Buffer.compare(readFileSync(file), Buffer.from(out)) === 0;
  if (check && !same) wrong += 1;
  console.log((check ? (same ? 'same  ' : 'DIFFERS ') : 'wrote ') + PACK_NAME[family] + PACK_EXT + ' ' + out.length + ' bytes');
}
if (check) console.log(wrong === 0 ? 'art-pack: the 15 packs are what the sources give' : 'art-pack: ' + wrong + ' pack(s) differ');
process.exit(wrong === 0 ? 0 : 1);
