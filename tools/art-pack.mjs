// Makes the fifteen art packs of docs/art-format.md in baked/pack/. A pack whose job has moved is made from its manifest and the pictures
// in assets/<pack>/ (the pieces: docs/assets.md); the others from their bakers' JSON and the binary files beside them in baked/
// (docs/art-format.md, 'The writer and the sources'). The game fetches the packs only. The entry's number goes in the family's data/ file.
// --check makes the packs again and compares them byte for byte with the ones in git (exit code 1 when one differs or is missing).
// usage: node tools/art-pack.mjs [--check]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { pack_write, pack_size, PACK_WRITE_OK } from '../src/land/pack-write.mjs';
import {
  PACK_KIND_TABLE, PACK_KIND_PICTURE, PACK_NAME, PACK_EXT, PACK_TILES, PACK_WALK, PACK_CREATURE, PACK_HUD, PACK_LOOK, PACK_FX, PACK_WEATHER,
  PACK_MAPMARKS, PACK_HOLD, PACK_PIECES, PACK_LIGHT, PACK_DAYSTRIP, PACK_FACES, PACK_CARDS, PACK_PROBE,
} from '../src/data/pack-file.mjs';
import { MAPPIECE_NAME } from '../src/data/map.mjs';
import { PIECE_NAME } from '../src/data/probe-tiles.mjs';
import { LIGHT_TABLE_NAMES, DAYSTRIP_ENTRY_STRIP } from '../src/data/day.mjs';
import { CARD_NAMES, CARD_COLOURS } from '../src/data/cards.mjs';
import { FAM_NONE, FAM_SWEEPS, FAM_TREES, FAM_ROCKS, FAM_REEDS, SPRITE_FLAG_CLIFF, SPRITE_FLAG_HOLLOW } from '../src/data/creatures.mjs';
import { SPRITE_NO_CROWN } from '../src/data/tileset.mjs';
import { manifest_read, picture_read, table_read } from './art-source.mjs';
import { palette_of, picture_numbers, picture_colours } from './art-colours.mjs';

const ROOT = new URL('../', import.meta.url).pathname;
const BAKED = ROOT + 'baked/';
const PACKS = BAKED + 'pack/';
const ICON_NAMES = ['probe', 'her', 'map', 'next', 'riding', 'world', 'wait'];   // the order of data/probe.mjs PROBE_ENTRY_ICON
const OPAQUE = 0xff000000;

function json(name) {
  return JSON.parse(readFileSync(BAKED + name, 'utf8'));
}

function bytes(name) {
  return Uint8Array.from(readFileSync(BAKED + name));
}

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

// The colours of a picture as 0xAARRGGBB: `alpha` 1 for a list of 0xRRGGBB made opaque, 0 for one that already carries its alpha.
function colours_of(list, alpha) {
  return table(list.map((colour) => (alpha === 1 ? (OPAQUE | colour) >>> 0 : colour >>> 0)), 4);
}

// A picture of colour numbers { w, h, colours, px } as its two entries: the picture, then its colours.
function coloured(picture, alpha) {
  return [pic(picture.w, picture.h, picture.px), colours_of(picture.colours, alpha)];
}

function walk_entries() {
  const art = json('walk-art.json');
  const out = [table(art.palette, 4)];
  for (const frame of art.pawn.frames) out.push(pic(art.pawn.w, art.pawn.h, frame));
  for (const k of ['full', 'bare', 'full_m', 'bare_m']) out.push(pic(art.bush.w, art.bush.h, art.bush[k]));
  out.push(table(art.bush_mirror), pic(art.fruit.w, art.fruit.h, art.fruit.pixels));
  return out;
}

function creature_entries() {
  const art = json('creature-art.json');
  const out = [table(art.rows.flatMap((k) => [k.first, k.frames, k.mini, k.hop]), 1)];
  out.push(...art.frames.pics.map((frame) => pic(art.frames.w, art.frames.h, frame)), ...art.minis.pics.map((frame) => pic(art.minis.w,
    art.minis.h, frame)));
  out.push(table(art.tables.dusk), table(art.tables.night), table(art.palette_extra.map((entry) => entry.index)),
    table(art.palette_extra.map((entry) => entry.colour), 4), table([art.loika_top]));
  return out;
}

function look_entries() {
  const art = json('look-art.json');
  const out = ['you', 'pod', 'fruit', 'charge', 'warm', 'dew', 'tuft'].map((name) => pic_of(art.marks[name]));
  for (const strip of art.wind) out.push(...coloured(strip, 1));
  return out;
}

// The look's and the effects' pictures are laid on the walk art's palette whole: its number 0 is the void colour of the outlines, and
// a clear pixel is number 256, which is why those pictures are 2 bytes a pixel.
function walk_palette() {
  return palette_of(json('walk-art.json').palette, 256);
}

function weather_entries() {
  const art = json('weather-art.json');
  const out = [art.rain, art.bolt_yellow, art.bolt_cream, art.fog_mark].map(pic_of);
  out.push(table([art.puff_tone]));
  for (const puff of art.puffs) out.push(pic(puff.w, puff.h, puff.share));
  return out;
}

function mapmarks_entries() {
  const art = json('map-art.json');
  return MAPPIECE_NAME.map((name) => pic_of(art.pieces[name]));
}

function hold_entries() {
  const art = json('hold-art.json');
  const out = [pic_of(art.slab)];
  for (const pod of art.pods) out.push(pic_of(pod.one), pic_of(pod.two));
  out.push(pic_of(art.crates.lid), pic_of(art.crates.icon), pic_of(art.icons.send), pic_of(art.icons.cargo), pic_of(art.icons.log));
  return out;
}

