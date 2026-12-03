// Makes the fifteen art packs of docs/art-format.md in baked/pack/ from the bakers' JSON and the binary files beside them, which stay in git
// as the source (docs/art-format.md, 'The writer and the sources'): the game fetches the packs only. A baker is run when a picture changes,
// then this tool, and the entry's number goes in the family's data/ file.
// --check makes the packs again and compares them byte for byte with the ones in git (exit code 1 when one differs or is missing).
// usage: node tools/art-pack.mjs [--check]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { pack_write, pack_size, PACK_WRITE_OK } from '../src/land/pack-write.mjs';
import {
  PACK_KIND_TABLE, PACK_KIND_PICTURE, PACK_NAME, PACK_EXT, PACK_TILES, PACK_WALK, PACK_CREATURE, PACK_HUD, PACK_LOOK, PACK_FX, PACK_WEATHER,
  PACK_MAPMARKS, PACK_HOLD, PACK_PIECES, PACK_LIGHT, PACK_DAYSTRIP, PACK_FACES, PACK_CARDS, PACK_PROBE,
} from '../src/data/pack-file.mjs';
import { HUD_NAMES } from '../src/data/hud.mjs';
import { MAPMARK_NAME } from '../src/data/map.mjs';
import { PIECE_NAME } from '../src/data/probe-tiles.mjs';
import { LIGHT_TABLE_NAMES, DAYSTRIP_ENTRY_STRIP } from '../src/data/day.mjs';
import { CARD_NAMES, CARD_COLOURS } from '../src/data/cards.mjs';
import { FAM_NONE, FAM_SWEEPS, FAM_TREES, FAM_ROCKS, FAM_REEDS, SPRITE_FLAG_CLIFF, SPRITE_FLAG_HOLLOW } from '../src/data/creatures.mjs';
import { SPRITE_NO_CROWN } from '../src/data/tileset.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const PACKS = BAKED + 'pack/';
const ICON_NAMES = ['probe', 'her', 'map', 'next', 'riding', 'world'];   // the order of data/probe.mjs PROBE_ENTRY_ICON
const OPAQUE = 0xff000000;

function json(name) {
  return JSON.parse(readFileSync(BAKED + name, 'utf8'));
}

function bytes(name) {
  return Uint8Array.from(readFileSync(BAKED + name));
}

function wide_of(numbers) {
  let top = 0;
  for (const v of numbers) if (v > top) top = v;
  if (top > 65535) return 4;
  return top > 255 ? 2 : 1;
}

// A table of whole numbers in the narrowest width that holds them, or in `wide` when the family says one.
function table(numbers, wide = wide_of(numbers)) {
  return { kind: PACK_KIND_TABLE, wide, w: 0, h: 0, dx: 0, dy: 0, numbers };
}

// A picture of w x h numbers as the baker has them, laid at (dx, dy) in its box where the family has one.
function pic(w, h, numbers, dx = 0, dy = 0) {
  return { kind: PACK_KIND_PICTURE, wide: wide_of(numbers), w, h, dx, dy, numbers };
}

// A baker's picture { w, h, pixels, dx?, dy? } (the pictures of palette numbers).
function pic_of(p) {
  return pic(p.w, p.h, p.pixels, p.dx || 0, p.dy || 0);
}

// The colours of a picture as 0xAARRGGBB: `alpha` 1 for a list of 0xRRGGBB made opaque, 0 for one that already carries its alpha.
function colours_of(list, alpha) {
  return table(list.map((c) => (alpha === 1 ? (OPAQUE | c) >>> 0 : c >>> 0)), 4);
}

// A picture of colour numbers { w, h, colours, px } as its two entries: the picture, then its colours.
function coloured(p, alpha) {
  return [pic(p.w, p.h, p.px), colours_of(p.colours, alpha)];
}

function walk_entries() {
  const r = json('walk-art.json');
  const out = [table(r.palette, 4)];
  for (const f of r.pawn.frames) out.push(pic(r.pawn.w, r.pawn.h, f));
  for (const k of ['full', 'bare', 'full_m', 'bare_m']) out.push(pic(r.bush.w, r.bush.h, r.bush[k]));
  out.push(table(r.bush_mirror), pic(r.fruit.w, r.fruit.h, r.fruit.pixels));
  return out;
}

function creature_entries() {
  const r = json('creature-art.json');
  const out = [table(r.rows.flatMap((k) => [k.first, k.frames, k.mini, k.hop]), 1)];
  out.push(...r.frames.pics.map((f) => pic(r.frames.w, r.frames.h, f)), ...r.minis.pics.map((f) => pic(r.minis.w, r.minis.h, f)));
  out.push(table(r.tables.dusk), table(r.tables.night), table(r.palette_extra.map((e) => e.index)), table(r.palette_extra.map((e) => e.colour), 4), table([r.loika_top]));
  return out;
}

function hud_entries() {
  const r = json('hud-art.json');
  return HUD_NAMES.flatMap((name) => coloured(r.pieces[name], 1));
}

function look_entries() {
  const r = json('look-art.json');
  const out = ['you', 'pod', 'fruit', 'charge', 'warm', 'dew', 'tuft'].map((name) => pic_of(r.marks[name]));
  for (const w of r.wind) out.push(...coloured(w, 1));
  for (const p of [...r.fog.runs, r.fog.outer, r.fog.inner]) out.push(pic(p.w, p.h, p.bits));
  return out;
}

