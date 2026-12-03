// The stone family's set pieces (the reference's lay.feats kinds k, u and q, and the cave's g, d and n): their kinds in the level's lists, and the sizes of what a place and a save keep of them.
// Plain numbers only, so each line has a C twin (#define or enum). FEAT_BUSH is in data/walk.mjs and FEAT_SLAB in data/hold.mjs; the numbers go on from there.

export const FEAT_STONE = 3;     // a stone ('k'): its storm charge as made, feat_ch
export const FEAT_CUP = 4;       // a dew cup ('u'): feat_full and feat_hollow as made
export const FEAT_MARK = 5;      // a strike mark ('q'): the baked one carries its age (feat_age) and glass (feat_glass); a fresh one has feat_fresh, its place in the place's fresh list + 1
export const FEAT_CAVE = 6;      // what the cave holds ('g', 'd', 'n'): only its tile is known, so the walk refuses it as it did when the pieces were a loose list

// The most pieces a place's list holds: 11 is the most any fit of any place of the 48 seeds holds together with its strike marks (tools/count-pieces.mjs), and PIECE_FRESH_MAX is the room for the fresh marks
// a storm adds. data/walk.mjs FEAT_MAX is their sum.
export const PIECE_BAKED_MAX = 11;
export const PIECE_FRESH_MAX = 5;
export const PIECE_TUFT_MAX = 8;     // the tufts lying in a place (the reference's live.tf)
export const WARM_PLACE_MAX = 8;     // the stones of one place warm this turn: the reference's WARM_MAX (tuning.mjs) is 8 for the whole expedition

// What a save keeps (store/save/record.mjs): the state entries of the places' pieces by cell, kind and number, the tufts, and the warm stones of the expedition (cell and number).
export const PIECE_SAVE_MAX = 512;
export const FRESH_SAVE_MAX = 128;   // fresh strike marks the places keep, all together (a place holds PIECE_FRESH_MAX)
export const TUFT_SAVE_MAX = 64;
export const WARM_MAX = 16;          // pairs of cell and number in the save (the reference holds 6 to 8)

// The kind letter of an entry of the save (the first letter of the reference's feature id): k a stone, u a cup, m a baked mark, s a fresh one ('sf12').
export const PK_STONE = 107;
export const PK_CUP = 117;
export const PK_MARK = 109;
export const PK_FRESH = 115;

// The pieces art's pack (baked/pack/pieces.pack), 23 pictures then four tables. A stone's body is plain, charged (a pair), warm (a pair)
// and still: the small stone a and the tall one have a charged pair, the small stone b has not (it shows a's), the tall one no still.
export const PIECES_ENTRY_SMALL = 0;       // plain, charged 1 and 2, warm 1 and 2, still
export const PIECES_ENTRY_SMALL_B = 6;     // plain, warm 1 and 2, still
export const PIECES_ENTRY_TALL = 10;       // plain, charged 1 and 2, warm 1 and 2
export const PIECES_ENTRY_SHADOW = 15;
export const PIECES_ENTRY_CUP_FULL = 16;
export const PIECES_ENTRY_CUP_EMPTY = 17;
export const PIECES_ENTRY_MARK_READ = 18;
export const PIECES_ENTRY_MARK_UNREAD = 19;   // a pair
export const PIECES_ENTRY_SHARD = 21;
export const PIECES_ENTRY_TUFT = 22;
export const PIECES_ENTRY_BLEND = 23;      // the shadow's four tables: day strength 1, day 2, night 1, night 2
export const PIECES_ENTRIES = 27;

// A turn kept in the place's record that has not happened: a stone never drawn, a ring never seen, a mark never read.
export const TURN_NONE = -1;
export const STRIKE_FADE = 12;    // world turns a mark stays on the land (the reference's STRIKE_FADE)
