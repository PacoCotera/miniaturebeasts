// The names a wild creature takes at first sight: the Loika's table is the reference's (gen7/haunts.mjs NAMES), in its order; the Tuikis's,
// the Untuva's and the Azkon's are the editor's. A name's number is kind * 256 + its place in the kind's table
// (1 to 44), 0 for none: the Loika is kind 0, so her number is her place plus one.
// The pod's `name` field and the Station's record carry the number, never the letters. Which name a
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

// The Untuva's names, in the editor's order.
export const UNTUVA_NAMES = [
  'Apricot', 'Bap', 'Barley', 'Biscuit', 'Bramble', 'Bun', 'Butter', 'Cloud', 'Cobnut', 'Crumb', 'Curd', 'Damson', 'Dollop', 'Doze', 'Duff',
  'Felt', 'Fig', 'Fleece', 'Heather', 'Honey', 'Hummock', 'Loaf', 'Lull', 'Medlar', 'Moss', 'Mop', 'Muffin', 'Oat', 'Pear', 'Pippin',
  'Plum', 'Pudding', 'Quince', 'Rosehip', 'Sloe', 'Snug', 'Suet', 'Thistle', 'Truffle', 'Tuft', 'Tump', 'Tussock', 'Wool', 'Yawn',
];

// The Azkon's names, in the editor's order.
export const AZKON_NAMES = [
  'Anvil', 'Barrow', 'Basalt', 'Bastion', 'Bluff', 'Bole', 'Boulder', 'Bulwark', 'Burl', 'Buttress', 'Clod',
  'Cob', 'Crag', 'Dolmen', 'Drum', 'Gable', 'Granite', 'Hearth', 'Hob', 'Holm', 'Ingot', 'Keel',
  'Kettle', 'Knoll', 'Ledge', 'Lintel', 'Loam', 'Mast', 'Menhir', 'Mound', 'Oak', 'Ox', 'Pillar',
  'Plinth', 'Ridge', 'Root', 'Rumble', 'Scarp', 'Sill', 'Stack', 'Stump', 'Tor', 'Tun', 'Yoke',
];

// The Rupar's names, in the editor's order.
export const RUPAR_NAMES = [
  'Acorn', 'Barn', 'Bracket', 'Burrow', 'Chestnut', 'Clay', 'Cleat', 'Comfrey', 'Copper', 'Coulter', 'Crock',
  'Dell', 'Delve', 'Dibble', 'Dock', 'Drift', 'Fallow', 'Furrow', 'Gully', 'Harrow', 'Haw', 'Hedge',
  'Kern', 'Mallet', 'Marrow', 'Mattock', 'Mulch', 'Orchard', 'Paddock', 'Parsnip', 'Peat', 'Plough', 'Rake',
  'Russet', 'Saffron', 'Shovel', 'Silt', 'Sod', 'Spade', 'Sprig', 'Tiller', 'Trowel', 'Turnip', 'Twine',
];

// The Peplos's names, in the editor's order.
export const PEPLOS_NAMES = [
  'Airy', 'Bobbin', 'Breeze', 'Bubble', 'Caper', 'Chime', 'Dart', 'Dazzle', 'Droplet', 'Eddy', 'Feather',
  'Flicker', 'Flit', 'Flurry', 'Flutter', 'Frill', 'Gauze', 'Gossamer', 'Hover', 'Jig', 'Kite', 'Lace',
  'Lilt', 'Mirth', 'Petal', 'Piper', 'Plume', 'Puff', 'Quiver', 'Ribbon', 'Ripple', 'Sail', 'Shimmer',
  'Silk', 'Skip', 'Spangle', 'Swift', 'Tassel', 'Trill', 'Twirl', 'Veil', 'Waft', 'Whisk', 'Zephyr',
];

// The Wickle's names, in the editor's order.
export const WICKLE_NAMES = [
  'Aurora', 'Bulrush', 'Catkin', 'Comet', 'Cosmos', 'Croon', 'Cygnet', 'Daydream', 'Eve', 'Flax', 'Gloam', 'Halo', 'Hush', 'Lullaby',
  'Luna', 'Lyric', 'Marram', 'Meteor', 'Moon', 'Muse', 'Nimbus', 'Nod', 'Orbit', 'Pampas', 'Papyrus', 'Pennant', 'Plait', 'Reverie',
  'Rush', 'Saturn', 'Sonnet', 'Spindle', 'Spire', 'Star', 'Steeple', 'Sway', 'Timothy', 'Tulip', 'Vesper', 'Vigil', 'Wisp', 'Wonder',
  'Yonder', 'Zenith',
];

// The Tuliko's names, in the editor's order.
export const TULIKO_NAMES = [
  'Amble', 'Byway', 'Causeway', 'Clamber', 'Compass', 'Copse', 'Detour', 'Doubloon', 'Farthing', 'Fathom', 'Florin', 'Ford', 'Groat',
  'Guinea', 'Hike', 'Jade', 'Jaunt', 'Journey', 'Lane', 'Laurel', 'League', 'Locket', 'Meander', 'Mile', 'Mosaic', 'Nomad', 'Pace',
  'Penny', 'Pilgrim', 'Ramble', 'Ranger', 'Rover', 'Saunter', 'Scallop', 'Sequin', 'Sixpence', 'Stile', 'Stride', 'Stroll', 'Token',
  'Trek', 'Verge', 'Wander', 'Wayfarer',
];

// The table of each kind by its number (null for a kind with no table), and the tag the realm's seeded order of that table is drawn with.
export const NAMES_BY_KIND = [
  LOIKA_NAMES, TUIKIS_NAMES, UNTUVA_NAMES, null, null, null, AZKON_NAMES, RUPAR_NAMES, null, null, null, PEPLOS_NAMES, null, null, null,
  null, WICKLE_NAMES, null, null, TULIKO_NAMES,
];
export const NAME_TAGS = [
  'loika-names', 'tuikis-names', 'untuva-names', null, null, null, 'azkon-names', 'rupar-names', null, null, null, 'peplos-names',
  null, null, null, null, 'wickle-names', null, null, 'tuliko-names',
];

// The name of a number (kind * 256 + place from 1), or 'a Loika' for 0 or a number with no table: the words read her so until she is
// met (the reference's nameNow is undefined before first sight).
export function loika_name_of(no) {
  const table = NAMES_BY_KIND[no >> 8];
  const at = (no & 255) - 1;
  return no > 0 && table && at >= 0 && at < LOIKA_NAME_COUNT ? table[at] : 'a Loika';
}

// What a line says of a pod rides in the message's b: the name the pod carries (0 for none) and, above it, her kind (`sp`). The pod may
// be of another land, so the land in play's table of ids cannot name her (ui/night-lines.mjs pod_who reads this).
export function pod_who_code(name, sp) {
  return sp * 65536 + name;
}

// The name of the Loika with this realm id: `names` is the game's table of name numbers by id (state/night.mjs name_no), 0 for one not met.
export function loika_name(names, id) {
  return loika_name_of(id >= 0 && id < names.length ? names[id] : 0);
}
