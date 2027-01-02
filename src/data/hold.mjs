// Constants of the hold (supplies, pods, the satchel), the slabs and what lies under them, what is left to take in sight, and the codes of
// the checks, events and messages they make. Plain numbers only, so each line has a C twin (#define or enum). The numbers are the
// reference's (tuning.mjs CAP, habits.mjs SATCHEL and STACK, map-rules.mjs TIER).

// The place's second feature kind: the slab (the reference's feat 's'). What lies under it is a code.
export const FEAT_SLAB = 2;
export const UNDER_NONE = 0;
export const UNDER_POD = 1;     // a pod, shown on the slab's old tile when it is first pushed
export const UNDER_MAT = 2;     // 2 Essence
export const UNDER_FIND = 3;    // 1 Data

// The hold: three supplies capped at 20 each, the pods in the case (2 on tier 1), and the satchel's places for samples (8 places, each
// a stack of up to 9).
export const CAP = 20;
export const MAT_E = 0;         // Energy
export const MAT_D = 1;         // Data
export const MAT_S = 2;         // Essence
export const MAT_COUNT = 3;
export const POD_MAX = 3;       // the most a tier holds (tier 2: 3)
export const HOLD_PODS = 2;     // tier 1
export const SATCHEL = 8;
export const STACK = 9;
export const SAMPLE_MAX = 72;   // SATCHEL * STACK
export const ITEM_TUFT = 1;
export const ITEM_WHISKER = 2;
export const ITEM_CLAW = 3;
export const ITEM_FEATHER = 4;   // a Peplos's downy feather: her own item (the tuft's code is the Tuikis's fleck)
export const ITEM_COUNT = 7;   // the nouns (habit.mjs item_noun), not only the item codes: ITEM_SCALE, ITEM_FLEECE and ITEM_COAT are nouns

// A pod lies on the ground of a place or rides in the case. The ground of the place gives its shell (the reference's POD_SHELL);
// how it came is a code.
export const GROUND_MEADOW = 0;
export const GROUND_POND = 1;
export const GROUND_ROCK = 2;
export const GROUND_WOOD = 3;
export const GROUND_CAVE = 4;
export const HOW_GROUND = 0;
export const HOW_SLAB = 1;
export const WORLD_POD_MAX = 4;
// Fruit lying on the ground of one place: the 83 saves hold at most 2 in a place; the hand takes one fruit and a bush bears once a day, so
// 8 leaves room and a put-down with no room is not offered.
export const FRUIT_PLACE_MAX = 8;

// A pod's id, as the reference spells it, is made of a kind and two numbers (state/hold.mjs keeps the three; data/pod-id.mjs spells them):
// a slab's `s:<cell>:s<feature>`, her night pod's `n<her id>`, a pod of the region `p<n>`, one laid back on the ground `b<n>` and one the
// Station returned `r<n>`. The kind is how the id is made, not how the pod came (HOW_*): a night pod set down again is still `n<her id>`.
export const IDK_SLAB = 0;
export const IDK_NIGHT = 1;
export const IDK_GROUND = 2;
export const IDK_LAID = 3;
export const IDK_RETURNED = 4;
export const IDK_MEAL = 5;   // her pod after a meal and a nap (rules/moment.mjs): `m<her id>:<expedition>`
export const POD_ID_MAX = 16;   // the longest spelling: `s:` + a cell of up to three digits + `:s` + a feature number of up to three
// a pod's genome seed before it is taken (fixed at the take, as the reference's takePod); a hash that lands on 0 is
// fixed again at the next take
export const GS_NONE = 0;
export const LAND_MEADOWS = 12;   // the Meadows' slot in the atlas: the land of every row written before format 51
export const NO_CELL = -1;      // the place a pod was taken in, when the record does not know
// a pod's part of day and place word (`got.part`, `got.place`) when the record does not know them: a pod of a
// save from before they were kept
export const GOT_NONE = 255;
export const POD_DV = 2;       // the version of a pod's genome the reference writes at every take (`dv: 2`); the Station reads it

