// The tile set as sources of assets/tiles/ (docs/assets.md, 'The tile set'): what tools/bake-place-ref.mjs saves from the reference's
// tile set binary. `tileset.json` names every tile and sprite and says who made it and under which licence; the two atlases and the
// table of the kinds that block are the other sources. The pack tool (tools/art-pack.mjs) reads these files and nothing else.
// What the set's baker keeps and this file does not: the 24 px half (w24, h24, anchor24, frames24, the atlas), the frame times, the
// cycles (none), and the two atlases' hashes and sizes (a source row holds the hash).
import { createHash } from 'node:crypto';

const KIT_PREFIX = 'ninja-adventure/files/Ninja Adventure - Asset Pack/';
const KIT_LICENCE = 'CC0-1.0';
const OURS = 'ours';
// The art director's words for a source cut from both (bus f6d353aed1, 12-05).
export const MIXED_LICENCE = 'mixed: pieces painted or recoloured by Miniature Beasts (ours); pieces modified from the Ninja Adventure '
  + 'Asset Pack (CC0, used as a base, never as is), credited in website/credits.json';
const MBTILES_PATH = 'prototypes/places/baked/ninja-test.mbtiles';

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

// The kit's file a piece of the desk's folder was cut from, as DESK.json says it ('from'), or null where the piece is the desk's own.
function kit_file(desk, file) {
  const from = desk[file]?.from;
  if (typeof from !== 'string' || !from.startsWith(KIT_PREFIX)) return null;
  const end = from.indexOf(' (');
  return from.slice(KIT_PREFIX.length, end < 0 ? undefined : end);
}

// The terrain of a picture of the set's folder named `fill-<terrain>.png` or `over-<terrain>.png`, or undefined.
const terrain_of = (terrains, file) => terrains.find((one) => file === 'fill-' + one.id + '.png' || file === 'over-' + one.id + '.png');

// The terrains whose fill or overlay picture is cut from the kit: terrain value -> the kit's file.
// A tile of a pair with one of them is modified from that file.
function kit_terrains(desk, terrains) {
  const found = new Map();
  for (const file of Object.keys(desk)) {
    const kit = kit_file(desk, file);
    const terrain = kit === null ? undefined : terrain_of(terrains, file);
    if (terrain !== undefined) found.set(terrain.value, kit);
  }
  return found;
}

// The licence fields of a piece: `licence`, and for a piece modified from the kit, the kit's file.
const licence_of = (kit) => (kit === null ? { desk: 'art', licence: OURS } : { desk: 'art', licence: KIT_LICENCE, kit });

// The kit file each tile is modified from (tile id -> file); a tile that no pair of a kit terrain holds is not in it.
function tile_kits(ts, desk, terrains) {
  const kits = kit_terrains(desk, terrains);
  const cut = new Map();
  for (const pair of ts.pairs) {
    const kit = kits.get(pair.lower) ?? kits.get(pair.upper);
    if (kit === undefined) continue;
    for (const id of [...pair.tiles, ...pair.fullVariants, ...pair.emptyVariants]) if (!cut.has(id)) cut.set(id, kit);
  }
  return cut;
}

// A sprite's name: its kind, where the set has no other of that kind; the decals and props of one kind are told apart by their group.
function sprite_names(sprites) {
  const shared = (sprite, i) => sprites.some((other, k) => k !== i && other.kind === sprite.kind);
  const names = sprites.map((sprite, i) => (shared(sprite, i) ? sprite.kind + '-' + sprite.group : sprite.kind));
  if (new Set(names).size !== names.length) throw new Error('two sprites of the tile set have one name');
  return names;
}

// The file's text: the header's keys a line each, then a tile, a sprite, a pair or a table a line.
function tileset_text(set) {
  const lines = (rows) => '[\n' + rows.map((row) => JSON.stringify(row)).join(',\n') + '\n]';
  const value = (key) => (Array.isArray(set[key]) ? lines(set[key]) : JSON.stringify(set[key]));
  return '{\n' + Object.keys(set).map((key) => JSON.stringify(key) + ':' + value(key)).join(',\n') + '\n}\n';
}

// A sprite as the file holds it: the baker's fields the pack and the land rules read, and who made it.
const sprite_row = (sprite, name, kit) => ({ name, kind: sprite.kind, group: sprite.group, w48: sprite.w48, h48: sprite.h48,
  anchor48: sprite.anchor48, footprint: sprite.footprint, frames48: sprite.frames48, canopy: sprite.canopy, ...licence_of(kit) });

const pair_row = (pair) => ({ lower: pair.lower, upper: pair.upper, mode: pair.mode, tiles: pair.tiles, fullVariants: pair.fullVariants,
  emptyVariants: pair.emptyVariants });

// tileset.json: the palette, the light tables by name, the tiles and sprites with their names and licences,
// and the pairs that the land rules read.
function tileset_json(ts, reference, desk, terrains) {
  const cut = tile_kits(ts, desk, terrains);
  const names = sprite_names(ts.sprites);
  return tileset_text({
    format: 1, reference, id: ts.id, tile: ts.tile, kit: { ...ts.licence }, palette: Array.from(ts.palette),
    lightTables: ts.lightTables.map((table) => ({ name: table.name, map: Array.from(table.map) })),
    tiles: ts.tiles.map((tile, id) => ({ name: 'tile-' + id, kind: 'ground', frames: tile.frames, ...licence_of(cut.get(id) ?? null) })),
    sprites: ts.sprites.map((sprite, i) => sprite_row(sprite, names[i], kit_file(desk, sprite.kind + '.png'))),
    pairs: ts.pairs.map(pair_row),
  });
}

// The reference's tile-kind table: the names and which of them block a step.
function blocks_json(world, reference) {
  const text = JSON.stringify({ format: 1, reference, kinds: world.T, tables: { 'tiles/table_blocked': world.T_BLOCK } });
  return text.replace('"kinds":', '\n"kinds":').replace(',"tables":', ',\n"tables":') + '\n';
}

// The sources of assets/tiles/ the reference gives: [{ row, file, bytes | text }] for sources_write. `mbtiles` is the binary the atlases
// were read from (its bytes), `desk` the set folder's DESK.json and `terrains` the reference's terrain list.
export function tileset_made({ ts, world, mbtiles, desk, terrains, reference }) {
  const binary = { origin: 'game', path: MBTILES_PATH, path_sha256: sha256(mbtiles), made: 'converted', desk: 'art',
    licence: MIXED_LICENCE };
  const by = (what) => 'tools/bake-place-ref.mjs at ' + reference + ' (' + what + ')';
  const block_row = { name: 'tiles/blocks', origin: 'rewrite', path: 'baked/walk.json', made: 'taken from the reference\'s code',
    desk: 'art', sign: 'table', licence: OURS, by: by('logic/world.mjs T and T_BLOCK') };
  return [
    { row: { name: 'tiles/atlas', ...binary, sign: 'pending' }, file: 'atlas48.bin', bytes: ts.atlas48 },
    { row: { name: 'tiles/sprite-atlas', ...binary, sign: 'pending' }, file: 'sprite-atlas48.bin', bytes: ts.spriteAtlas48 },
    { row: { name: 'tiles/tileset', ...binary, by: by('the tile set binary read by the reference\'s own reader'), sign: 'table' },
      file: 'tileset.json', text: tileset_json(ts, reference, desk, terrains) },
    { row: block_row, file: 'blocks.json', text: blocks_json(world, reference) },
  ];
}
