// Constants of step 4: the hold (supplies, pods, the satchel), the slabs and what lies under them, what is left to take in sight, and the codes of the checks, events and messages they make.
// Plain numbers only, so each line has a C twin (#define or enum). The numbers are the reference's (tuning.mjs CAP, habits.mjs SATCHEL and STACK, map-rules.mjs TIER).

// The place's second feature kind: the slab (the reference's feat 's'). What lies under it is a code.
export const FEAT_SLAB = 2;
export const UNDER_NONE = 0;
export const UNDER_POD = 1;     // a pod, shown on the slab's old tile when it is first pushed
export const UNDER_MAT = 2;     // 2 Essence
export const UNDER_FIND = 3;    // 1 Data

// The hold: three supplies capped at 20 each, the pods in the case (2 on tier 1), and the satchel's places for samples (8 places, each a stack of up to 9).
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
export const ITEM_NONE = 0;
export const ITEM_TUFT = 1;
export const ITEM_WHISKER = 2;
export const ITEM_CLAW = 3;
export const ITEM_COUNT = 4;

// A pod lies on the ground of a place or rides in the case. The ground of the place gives its shell (the reference's POD_SHELL); how it came is a code.
export const GROUND_MEADOW = 0;
export const GROUND_POND = 1;
export const GROUND_ROCK = 2;
export const GROUND_WOOD = 3;
export const GROUND_CAVE = 4;
export const HOW_GROUND = 0;
export const HOW_SLAB = 1;
export const WORLD_POD_MAX = 4;

// The tile kinds a slab is never pushed onto (the reference's NOSTAND: a step, a stair, an apron, a wade, loose scree, an earth bank), one entry a tile kind of baked/walk.json.
export const NOSTAND = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1];

// What the check button does in front of a slab, a pod, or the old tile of a pushed slab with something left on it.
export const CHECK_PUSH = 100;        // "Push the slab"
export const CHECK_TAKE_MAT = 101;    // "Pick up the Essence": what did not fit when the slab was pushed
export const CHECK_TAKE_FIND = 102;   // "Pick up the find"
export const CHECK_POD = 103;         // "Take the pod"

// Events and messages (100 and up: the other steps number theirs below it).
export const EV_PUSHED = 100;         // a = the slab's place in the list, b = what lay under it
export const EV_TOOK_POD = 101;       // a = the pod's ground
export const EV_TOOK_LEFT = 102;      // a = the supply, b = how much
export const MSG_BLOCK_SLAB = 100;
export const MSG_BLOCK_POD = 101;
export const MSG_SLAB_BUDGE = 102;
export const MSG_PUSH_POD = 103;
export const MSG_PUSH_MAT = 104;      // a = Essence taken
export const MSG_PUSH_FIND = 105;     // a = Data taken
export const MSG_FULL = 106;          // a = the supply that is full (MAT_*)
export const MSG_TOOK_POD = 108;
export const MSG_CALL_LEFT = 107;     // the Call's list of what is in sight: see rules/left.mjs for how a and b carry the ways and the counts

// What is "left to take in sight" is counted by kind, in the order the reference lists them (LEFT_WORDS).
export const LEFT_POD = 0;
export const LEFT_SLAB = 1;          // what did not fit under a pushed slab, still on its old tile
export const LEFT_FRUIT = 2;
export const LEFT_SLAB_NEW = 3;      // a slab not yet pushed: the Call lists it, the bottom line does not count it
export const LEFT_KINDS = 4;
export const LEFT_BAR_KINDS = 3;     // the kinds the bottom line counts

// The slab is a 32 x 32 picture standing on its tile's foot (centred, bottom on the tile's bottom); the pod lies 8 px in from its tile's corner. Both sort among the props by their tile's top.
export const SLAB_W = 32;
export const SLAB_H = 32;
export const POD_DX = 8;
export const POD_DY = 8;
export const POD_SORT = 1;
export const SLAB_SORT = 1;
export const ACT_CASE = 30;      // open or shut the Case (the Cargo screen)
export const POD_SHELL_COUNT = 5;
export const COLOUR_CREAM = 43;   // the reference's own cream, palette number 43: the dots round a pod a Call showed