// A sample's habit, by its item: the word the reference hashes into the sample's id (habits.mjs SAMPLE: a whisker is the calm habit's, a
// claw the sleep habit's; a tuft is the shake habit's, which leaves none yet).
export const ITEM_HABIT_WORD = ['', 'shake', 'calm', 'sleep', 'dew-find'];
// The same for an Untuva's keepsake: her whisker is her habit's, and the Station's own key for it is her 'sniff' (her frame's habits are
// sniff, puff and sleep-curled), never the Loika's 'calm'.
export const ITEM_HABIT_WORD_UNTUVA = ['', '', 'sniff', ''];
// A Tuikis's keepsake is the one ITEM_TUFT code, which says this to the Station: her glow's own key, the noun and the chapter of her tail.
export const SAMPLE_WORDS_TUIKIS = { habit: 'glow', item: 'fleck', chapter: 'legs-tail' };
// A Wickle's keepsake is the same code: her gaze's own key (her frame's 'look-up'), a tuft of her plume (her tail).
export const SAMPLE_WORDS_WICKLE = { habit: 'look-up', item: 'tuft', chapter: 'legs-tail' };
// A Rupar's keepsake is the same ITEM_CLAW code as a Loika's: her bank habit's own key for the Station, never the Loika's 'sleep'.
export const SAMPLE_WORDS_RUPAR = { habit: 'bank-dig', item: 'claw', chapter: 'legs-tail' };
// Her dig's keepsake is the ITEM_CLAW code (the field is full): a Tuikis's claw is her shed scale, the Station's own key for it her 'dig'.
export const SAMPLE_WORDS_TUIKIS_SCALE = { habit: 'dig', item: 'scale', chapter: 'legs-tail' };
// A Tuliko's keepsake is the claw code too (the field is full): the Station's own key for her airing and the shed scale, her coat's.
export const SAMPLE_WORDS_TULIKO = { habit: 'coin-ruffle', item: 'scale', chapter: 'coat' };
// The noun row of a Tuikis's or a Tuliko's claw-coded keepsake in WORD_LOG_ITEM, WORD_HER_SAMPLE, WORD_NOTE_SAMPLE (habit.mjs item_noun).
export const ITEM_SCALE = 5;
// The noun row of an Azkon's tuft (her standing firm's keepsake): a tuft of her coat, a stack of its own (habit.mjs item_noun).
export const ITEM_COAT = 7;
// An Azkon's keepsake is the tuft code too: the Station's own key for her standing firm (her frame's 'stand-broad'), the tuft of her coat.
export const SAMPLE_WORDS_AZKON = { habit: 'stand-broad', item: 'tuft', chapter: 'coat' };

// The tile kinds a slab is never pushed onto (the reference's NOSTAND: a step, a stair, an apron, a wade, loose scree, an earth bank), one
// entry a tile kind of the walk table (baked/pack/tiles.pack).
export const NOSTAND = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1];

// What is "left to take in sight" is counted by kind, in the order the reference lists them (LEFT_WORDS: pod, charge, warm, dew, tuft,
// strike, slab, fruit, slabU). The Call's list and the bottom line's nearest go by this order.
export const LEFT_POD = 0;
export const LEFT_CHARGE = 1;        // a stone with a storm charge left
export const LEFT_WARM = 2;          // a stone the sun has warmed this turn
export const LEFT_DEW = 3;           // a full dew cup
export const LEFT_TUFT = 4;          // a tuft a Loika left
export const LEFT_STRIKE = 5;        // a strike mark that can be read now
export const LEFT_SLAB = 6;          // what did not fit under a pushed slab, still on its old tile
export const LEFT_FRUIT = 7;
export const LEFT_SLAB_NEW = 8;      // a slab not yet pushed: the Call lists it, the bottom line does not count it
export const LEFT_KINDS = 9;
// How the Call's message carries the list in its two numbers (32 bits each in a C port): the ways are a digit of base LEFT_WAY_BASE a kind
// (WAY_CLOSE and the eight compass words), kind 0 the lowest, in msg_a with the explored flag as its lowest bit above (a = ways * 2 +
// walked); the counts are a digit a kind in msg_b, base LEFT_COUNT_BASE[kind], so a kind is told at most one less than its base (the four
// older kinds at most 15, the five of the stone family at most 7). The bases multiply to 2 ** 31.
export const LEFT_WAY_BASE = 9;
export const LEFT_COUNT_BASE = [16, 8, 8, 8, 8, 8, 16, 16, 16];
export const LEFT_BAR_KINDS = 8;    // the kinds the bottom line counts: all but the slab not yet pushed (the reference's barItems)