function fx_entries() {
  const r = json('fx-art.json');
  return [pic_of(r.glint), ...r.icons.map(pic_of)];
}

function weather_entries() {
  const r = json('weather-art.json');
  const out = [r.rain, r.bolt_yellow, r.bolt_cream, r.fog_mark].map(pic_of);
  out.push(table([r.puff_tone]));
  for (const p of r.puffs) out.push(pic(p.w, p.h, p.share));
  return out;
}

function mapmarks_entries() {
  const r = json('map-art.json');
  return MAPMARK_NAME.map((name) => pic_of(r.pieces[name]));
}

function hold_entries() {
  const r = json('hold-art.json');
  const out = [pic_of(r.slab)];
  for (const pod of r.pods) out.push(pic_of(pod.one), pic_of(pod.two));
  out.push(pic_of(r.crates.lid), pic_of(r.crates.icon), pic_of(r.icons.send), pic_of(r.icons.cargo), pic_of(r.icons.log));
  return out;
}

function pieces_entries() {
  const r = json('pieces-art.json');
  const st = r.stones;
  const out = [st.small.plain, ...st.small.charged, ...st.small.warm, st.small.still];
  out.push(st.small_b.plain, ...st.small_b.warm, st.small_b.still);
  out.push(st.tall.plain, ...st.tall.charged, ...st.tall.warm);
  out.push(r.shadow, r.cups.full, r.cups.empty, r.marks.read, ...r.marks.unread, r.marks.shard, r.tuft);
  const blend = [r.shadow.blend.day[0], r.shadow.blend.day[1], r.shadow.blend.night[0], r.shadow.blend.night[1]];
  return [...out.map(pic_of), ...blend.map((t) => table(t))];
}

function light_entries() {
  const r = json('light.json');
  return [...LIGHT_TABLE_NAMES.map((name) => table(r[name])), table(bytes('veil-cover.bin'))];
}

function daystrip_entries() {
  const r = json('day-strip.json');
  const out = [];
  for (const p of [r.frame, r.overlay, ...r.strips]) {
    const own = p.colours.map((c, i) => (i === 0 ? 0 : (OPAQUE | c) >>> 0));   // colour 0 is clear: its four bytes are 0
    out.push(pic(p.w, p.h, p.px), table(own, 4));
  }
  if (out.length !== DAYSTRIP_ENTRY_STRIP + 2 * r.strips.length) throw new Error('day strip: the strips are not where data/day.mjs says');
  return out;
}

function faces_entries() {
  const r = json('face-art.json');
  const out = r.day.flatMap((d) => [...coloured(d.one, 0), ...coloured(d.two, 0)]);
  return [...out, ...coloured(r.sketch, 0)];
}

// A card's table: CARD_COLOURS colours of 4 bytes (blue, green, red, alpha), the ones the card does not hold 0.
function card_table(colours) {
  const t = new Array(CARD_COLOURS * 4).fill(0);
  colours.forEach((c, i) => { t[i * 4] = c & 255; t[i * 4 + 1] = (c >> 8) & 255; t[i * 4 + 2] = (c >> 16) & 255; t[i * 4 + 3] = 255; });
  return t;
}

function cards_entries() {
  const r = json('cards.json');
  const out = [];
  CARD_NAMES.forEach((name, k) => {
    const px = bytes('cards/' + name + '.bin');
    if (r.cards[k].name !== name || r.cards[k].colours.length > CARD_COLOURS || px.some((v) => v >= r.cards[k].colours.length)) throw new Error('card ' + name + ': a pixel has no colour');
    out.push(pic(r.w, r.h, px), table(card_table(r.cards[k].colours), 1));
  });
  return out;
}

function probe_entries() {
  const r = json('probe-art.json');
  const icons = json('probe-icons.json');
  return [...PIECE_NAME.flatMap((name) => coloured(r.pieces[name], 1)), ...ICON_NAMES.map((name) => pic_of(icons.icons[name])), pic_of(icons.icons.paw)];
}

// The family of a sprite from the first word of its kind: what the reference's famOf tells the haunt rules (tall grass, a tree, a boulder, a reed).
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
  const r = json('tiles/ninja-test.json');
  const s = r.sprites;
  const light = (name) => r.lightTables.find((t) => t.name === name).map;
  return [
    table(r.palette, 4), table(bytes('tiles/ninja-test.atlas48.bin')), table(bytes('tiles/ninja-test.sprites48.bin')),
    table(s.map((k) => k.w48), 2), table(s.map((k) => k.h48), 2), table(s.map((k) => k.anchor48[0]), 2), table(s.map((k) => k.anchor48[1]), 2),
    table(s.map((k) => k.frames48[0]), 4), table(s.map((k) => (k.canopy < 0 ? SPRITE_NO_CROWN : k.canopy)), 2),
    table(s.map((k) => sprite_fam(k.kind)), 1), table(s.map((k) => sprite_flag(k.kind)), 1),
    table(r.tiles.map((t) => t.frames[0]), 2), table(light('dark')), table(light('veil')), table(json('walk.json').T_BLOCK),
    table(light('fade')),
  ];
}

const FAMILIES = [
  [PACK_TILES, tiles_entries], [PACK_WALK, walk_entries], [PACK_CREATURE, creature_entries], [PACK_HUD, hud_entries], [PACK_LOOK, look_entries],
  [PACK_FX, fx_entries], [PACK_WEATHER, weather_entries], [PACK_MAPMARKS, mapmarks_entries], [PACK_HOLD, hold_entries],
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