// The entries of a pack made from its manifest, one a row in the row's order: a picture row's source through the row's `colours` word at
// the row's dx, dy; a table row of the `own` colours is the colour list of its picture (4 bytes a colour), any other its own table in its
// table source, found by the row's name.
function manifest_entries(pack, palette) {
  return manifest_read(ROOT, pack).entries.map((row) => {
    if (row.kind === 'table' && row.colours === 'own') return table(picture_colours(picture_read(ROOT, row.from)), 4);
    if (row.kind === 'table') return table(table_read(ROOT, row.from).tables[row.name]);
    const source = picture_read(ROOT, row.from);
    return pic(source.width, source.height, picture_numbers(row.colours, source, palette), row.dx, row.dy);
  });
}

// The pieces were baked against the page's palette: the 48 core colours (the first 48 of the walk pack's) and the tile set's 208. The walk
// pack's own table holds five other colours in its last five places (251 to 255), so a colour of the stones that is one of those five is
// the nearest colour here, as it was baked, and not the walk table's exact number.
function pieces_entries() {
  const core = json('walk-art.json').palette.slice(0, 48);
  return manifest_entries('pieces', palette_of([...core, ...json('tiles/ninja-test.json').palette]));
}

function light_entries() {
  const art = json('light.json');
  return [...LIGHT_TABLE_NAMES.map((name) => table(art[name])), table(bytes('veil-cover.bin'))];
}

function daystrip_entries() {
  const art = json('day-strip.json');
  const out = [];
  for (const picture of [art.frame, art.overlay, ...art.strips]) {
    const own = picture.colours.map((colour, i) => (i === 0 ? 0 : (OPAQUE | colour) >>> 0));   // colour 0 is clear: its four bytes are 0
    out.push(pic(picture.w, picture.h, picture.px), table(own, 4));
  }
  if (out.length !== DAYSTRIP_ENTRY_STRIP + 2 * art.strips.length) throw new Error('day strip: the strips are not where data/day.mjs says');
  return out;
}

function faces_entries() {
  const art = json('face-art.json');
  const out = art.day.flatMap((day) => [...coloured(day.one, 0), ...coloured(day.two, 0)]);
  return [...out, ...coloured(art.sketch, 0)];
}

// A card's table: CARD_COLOURS colours of 4 bytes (blue, green, red, alpha), the ones the card does not hold 0.
function card_table(colours) {
  const bytes = new Array(CARD_COLOURS * 4).fill(0);
  colours.forEach((colour, i) => { bytes[i * 4] = colour & 255; bytes[i * 4 + 1] = (colour >> 8) & 255; bytes[i * 4
    + 2] = (colour >> 16) & 255; bytes[i * 4 + 3] = 255; });
  return bytes;
}

function cards_entries() {
  const art = json('cards.json');
  const out = [];
  CARD_NAMES.forEach((name, k) => {
    const px = bytes('cards/' + name + '.bin');
    if (art.cards[k].name !== name || art.cards[k].colours.length > CARD_COLOURS
      || px.some((pixel) => pixel >= art.cards[k].colours.length)) throw new Error('card ' + name + ': a pixel has no colour');
    out.push(pic(art.w, art.h, px), table(card_table(art.cards[k].colours), 1));
  });
  return out;
}

function probe_entries() {
  const art = json('probe-art.json');
  const icons = json('probe-icons.json');
  return [...PIECE_NAME.flatMap((name) => coloured(art.pieces[name], 1)), ...ICON_NAMES.map((name) => pic_of(icons.icons[name])),
    pic_of(icons.icons.paw)];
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
  return cliff | (kind === 'tree-hollow' ? SPRITE_FLAG_HOLLOW : 0);
}

function tiles_entries() {
  const art = json('tiles/ninja-test.json');
  const sprites = art.sprites;
  const light = (name) => art.lightTables.find((light_table) => light_table.name === name).map;
  return [
    table(art.palette, 4), table(bytes('tiles/ninja-test.atlas48.bin')), table(bytes('tiles/ninja-test.sprites48.bin')),
    table(sprites.map((k) => k.w48), 2), table(sprites.map((k) => k.h48), 2), table(sprites.map((k) => k.anchor48[0]), 2),
      table(sprites.map((k) => k.anchor48[1]), 2),
    table(sprites.map((k) => k.frames48[0]), 4), table(sprites.map((k) => (k.canopy < 0 ? SPRITE_NO_CROWN : k.canopy)), 2),
    table(sprites.map((k) => sprite_fam(k.kind)), 1), table(sprites.map((k) => sprite_flag(k.kind)), 1),
    table(art.tiles.map((tile) => tile.frames[0]), 2), table(light('dark')), table(json('tiles/told-table.json').table),
    table(json('walk.json').T_BLOCK),
    table(light('fade')),
  ];
}

const FAMILIES = [
  [PACK_TILES, tiles_entries], [PACK_WALK, walk_entries], [PACK_CREATURE, creature_entries], [PACK_HUD, () => manifest_entries('hud')],
    [PACK_LOOK, look_entries],
  [PACK_FX, () => manifest_entries('fx', walk_palette())], [PACK_WEATHER, weather_entries], [PACK_MAPMARKS, mapmarks_entries],
  [PACK_HOLD, hold_entries],
  [PACK_PIECES, pieces_entries], [PACK_LIGHT, light_entries], [PACK_DAYSTRIP, daystrip_entries], [PACK_FACES, faces_entries],
  [PACK_CARDS, cards_entries], [PACK_PROBE, probe_entries],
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