// The slab is a 32 x 32 picture standing on its tile's foot (centred, bottom on the tile's bottom); the pod lies 8 px in from its tile's
// corner. Both sort among the props by their tile's top.
export const SLAB_W = 32;
export const SLAB_H = 32;
export const POD_DX = 8;
export const POD_DY = 8;
export const SLAB_SORT = 1;
export const SHELL_AMBER = 5;   // the shells no ground has: a Peplos's, a Wickle's, a Tuliko's
export const SHELL_CORAL = 6;
export const SHELL_SAGE = 7;
export const POD_SHELL_COUNT = 8;
// A sleeper's pod wears her kind's shell, whatever ground it lies on: the shell number (a GROUND_* or a SHELL_*) of each kind, -1 for a
// kind with none yet (its pod keeps the ground's shell). Loika, Tuikis, Untuva, Azkon, Rupar, Peplos, Wickle, Tuliko.
export const POD_SHELL_OF_KIND = Int8Array.from([
  GROUND_MEADOW, GROUND_WOOD, GROUND_CAVE, -1, -1, -1, GROUND_POND, GROUND_ROCK, -1, -1, -1, SHELL_AMBER, -1, -1, -1, -1,
  SHELL_CORAL, -1, -1, SHELL_SAGE,
]);
// The hold art's pack (baked/pack/hold.pack): the slab; then for each shell s in 0 .. POD_SHELL_COUNT (the last is the default) the pod
// at 1x and at 2x; the sealed crate's lid and icon; the field menu's send and cargo icons and the Log's.
export const HOLD_ENTRY_SLAB = 0;
export const HOLD_ENTRY_POD = 1;           // shell s: 1x at HOLD_ENTRY_POD + 2 * s, 2x after it
export const HOLD_ENTRY_CRATE_LID = 19;
export const HOLD_ENTRY_CRATE_ICON = 20;
export const HOLD_ENTRY_ICON_SEND = 21;
export const HOLD_ENTRY_ICON_CARGO = 22;
export const HOLD_ENTRY_ICON_LOG = 23;
export const HOLD_ENTRIES = 24;
export const COLOUR_CREAM = 43;   // the reference's own cream, palette number 43: the dots round a pod a Call showed

// What the Case's check button is on a cradle holding a pod (rules/pods.mjs pods_put_check): PUT_OK when it can be put down on the
// ground in front of him, PUT_BESIDE on the nearest free tile around him, PUT_NO_ROOM when he is in a field and no tile near him
// takes one, PUT_NONE where there is no field (Station, map).
export const PUT_NONE = 0;
export const PUT_OK = 1;
export const PUT_NO_ROOM = 2;
export const PUT_BESIDE = 3;   // it can be put down, but on a tile near him, not the one in front
// MSG_SWAPPED's b for a plain pod put down: a pod's who code is a name (16 bits) and a kind above it
// The swap question's row pictures stand among the screen's card pieces: shell s at POD_ICON + s (after the map's MAPPIECE_* codes).
export const POD_ICON = 100;
export const SWAP_PLAIN = 1 << 24;
export const SWAP_SHELL = 1 << 25;   // the status record's swap row: its shell times this above the who code (or SWAP_PLAIN)
