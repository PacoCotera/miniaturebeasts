// The stone family's set pieces (the reference's lay.feats kinds k, u and q, and the cave's g, d and n): their kinds in the level's lists,
// and the sizes of what a place and a save keep of them. Plain numbers only, so each line has a C twin (#define or enum). FEAT_BUSH is in
// data/walk.mjs and FEAT_SLAB in data/hold.mjs; the numbers go on from there.

export const FEAT_STONE = 3;     // a stone ('k'): its storm charge as made, feat_ch
export const FEAT_CUP = 4;       // a dew cup ('u'): feat_full and feat_hollow as made
// a strike mark ('q'): the baked one carries its age (feat_age) and glass (feat_glass); a fresh one has feat_fresh, its place in
// the place's fresh list + 1
export const FEAT_MARK = 5;
// The three pieces of the cave family, each its own kind (the reference's lay.feats 'g', 'd' and 'n'); only their tile is known, so the
// walk refuses them as it did when the pieces were a loose list.
export const FEAT_BURROW = 6;    // 'g': the gate's burrow (one in the gate's place, top edge), dug open or shut
export const FEAT_CRACK = 7;     // 'd': the crack of the deep place (one, on the swimmer's island), glinting once seen
export const FEAT_HOLE = 8;      // 'n': a hole of a cave's floor, where a Tuikis dives and hides (nearestHole, index.html :3606)

// Is the kind one of the cave family, whichever of the three? The readers that mean "a cave piece" ask this, never a range.
export function feat_is_cave(kind) {
  return kind === FEAT_BURROW || kind === FEAT_CRACK || kind === FEAT_HOLE;
}

// The most pieces a place's list holds: 11 is the most any fit of any place of the 48 seeds holds together with its strike marks
// (tools/count-pieces.mjs), and PIECE_FRESH_MAX is the room for the fresh marks a storm adds. data/walk.mjs FEAT_MAX is their sum.
export const PIECE_BAKED_MAX = 11;
export const PIECE_FRESH_MAX = 5;
export const PIECE_TUFT_MAX = 8;     // the tufts lying in a place (the reference's live.tf)
// the stones of one place warm this turn: the reference's WARM_MAX (tuning.mjs) is 8 for the whole expedition
export const WARM_PLACE_MAX = 8;

// What a save keeps (store/save/record.mjs): the state entries of the places' pieces by cell, kind and number, the tufts, and the warm
// stones of the expedition (cell and number).
export const PIECE_SAVE_MAX = 512;
export const FRESH_SAVE_MAX = 128;   // fresh strike marks the places keep, all together (a place holds PIECE_FRESH_MAX)
export const TUFT_SAVE_MAX = 64;
export const WARM_MAX = 16;          // pairs of cell and number in the save (the reference holds 6 to 8)

// The kind letter of an entry of the save (the first letter of the reference's feature id): k a stone, u a cup, m a baked
// mark, s a fresh one ('sf12').
export const PK_STONE = 107;
export const PK_CUP = 117;
export const PK_MARK = 109;
export const PK_FRESH = 115;

// The pieces art's pack (baked/pack/pieces.pack), 23 pictures, four tables, then her three prints and the cassette.
// A stone's body is plain, charged (a
// pair), warm (a pair) and still: the two small stones have all of them, the tall one has no still.
export const PIECES_ENTRY_SMALL = 0;       // plain, charged 1 and 2, warm 1 and 2, still
export const PIECES_ENTRY_SMALL_B = 6;     // plain, charged 1 and 2, warm 1 and 2, still
export const PIECES_ENTRY_TALL = 12;       // plain, charged 1 and 2, warm 1 and 2
export const PIECES_ENTRY_SHADOW = 17;
export const PIECES_ENTRY_CUP_FULL = 18;
export const PIECES_ENTRY_CUP_EMPTY = 19;
export const PIECES_ENTRY_MARK_READ = 20;
export const PIECES_ENTRY_MARK_UNREAD = 21;   // a pair
export const PIECES_ENTRY_SHARD = 23;
export const PIECES_ENTRY_TUFT = 24;
export const PIECES_ENTRY_BLEND = 25;      // the shadow's four tables: day strength 1, day 2, night 1, night 2
export const PIECES_ENTRY_PAWS = 29;       // her prints on a tile: fresh, older, faint
export const PIECES_ENTRY_CASSETTE = 32;   // a cassette lying on the ground, 32 x 32 on its tile
export const PIECES_ENTRY_CASSETTE_RARE = 33;   // the realm's rare cassette on the ground, 32 x 32
// The Rupar's dug way through a step face: 143 x 189, its left 24 px left of the cut's left column.
export const PIECES_ENTRY_DUG_WAY = 34;
// The open way up in a wall: 143 x 189 as the dug way is (its left 24 px left of the gap's left column), by day and at night.
export const PIECES_ENTRY_WAY_UP = 35;
export const PIECES_ENTRY_WAY_UP_NIGHT = 36;
// The grass clump drawn over a Wickle who keeps still in tall grass: 24 x 12, in the land's two grass colours (render/pieces.mjs).
export const PIECES_ENTRY_GRASS_CLUMP = 37;
// The slab's own ground shadow, 32 x 8, two strengths, laid through the stones' shadow tables (its offset is from its tile's corner).
export const PIECES_ENTRY_SLAB_SHADOW = 38;
// The reed fringe drawn over him and her while she hides him: 48 x 10 (one tile wide), its last row the foot line, in palette numbers
// (render/reeds-clear.mjs). The main tuft stands at columns 17 to 30, a small tuft each side.
export const PIECES_ENTRY_REED_FRINGE = 39;
// The two-rock stone's own ground shadow, 48 x 10, two strengths (owner note 235): the single stone keeps PIECES_ENTRY_SHADOW.
export const PIECES_ENTRY_SHADOW_B = 40;
export const PIECES_ENTRIES = 41;

// The open way up's own steps by light (pairs: the day picture's palette number, the number it takes before the light's table is laid over
// the ground), art's signed list of 2026-12-22: the afternoon's and the dusk's greys, and in rain the wet earth of
// the way and the stone's own green. At night the way has a picture of its own.
export const WAY_UP_AFTERNOON = [116, 65, 50, 147, 150, 147];
export const WAY_UP_DUSK = [50, 151];
export const WAY_UP_RAIN = [116, 209, 207, 122];

// A turn kept in the place's record that has not happened: a stone never drawn, a ring never seen, a mark never read.
export const TURN_NONE = -1;
export const STRIKE_FADE = 12;    // world turns a mark stays on the land (the reference's STRIKE_FADE)
