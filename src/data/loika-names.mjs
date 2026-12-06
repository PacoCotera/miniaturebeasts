// The names a wild Loika takes at first sight: the reference's table (gen7/haunts.mjs NAMES), in its order. A name's number is its place
// here plus one, 0 for none: the pod's `name` field and the Station's record carry the number, never the letters. Which name a Loika takes
// is the realm's seeded order of these (rules/loika-names.mjs), so the table is the same for every seed.
export const LOIKA_NAME_COUNT = 44;
export const LOIKA_NAMES = [
  'Alder', 'Burr', 'Clover', 'Dunnock', 'Fennel', 'Gorse', 'Heron', 'Ivy', 'Juniper', 'Kestrel', 'Linnet', 'Maple', 'Nettle', 'Oriole',
  'Poppy', 'Quill', 'Rowan', 'Sedge', 'Teasel', 'Umber', 'Vetch', 'Willow',
  'Yarrow', 'Aster', 'Bracken', 'Cinder', 'Drizzle', 'Elm', 'Fern', 'Gale', 'Hazel', 'Ash', 'Lark', 'Mallow', 'Nut', 'Osier', 'Pebble',
  'Reed', 'Sorrel', 'Tansy', 'Wren', 'Plover', 'Pollen', 'Flint',
];

// The name of a number (1 for the first), or 'a Loika' for 0: the words read her so until she is met (the reference's
// nameNow is undefined before first sight).
export function loika_name_of(no) {
  return no > 0 && no <= LOIKA_NAME_COUNT ? LOIKA_NAMES[no - 1] : 'a Loika';
}

// The name of the Loika with this realm id: `names` is the game's table of name numbers by id (state/night.mjs name_no), 0 for one not met.
export function loika_name(names, id) {
  return loika_name_of(id >= 0 && id < names.length ? names[id] : 0);
}
