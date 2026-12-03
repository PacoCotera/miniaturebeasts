// What the page loads before a game and how a load fails (content and codes): the parts in the order they are read, the codes of a
// failure, and the words of each part. A part's number is its place in this list; the table of main-load.mjs has one row for each, in
// the same order (main-load.test.mjs checks it). In C the lists are enums.

// ---- The parts, read one after another; the wait's pips count the first LOAD_FILE_PARTS of them
export const LOAD_PART_WALK_TABLE = 0;
export const LOAD_PART_TILE_SET = 1;
export const LOAD_PART_WALK_ART = 2;
export const LOAD_PART_HUD_ART = 3;
export const LOAD_PART_LOOK_ART = 4;
export const LOAD_PART_FX_ART = 5;
export const LOAD_PART_WEATHER_ART = 6;
export const LOAD_PART_MAP_ART = 7;
export const LOAD_PART_HOLD_ART = 8;
export const LOAD_PART_PIECES_ART = 9;
export const LOAD_PART_CREATURE_ART = 10;
export const LOAD_PART_LIGHT = 11;
export const LOAD_PART_VEIL = 12;
export const LOAD_PART_DAY_STRIP = 13;
export const LOAD_PART_FACE_ART = 14;
export const LOAD_PART_CARDS = 15;
export const LOAD_PART_PROBE_ART = 16;
export const LOAD_PART_PROBE_ICONS = 17;
export const LOAD_FILE_PARTS = 18;
export const LOAD_PART_PLACES = 18;   // the places of a seed, read when a game starts and as the walk wants them: not a row of the table

// The part as the failure screen names it, and what it says when the part's file is not whole.
export const LOAD_PARTS = [
  { name: 'walk table', whole: 'the walk table is not whole' },
  { name: 'tile set', whole: 'the tile set is not whole' },
  { name: 'walk art', whole: 'the walk art is not whole' },
  { name: 'HUD art', whole: 'the HUD art is not whole' },
  { name: 'look art', whole: 'the look art is not whole' },
  { name: 'effects art', whole: 'the effects art is not whole' },
  { name: 'weather art', whole: 'the weather art is not whole' },
  { name: 'map art', whole: 'the map art is not whole' },
  { name: 'hold art', whole: 'the slab and pod art is not whole' },
  { name: 'pieces art', whole: 'the stones, cups and marks art is not whole' },
  { name: 'creature art', whole: 'the creature art is not whole' },
  { name: 'light', whole: 'the light tables are not whole' },
  { name: 'veil', whole: 'the veil table is not whole' },
  { name: 'day strip', whole: 'the day strip is not whole' },
  { name: 'face art', whole: 'the face art is not whole' },
  { name: 'cards', whole: 'the cards are not whole' },
  { name: 'Probe art', whole: 'the Probe art is not whole' },
  { name: 'Probe icons', whole: 'the Probe icons are not whole' },
  { name: 'places', whole: 'the place is not whole' },
];

// ---- How a load ends (a code out, never a throw). Every reader in store/ answers 0 when its file is whole, so LOAD_OK is theirs too.
export const LOAD_OK = 0;
export const LOAD_ERR_FILE = 1;        // the file did not come: the page's own words for it go with the code
export const LOAD_ERR_WHOLE = 2;       // the file came and the reader found it not whole: the reader's code goes with it
export const LOAD_ERR_NOT_BAKED = 3;   // the seed's land is not baked for this game
export const LOAD_ERR_NOT_HELD = 4;    // the save stands in a place this game does not hold
