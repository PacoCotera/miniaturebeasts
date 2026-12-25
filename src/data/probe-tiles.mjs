// The Probe's sign tiles: the words as the reference writes them (its TILES table, commit f901589). Written by parity/bake-probe-words.mjs;
// never edited by hand. A tile's name is the heading and the bottom line's first form, the short form its second.
export const TILE_COUNT = 46;
// The reference's tiles come first, with pictures in the Probe's pack; the rest are the rewrite's, composed from the map's pieces.
export const TILE_REF_COUNT = 36;
export const TILE_TRACKS = 0;
export const TILE_BEAT = 1;
export const TILE_STRIKE = 2;
export const TILE_BOLT = 3;
export const TILE_HOLLOW = 4;
export const TILE_STORM = 5;
export const TILE_PIN = 6;
export const TILE_BEACON = 7;
export const TILE_FLAG = 8;
export const TILE_SKULL = 9;
export const TILE_GATE = 10;
export const TILE_FOGBANK = 11;
export const TILE_POD = 12;
export const TILE_RING = 13;
export const TILE_TRAIL = 14;
export const TILE_WPOD = 15;
export const TILE_TAB = 16;
export const TILE_STONE = 17;
export const TILE_WARM = 18;
export const TILE_CHARGED = 19;
export const TILE_WARNED = 20;
export const TILE_CALL = 21;
export const TILE_SHIELD = 22;
export const TILE_SHELTER = 23;
export const TILE_FULL = 24;
export const TILE_BANK = 25;
export const TILE_FRUIT = 26;
export const TILE_BUBN = 27;
export const TILE_BUBQ = 28;
export const TILE_BUBF = 29;
export const TILE_BUBS = 30;
export const TILE_TUFT = 31;
export const TILE_PRESS = 32;
export const TILE_DEW = 33;
export const TILE_UNTUVA = 34;
export const TILE_PARTNER = 35;
export const TILE_LANDMARK = 36;
export const TILE_LANDMARKQ = 37;
export const TILE_BED = 38;
export const TILE_KEEPS = 39;
export const TILE_SEEN = 40;
export const TILE_DOTS = 41;
export const TILE_WAY = 42;
export const TILE_TARGET = 43;
export const TILE_REACH = 44;
export const TILE_CURSOR = 45;
export const TILE_ID = [
  "tracks", "beat", "strike", "bolt", "hollow", "storm", "pin", "beacon", "flag", "skull", "gate", "fogbank", "pod", "ring", "trail",
  "wpod", "tab", "stone", "warm", "charged", "warned", "call", "shield", "shelter", "full", "bank", "fruit", "bubN", "bubQ", "bubF",
  "bubS", "tuft", "press", "dew", "untuva", "partner", "landmark", "landmarkq", "bed", "keeps", "seen", "dots", "way", "target", "reach",
  "cursor",
];
export const TILE_NAME = [
  "Tracks · creatures here",
  "Slow beat · often a pod",
  "Strike mark · Data",
  "Bolt · a charged stone",
  "Hollow bolt · warm stone",
  "Storm · seek shelter",
  "Pin · your mark",
  "Beacon · light it to see",
  "Flag · your start",
  "Skull · lost pods lie here",
  "Gate · partner or tier 2",
  "Fog bank · calm inside",
  "Pod · found, not taken",
  "Ring · how far your steps carry",
  "Line · trail or stream",
  "Pod in water · take it",
  "Gold tab · nearest find",
  "Stone · storms charge it",
  "Warm stone · Energy",
  "Charged stone · Energy",
  "Warned · lightning next",
  "Call · hold to look around",
  "Shield · each plate a hit",
  "Shelter · never trees",
  "Full hold · you choose",
  "Crate · end to seal finds",
  "Fruit · feed or press",
  "Noticed · stop or it runs",
  "Curious · it comes",
  "Wants fruit · put it down",
  "Settling · keep still",
  "Tuft · a little Essence",
  "Pressed fruit · Essence",
  "Dew · refills the cups",
  "Fed · she curls into a pod",
  "Partner · calms them",
  "Landmark · a named place",
  "Landmark ? · not found yet",
  "Bed · she sleeps here",
  "Dotted ring · she keeps here",
  "Last seen · she stood here",
  "Dots · the way you walked",
  "Way · to your target",
  "Target · the place you chose",
  "Reach · how far you can go",
  "Cursor · where you look",
];
export const TILE_SHORT = [
  "Tracks",
  "Slow beat",
  "Strike mark",
  "Bolt",
  "Hollow bolt",
  "Storm",
  "Pin",
  "Beacon",
  "Flag",
  "Skull",
  "Gate",
  "Fog bank",
  "Pod",
  "Ring",
  "Trail",
  "Pod in water",
  "Gold tab",
  "Stone",
  "Warm stone",
  "Charged stone",
  "Warned",
  "Call",
  "Shield",
  "Shelter",
  "Full hold",
  "Crate",
  "Fruit",
  "Noticed",
  "Curious",
  "Wants fruit",
  "Settling",
  "Tuft",
  "Pressed fruit",
  "Dew",
  "Fed creature",
  "Partner calm",
  "Landmark",
  "Landmark ?",
  "Bed",
  "Dotted ring",
  "Last seen",
  "Dots",
  "Way",
  "Target",
  "Reach",
  "Cursor",
];
// The pieces of baked/probe-art.json in order: a picture for each tile, her cut on her page, the six pictures of the part of day
// (dawn first), the ground tile and the three free places.
export const PIECE_HER = 36;
export const PIECE_DAY = 37;
export const PIECE_BG = 43;          // the view's ground tile, 64 x 64
export const PIECE_SLOT = 44;        // the three free places of the hold, on that ground
export const PIECE_ENERGY = 47;      // the Energy icon with the ground behind it, 16 x 16
export const PIECE_KEEPS = 48;        // the dotted ring's tile: the map's ground with the ring on it, 40 x 40
export const PIECE_COUNT = 49;
export const PIECE_NAME = [
  "tile_tracks", "tile_beat", "tile_strike", "tile_bolt", "tile_hollow", "tile_storm", "tile_pin", "tile_beacon", "tile_flag",
  "tile_skull", "tile_gate", "tile_fogbank", "tile_pod", "tile_ring", "tile_trail", "tile_wpod", "tile_tab", "tile_stone", "tile_warm",
  "tile_charged", "tile_warned", "tile_call", "tile_shield", "tile_shelter", "tile_full", "tile_bank", "tile_fruit", "tile_bubN",
  "tile_bubQ", "tile_bubF", "tile_bubS", "tile_tuft", "tile_press", "tile_dew", "tile_untuva", "tile_partner", "her", "day_dawn",
  "day_morning", "day_midday", "day_afternoon", "day_dusk", "day_night", "bg", "slot_0", "slot_1", "slot_2", "energy", "tile_keeps",
];
// The Fed tile's short form once the Station has identified an Untuva (kind 2), else its own (the plain one).
export const WORD_FED_KNOWN = "Fed Untuva";
export const SPECIES_COUNT = 20;
