// The names a wild creature takes at first sight: the Loika's table is the reference's (gen7/haunts.mjs NAMES), in its order; the Tuikis's
// is the editor's. A name's number is kind * 256 + its place in the kind's table (1 to 44), 0 for none: the Loika is kind 0, so her
// number is her place plus one. The pod's `name` field and the Station's record carry the number, never the letters. Which name a
// creature takes is the realm's seeded order of its kind's table (rules/loika-names.mjs), so each table is the same for every seed.
export const LOIKA_NAME_COUNT = 44;
export const LOIKA_NAMES = [
  'Alder', 'Burr', 'Clover', 'Dunnock', 'Fennel', 'Gorse', 'Heron', 'Ivy', 'Juniper', 'Kestrel', 'Linnet', 'Maple', 'Nettle', 'Oriole',
  'Poppy', 'Quill', 'Rowan', 'Sedge', 'Teasel', 'Umber', 'Vetch', 'Willow',
  'Yarrow', 'Aster', 'Bracken', 'Cinder', 'Drizzle', 'Elm', 'Fern', 'Gale', 'Hazel', 'Ash', 'Lark', 'Mallow', 'Nut', 'Osier', 'Pebble',
  'Reed', 'Sorrel', 'Tansy', 'Wren', 'Plover', 'Pollen', 'Flint',
];

// The Tuikis's names, in the editor's order.
export const TUIKIS_NAMES = [
  'Agate', 'Amber', 'Beryl', 'Brindle', 'Cairn', 'Chalk', 'Chert', 'Cobble', 'Dapple', 'Dew', 'Ember', 'Fleck', 'Garnet', 'Gleam', 'Glint',
  'Gneiss', 'Grit', 'Jasper', 'Kindle', 'Lantern', 'Lichen', 'Marl', 'Mica', 'Mote', 'Nib', 'Ochre', 'Opal', 'Pip', 'Quartz', 'Rill',
  'Rust', 'Scree', 'Shale', 'Shard', 'Sinter', 'Skerry', 'Slate', 'Spark', 'Speck', 'Tallow', 'Thimble', 'Tinder', 'Topaz', 'Whin',
];

// The table of each kind by its number (null for a kind with no table), and the tag the realm's seeded order of that table is drawn with.
export const NAMES_BY_KIND = [
  LOIKA_NAMES, TUIKIS_NAMES, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
];
export const NAME_TAGS = ['loika-names', 'tuikis-names'];

// The name of a number (kind * 256 + place from 1), or 'a Loika' for 0 or a number with no table: the words read her so until she is
// met (the reference's nameNow is undefined before first sight).
export function loika_name_of(no) {
  const table = NAMES_BY_KIND[no >> 8];
  const at = (no & 255) - 1;
  return no > 0 && table && at >= 0 && at < LOIKA_NAME_COUNT ? table[at] : 'a Loika';
}

// The name of the Loika with this realm id: `names` is the game's table of name numbers by id (state/night.mjs name_no), 0 for one not met.
export function loika_name(names, id) {
  return loika_name_of(id >= 0 && id < names.length ? names[id] : 0);
}
