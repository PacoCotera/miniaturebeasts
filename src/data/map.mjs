// What the map screen draws, in its own numbers (docs/map.md). The marks are the pixel desk's signed pieces, in assets/mapmarks/ and
// made into baked/pack/mapmarks.pack by tools/art-pack.mjs; a step of the map adds a mark here when it draws one.
import {
  TILE_DOTS, TILE_SKULL, TILE_BEAT, TILE_BOLT, TILE_PIN, TILE_FLAG, TILE_LANDMARKQ, TILE_LANDMARK, TILE_POD, TILE_SEEN, TILE_KEEPS,
  TILE_BED, TILE_TRACKS, TILE_WAY, TILE_TARGET, TILE_REACH, TILE_CURSOR, TILE_STORM, TILE_FOGBANK, TILE_CHARGED, TILE_WARM,
  TILE_DEW, TILE_TUFT, TILE_FRUIT, TILE_STRIKE,
} from './probe-tiles.mjs';
export const MAPPIECE_FLAG_20 = 0;           // the pieces, by code: the entry of each in the pack (store/mapart.mjs)
export const MAPPIECE_LANDMARK_Q_20 = 1;
export const MAPPIECE_LANDMARK_Q_40 = 2;
export const MAPPIECE_LANDMARK_FOUND_20 = 3;
export const MAPPIECE_LANDMARK_FOUND_40 = 4;
export const MAPPIECE_GATE_20 = 5;
export const MAPPIECE_GATE_40 = 6;
export const MAPPIECE_POD_20 = 7;
export const MAPPIECE_SKULL_20 = 8;
export const MAPPIECE_ARROW_E_20 = 9;        // the storm's heading in the bolt's yellow, a tail on the left, the point to the right
export const MAPPIECE_ARROW_W_20 = 10;       // the same turned, the tail on the right
export const MAPPIECE_LOIKA_SEEN_20 = 11;    // a Loika last seen today, on her tile
export const MAPPIECE_LOIKA_SEEN_40 = 12;
export const MAPPIECE_TRODDEN_20 = 13;       // a dot of the trodden line
export const MAPPIECE_TRODDEN_40 = 14;
export const MAPPIECE_BED_20 = 15;          // a fed Loika's bed (her straw nest seen from above)
export const MAPPIECE_BED_40 = 16;
export const MAPPIECE_CORNER_20 = 17;      // the target's four corner marks: top left, top right, bottom left, bottom right
export const MAPPIECE_DOT_WAY_20 = 21;      // a dot of the way to the target
export const MAPPIECE_WAY_ARROW_20 = 22;    // the way's arrows, eight, clockwise from north (the WAY_* codes, less "close by")
export const MAPPIECE_CORNER_40 = 30;       // the same set at the close size, which draws no way yet
export const MAPPIECE_DOT_WAY_40 = 34;
export const MAPPIECE_WAY_ARROW_40 = 35;
export const MAPPIECE_KEEPS_20 = 43;        // where a named Loika keeps by day: a ring of dots on the haunt's tile
export const MAPPIECE_KEEPS_40 = 44;
export const MAPPIECE_BED_PIP_6 = 45;       // her bed at the whole land, standing in the place's mark row in place of the bed piece
export const MAPPIECE_BEAT_20 = 46;        // a pod not found yet, the slow beat (the pixel desk's sign_beat, signed)
export const MAPPIECE_BEAT_40 = 47;
export const MAPPIECE_BOLT_20 = 48;        // a stone holding a storm charge (sign_bolt, signed)
export const MAPPIECE_BOLT_40 = 49;
export const MAPPIECE_MARK_20 = 50;        // his own marks, a 20 and a 40 px piece of each shape in the order of the MARK_* codes
export const MAPPIECE_MARK_40 = 51;         // the first of them; the next shape's pair is two on
export const MAPPIECE_NONE = -1;            // a mark with no piece at a size
export const MAPPIECE_KIND_MINI = -2;        // a mark whose picture is its kind's mini in the creature pack, not a piece of this file
export const MAPPIECES = 58;
export const MAPPIECE_NAME = [               // the piece's name in the parity scripts, by code
  'flag_20', 'landmark_q_20', 'landmark_q_40', 'landmark_found_20', 'landmark_found_40', 'gate_20', 'gate_40', 'pod_20', 'skull_20',
  'arrow_storm_E_20', 'arrow_storm_W_20', 'loika_seen_20', 'loika_seen_40', 'trodden_20', 'trodden_40',
  'bed_quiet_20', 'bed_quiet_40',
  'corner_tl_20', 'corner_tr_20', 'corner_bl_20', 'corner_br_20', 'dot_way_20',
  'arrow_n_20', 'arrow_ne_20', 'arrow_e_20', 'arrow_se_20', 'arrow_s_20', 'arrow_sw_20', 'arrow_w_20', 'arrow_nw_20',
  'corner_tl_40', 'corner_tr_40', 'corner_bl_40', 'corner_br_40', 'dot_way_40',
  'arrow_n_40', 'arrow_ne_40', 'arrow_e_40', 'arrow_se_40', 'arrow_s_40', 'arrow_sw_40', 'arrow_w_40', 'arrow_nw_40',
  'keeps_20', 'keeps_40', 'bed_pip_6', 'beat_20', 'beat_40', 'bolt_20', 'bolt_40',
  'mark_disc_20', 'mark_disc_40', 'mark_square_20', 'mark_square_40', 'mark_triangle_20', 'mark_triangle_40', 'mark_cross_20',
  'mark_cross_40',
];
export const MAPPLATE_LIFT = 14;              // look around: a landmark's plate rests this far above the top of the tile above its tile
export const PEEK_LANDMARK_NEAR = 2;          // look around names a found landmark on his tile or this many tiles from it
export const MAPMARK_CLEAR = 256;            // a clear pixel of a mark, as the other art files mark it

// What lies in the cell the Probe faces on the reach view, for the bottom line's "Ahead" words (rules/map-ahead.mjs).
export const AHEAD_NONE = 0;    // off the land, or a cell no word is built for
export const AHEAD_LAND = 1;    // a cell the map shows: its land's word
export const AHEAD_FOG = 2;     // a cell in reach the map does not show yet
export const AHEAD_RANGE = 3;   // a cell past the Probe's reach
export const AHEAD_SHORE = 4;        // the realm's border ring, or the edge of the land with no land beyond it
export const AHEAD_HIGH_CLIFFS = 5;  // the edge of the land, where his own place is a cliff
export const AHEAD_MORE_LAND = 6;    // the edge of the land with a region beyond it
export const AHEAD_FAR_LAND = 7;     // the edge of the land with the land beyond it in hand (status.ahead_slot: its slot in the atlas)

// The side he faces, for the "Ahead" words: open, a cliff the grids do not cross, or one of the two kinds of gate a side's code names.
export const SIDE_OPEN = 0;
export const SIDE_CLIFF = 1;
export const SIDE_SCREE = 2;
export const SIDE_BANK = 3;
// The manifest's side codes the reach view reads (docs/place-format.md, the table of `sides` codes).
export const SIDE_CODE_SCREE = 7;
export const SIDE_CODE_BANK = 8;
// data/land-beside.mjs holds, for a side of the Meadows: no land, a land not baked, or (from LAND_BAKED) a baked land and its slot.
export const LAND_NONE = 0;
export const LAND_UNBAKED = 1;
export const LAND_BAKED = 2;
// the realm's atlas is ATLAS_W lands across and down; a land's slot is across + ATLAS_W * down (the Meadows': data/hold.mjs LAND_MEADOWS)
export const ATLAS_W = 5;

// What the Probe's sweep reads in a place besides its tracks, a bit each, as the game keeps it (place.signs): a pod not found yet (the
// reference's `b`, the slow beat) and a stone holding a storm charge (`k`).
export const SWEEP_BEAT = 1;
export const SWEEP_BOLT = 2;
export const SWEEP_ALL = SWEEP_BEAT | SWEEP_BOLT;

// The signs of a cell the reach view names, in the reference's SIGN_ORDER (a bit each: the order of the bits is the order said).
export const SIGN_BEAT = 1;
export const SIGN_POD = 2;
export const SIGN_TRACKS = 4;
export const SIGN_BOLT = 8;
export const SIGN_NAMED = SIGN_BEAT | SIGN_POD | SIGN_TRACKS | SIGN_BOLT;   // the bits the reach view says in words
export const SIGN_OLD = 16;       // not a sign: the sweep that read the cell's signs was a turn ago, so the marks are drawn faded

// The sign book's order and cap (the reference's mapSigns :5114 and pickSigns, src/logic/map-rules.mjs :59): a cell's entry takes the
// priority of the highest thing it holds. Every entry of SIGN_PRI_ALWAYS or more is shown, then the rest by priority and cell down to
// SIGN_CAP_PERCENT of the cells the map shows (at least SIGN_CAP_LEAST entries in all, those first ones included). A reading counts
// for the turn of its sweep and the SIGN_AGE_MAX turns after it.
export const SIGN_PRI_SKULL = 11;
export const SIGN_PRI_POD = 9;
export const SIGN_PRI_BEAT = 5;
export const SIGN_PRI_BOLT = 4;
export const SIGN_PRI_TRACKS = 3;
export const SIGN_PRI_ALWAYS = 9;
export const SIGN_CAP_PERCENT = 40;
export const SIGN_CAP_LEAST = 3;
export const SIGN_AGE_MAX = 1;

// The sizes the land is shown at (the screen that holds the choice is ui/map.mjs): the reach, the largest level of map.bin that fits
// the square of places the Probe reaches, and the whole land at one pixel a tile; and the close size, look around (render/peek.mjs).
export const MAP_SIZE_REACH = 0;
export const MAP_SIZE_WHOLE = 1;
export const MAP_SIZE_CLOSE = 2;

// The marks' table (docs/map.md): the question that decides a mark (state/map-known.mjs), then one row a mark in the order they are
// drawn, the first under the rest: its piece at 20 px (the map's two sizes) and at 40 px (the close size), MAPPIECE_NONE where it has
// none, the sizes that show it (a bit each: 1 << MAP_SIZE_*), what it stands on (a tile of its place or the middle of one of its sides)
// and its layer group (LAYER_*, below).
export const MAPMARK_FLAG = 0;               // the flag of the place he set out from
export const MAPMARK_LANDMARK_Q = 1;         // a landmark not found yet
export const MAPMARK_LANDMARK_FOUND = 2;     // a landmark found
export const MAPMARK_GATE = 3;               // unused: no gate is drawn (docs/map.md row 16); 3 stays so no mark moves
export const MAPMARK_POD = 4;                // a pod that is known
export const MAPMARK_SKULL = 5;              // a skull: the Probe broke there
export const MAPMARK_LOIKA_SEEN = 6;         // a Loika last seen today, on the tile she stood on
export const MAPMARK_TRODDEN = 7;            // a dot of the trodden line, on the tiles that fall on its lattice
export const MAPMARK_LOIKA_EARLIER = 8;      // a Loika last seen on an earlier day: her kind's mini on her tile, through fade
export const MAPMARK_BED = 9;               // the bed of a Loika he fed today, until she is her pod
export const MAPMARK_KINDS = 10;             // a kind seen in the place: its mini, in the place's row of kinds
export const MAPMARK_KEEPS = 11;             // a haunt a named Loika was read keeping by day, her bed apart, on its tile
export const MAPMARK_BED_PIP = 12;           // the bed at the whole land, a pip in the place's mark row (the bed piece is too large there)
export const MAPMARK_BEAT = 13;              // a pod not found yet: the slow beat the sweep read in the place
export const MAPMARK_BOLT = 14;              // a stone holding a storm charge, read by the sweep
export const MAPMARK_OWN = 15;               // his own marks: one row a shape, from here, in the order of the MARK_* codes
export const MAPSTAND_TILE = 0;
export const MAPSTAND_SIDE = 1;
export const MAPSTAND_ROW = 2;               // a mark with no tile: pieces side by side along the place's bottom, from its left corner
export const MAPSTAND_KINDS = 3;             // the minis of the kinds seen, in rows from the place's top left corner
// His own marks (docs/map.md): up to MARKS_MAX, each one of four shapes, dropped on the tile he stands on from the map at the
// reach.
// A ninth takes the place of the oldest.
export const MARKS_MAX = 8;
export const MARK_DISC = 0;
export const MARK_SQUARE = 1;
export const MARK_TRIANGLE = 2;
export const MARK_CROSS = 3;
export const MARK_SHAPES = 4;
// The row of shapes the map shows while he picks one (render/map.mjs): a slot this wide for each shape, this far apart, standing
// this far above the card's room.
export const MARKPICK_SLOT = 28;
export const MARKPICK_GAP = 6;
export const MARKPICK_RISE = 12;
// The trodden line's lattice (the proposal's 2.2): a dot stands on a trodden tile whose land x + land y is a multiple of the step,
// so the line is the same dots across two places' shared side. By the pixels a tile is at the reach and the whole land (index 1 to
// 3), and at the close size.
export const MAPTROD_STEP = [0, 12, 6, 4];
export const MAPTROD_STEP_CLOSE = 3;
// The one colour of the signed trodden dot (the footprints' white), which the map room draws in its own: the palette's pink, free of the
// footprints' white, the way's orange and the marks.
export const MAPTROD_WHITE = 7;
export const MAPTROD_ROOM = 45;
export const MAPROW_INSET = 4;               // the mark row stands this far in from the place's left and bottom: clear of the cursor frame
// The layer groups (docs/map.md) and the states Call's hold steps through, each the bits of the groups it shows. A row with group
// 0 is never switched: the skull is a danger, the gates, the landmarks and the flag are the land he has learned. The storm, him and what he
// set himself (the cursor, the card, the target, his own marks) are not rows of this table and stand on top of every state.
export const LAYER_MIBIS = 1;
export const LAYER_FINDS = 2;
export const LAYER_TRAIL = 4;
// All marks, Mibis, Finds, Trail, Land only; the trodden line is its own state, never part of All marks
export const MAP_SHOW = [LAYER_MIBIS | LAYER_FINDS, LAYER_MIBIS, LAYER_FINDS, LAYER_TRAIL, 0];
const REACH = 1 << MAP_SIZE_REACH;
const WHOLE = 1 << MAP_SIZE_WHOLE;
const CLOSE = 1 << MAP_SIZE_CLOSE;
const EVERY = REACH | WHOLE | CLOSE;
// tile: the Probe's sign tile that names the mark (data/probe-tiles.mjs): the marks' table and the Probe's signs agree (map.test.mjs).
export const MAPMARK_ROWS = [
  {
    mark: MAPMARK_TRODDEN, tile: TILE_DOTS, small: MAPPIECE_TRODDEN_20, big: MAPPIECE_TRODDEN_40,
    sizes: EVERY, stand: MAPSTAND_TILE, group: LAYER_TRAIL,
  },
  {
    mark: MAPMARK_SKULL, tile: TILE_SKULL, small: MAPPIECE_SKULL_20, big: MAPPIECE_NONE,
    sizes: REACH | WHOLE, stand: MAPSTAND_ROW, group: 0,
  },
  // The sweep's signs stand in the mark row in the reference's order, skull, beat, charge (SIGN_ORDER); the tracks are not drawn.
  // The beat and the charge are finds; they have a piece at the close size as well, and none at the whole land (a place is smaller).
  {
    mark: MAPMARK_BEAT, tile: TILE_BEAT, small: MAPPIECE_BEAT_20, big: MAPPIECE_BEAT_40,
    sizes: REACH | CLOSE, stand: MAPSTAND_ROW, group: LAYER_FINDS,
  },
  {
    mark: MAPMARK_BOLT, tile: TILE_BOLT, small: MAPPIECE_BOLT_20, big: MAPPIECE_BOLT_40,
    sizes: REACH | CLOSE, stand: MAPSTAND_ROW, group: LAYER_FINDS,
  },
  // His own marks stand under the flag and him: one row a shape, at every size, never switched off with a layer.
  {
    mark: MAPMARK_OWN + MARK_DISC, tile: TILE_PIN, small: MAPPIECE_MARK_20 + 2 * MARK_DISC, big: MAPPIECE_MARK_40 + 2 * MARK_DISC,
    sizes: EVERY, stand: MAPSTAND_TILE, group: 0,
  },
  {
    mark: MAPMARK_OWN + MARK_SQUARE, tile: TILE_PIN, small: MAPPIECE_MARK_20 + 2 * MARK_SQUARE, big: MAPPIECE_MARK_40 + 2 * MARK_SQUARE,
    sizes: EVERY, stand: MAPSTAND_TILE, group: 0,
  },
  {
    mark: MAPMARK_OWN + MARK_TRIANGLE, tile: TILE_PIN, small: MAPPIECE_MARK_20 + 2 * MARK_TRIANGLE,
    big: MAPPIECE_MARK_40 + 2 * MARK_TRIANGLE,
    sizes: EVERY, stand: MAPSTAND_TILE, group: 0,
  },
  {
    mark: MAPMARK_OWN + MARK_CROSS, tile: TILE_PIN, small: MAPPIECE_MARK_20 + 2 * MARK_CROSS, big: MAPPIECE_MARK_40 + 2 * MARK_CROSS,
    sizes: EVERY, stand: MAPSTAND_TILE, group: 0,
  },
  {
    mark: MAPMARK_FLAG, tile: TILE_FLAG, small: MAPPIECE_FLAG_20, big: MAPPIECE_NONE,
    sizes: REACH | WHOLE, stand: MAPSTAND_TILE, group: 0,
  },
  {
    mark: MAPMARK_LANDMARK_Q, tile: TILE_LANDMARKQ, small: MAPPIECE_LANDMARK_Q_20, big: MAPPIECE_LANDMARK_Q_40,
    sizes: EVERY, stand: MAPSTAND_TILE, group: 0,
  },
  {
    mark: MAPMARK_LANDMARK_FOUND, tile: TILE_LANDMARK, small: MAPPIECE_LANDMARK_FOUND_20, big: MAPPIECE_LANDMARK_FOUND_40,
    sizes: EVERY, stand: MAPSTAND_TILE, group: 0,
  },
  {
    mark: MAPMARK_POD, tile: TILE_POD, small: MAPPIECE_POD_20, big: MAPPIECE_NONE,
    sizes: REACH, stand: MAPSTAND_TILE, group: LAYER_FINDS,
  },
  {
    mark: MAPMARK_LOIKA_SEEN, tile: TILE_SEEN, small: MAPPIECE_LOIKA_SEEN_20, big: MAPPIECE_LOIKA_SEEN_40,
    sizes: EVERY, stand: MAPSTAND_TILE, group: LAYER_MIBIS,
  },
  {
    mark: MAPMARK_LOIKA_EARLIER, tile: TILE_SEEN, small: MAPPIECE_KIND_MINI, big: MAPPIECE_KIND_MINI,
    sizes: EVERY, stand: MAPSTAND_TILE, group: LAYER_MIBIS,
  },
  {
    mark: MAPMARK_KEEPS, tile: TILE_KEEPS, small: MAPPIECE_KEEPS_20, big: MAPPIECE_KEEPS_40,
    sizes: REACH | CLOSE, stand: MAPSTAND_TILE, group: LAYER_MIBIS,
  },
  {
    mark: MAPMARK_BED, tile: TILE_BED, small: MAPPIECE_BED_20, big: MAPPIECE_BED_40,
    sizes: REACH | CLOSE, stand: MAPSTAND_TILE, group: LAYER_MIBIS,
  },
  {
    mark: MAPMARK_BED_PIP, tile: TILE_BED, small: MAPPIECE_BED_PIP_6, big: MAPPIECE_NONE,
    sizes: WHOLE, stand: MAPSTAND_ROW, group: LAYER_MIBIS,
  },
  {
    mark: MAPMARK_KINDS, tile: TILE_TRACKS, small: MAPPIECE_KIND_MINI, big: MAPPIECE_NONE,
    sizes: REACH | WHOLE, stand: MAPSTAND_KINDS, group: LAYER_MIBIS,
  },
];

// What else the map, the reach view and look around draw that is not a row above (a piece or a line of the map, a thing of the place
// marked in look around), each with the Probe tile that names it and where it stands (the sizes of a row: the map and the reach view
// at REACH, the map's whole land at WHOLE, look around at CLOSE). With the rows above this is every mark a player can see there;
// a mark with no tile fails the test of data/map.test.mjs.
export const MAP_MARKS_OTHER = [
  { name: 'the way to the target: dots, arrows', at: 'MAPPIECE_DOT_WAY_20, MAPPIECE_WAY_ARROW_20', tile: TILE_WAY, sizes: REACH | WHOLE },
  { name: 'the target place\'s four corner marks', at: 'MAPPIECE_CORNER_20', tile: TILE_TARGET, sizes: REACH | WHOLE },
  { name: 'the reach\'s dashed square', at: 'MAPREACH_DASH_ON', tile: TILE_REACH, sizes: REACH | WHOLE },
  { name: 'the cursor\'s orange frame', at: 'render/map.mjs cursor_draw', tile: TILE_CURSOR, sizes: REACH | WHOLE },
  { name: 'the storm: edges, bolts, arrows', at: 'MAPPIECE_ARROW_E_20, MAPSTORM_DASH_ON', tile: TILE_STORM, sizes: REACH | WHOLE },
  { name: 'a fog bank', at: 'render/mapweather.mjs', tile: TILE_FOGBANK, sizes: REACH | WHOLE },
  { name: 'a charged stone in look around', at: 'LOOK_MARK_CHARGE', tile: TILE_CHARGED, sizes: CLOSE },
  { name: 'a warm stone in look around', at: 'LOOK_MARK_WARM', tile: TILE_WARM, sizes: CLOSE },
  { name: 'a full dew cup in look around', at: 'LOOK_MARK_DEW', tile: TILE_DEW, sizes: CLOSE },
  { name: 'a tuft lying on the ground in look around', at: 'LOOK_MARK_TUFT', tile: TILE_TUFT, sizes: CLOSE },
  { name: 'a bush with fruit in look around', at: 'LOOK_MARK_FRUIT', tile: TILE_FRUIT, sizes: CLOSE },
  { name: 'a pod to take in look around', at: 'LOOK_MARK_POD', tile: TILE_POD, sizes: CLOSE },
  { name: 'a strike mark to read in look around', at: 'LOOK_MARK_STRIKE', tile: TILE_STRIKE, sizes: CLOSE },
];

// The way to the target on the map (render/map.mjs way_draw): a line of dots from his place to the target's through the places between,
// one dot piece every MAPWAY_PITCH pixels, and in the middle of a stretch at least two pieces long an arrow piece with MAPWAY_ARROW_CLEAR
// pixels of the line left bare on either side of its middle; the target's place carries the four corner pieces.
export const MAPWAY_PITCH = 12;
export const MAPWAY_ARROW_CLEAR = 14;
export const TRAIL_PITCH = 24;                // the dotted trail in a place (render/trail.mjs): one dot piece this many pixels apart
export const WAY_BEARING_N = 0;              // the arrow piece of a stretch, from MAPPIECE_WAY_ARROW_20, by the way it runs
export const WAY_BEARING_E = 2;
export const WAY_BEARING_S = 4;
export const WAY_BEARING_W = 6;

// The edge cue on foot (render/edgecue.mjs): the way's 20 px arrow in a box this wide, a 2 px frame round it, this far in from the view's
// edge; on the top side the goal band's height more, since the band lies over the view's top.
export const CUE_BOX = 24;
export const CUE_MARGIN = 4;
export const CUE_BAND = 24;

// The card under the menu's map (ui/map-card.mjs) stands in the message box: four lines of 20 px, 12 for its frame and 8 off the bottom
// line. The menu's map draws its land in the view above that room, so the card never covers the cursor's place.
export const MAPCARD_LINES = 4;
export const MAPCARD_ICON_STEP = 24;   // a piece on the card's line: its 20 px and 4 before the words
export const MAPCARD_LINES_ROOM = 10;   // the Station's map room has the room of its panel for the card's lines
export const MAPCARD_ROOM = MAPCARD_LINES * 20 + 12 + 8;

// The reach on the map (render/map.mjs; the numbers are the mock's, runs/rewrite-map-3w-mock-1, the proposal's mock-1 and mock-3): the
// places the Probe reaches stand in a dashed square of one pixel in the page's cream, its dashes longer at the reach's size than at the
// whole land's, and the reach's window shows one ring of places round the square.
export const MAPREACH_DASH_ON = 6;           // pixels of a dash of the square at the reach's size
export const MAPREACH_DASH_OFF = 6;
export const MAPWHOLE_DASH_ON = 4;           // and at the whole land's
export const MAPWHOLE_DASH_OFF = 4;
export const MAPREACH_RING = 1;              // places of land drawn past the square at the reach's size

// The storm on the map (render/mapweather.mjs; the numbers are the mock's, runs/rewrite-map-3w-mock-1): the band's two edges
// are dashed lines of one pixel, the bolt stands a little under the top of the land in view, and a cell a strike is aimed at
// is dotted in the bolt's yellow.
export const MAPSTORM_DASH_ON = 3;           // pixels of a dash of an edge
export const MAPSTORM_DASH_OFF = 3;          // pixels of the gap between two
export const MAPSTORM_BOLT_TOP = 4;          // the bolt's top is this many pixels under the top of the land in view
export const MAPSTORM_AIM_LEVEL = 6;         // the steps of the 4 x 4 ordered grid under this are dots: the reference's 6 of 16
export const MAPSTORM_YELLOW = 42;           // the palette's yellow: the bolt's, and the aimed cell's dots

// The weather's pieces on the map come in two sizes: the place's own at the reach sizes (the window's scale from this up) and the map's
// at the whole land, whose places are too low for the place's rain piece and bolt.
export const MAPWEATHER_REACH_SCALE = 2;

// The rain in the band on the map (render/maprain.mjs, the reference's :5445-5446 and the place's :5842): at the whole land the map's own
// 1 x 3 streak of ice, one for each MAPRAIN_STREAK_AREA pixels of the band on the land in view and falling MAPRAIN_STREAK_SPEED pixels a
// second; at the reach the place's 4 x 11 piece, one for each MAPRAIN_PIECE_AREA, each falling at its own speed (base + a share of the
// spread, the place's 300 + hash % 160). The hash seeds are the reference's (5 for the map's, 7 for the place's).
export const MAPRAIN_ICE = 24;               // the palette's ice
export const MAPRAIN_STREAK_H = 3;
export const MAPRAIN_STREAK_AREA = 882;
export const MAPRAIN_STREAK_SPEED = 140;
export const MAPRAIN_STREAK_SEED = 5;
export const MAPRAIN_PIECE_AREA = 2127;
export const MAPRAIN_PIECE_SPEED = 300;
export const MAPRAIN_PIECE_SPREAD = 160;
export const MAPRAIN_PIECE_SEED = 7;

// The strike landing on the map (render/mapstrike.mjs, the reference's :5458-5460): a cream square MAPSTRIKE_PAST px past the place with a
// white core MAPSTRIKE_CORE px in, for MAPSTRIKE_MS; for the first MAPSTRIKE_BOLT_MS the bolt's zig-zag from the top of the land to the
// place, in the place's line at the reach sizes (3 px of cream and a white core, swings of 9, :5821) and in the map's at the whole land
// (2 px of cream, swings of 7), at most MAPSTRIKE_LEGS legs of at least MAPSTRIKE_LEG_MIN px, 1 / LEGS_DIV of the way down.
export const MAPSTRIKE_MS = 380;
// The band's flash of a beat (render/mapflash.mjs, the reference's FX.bolts :5452): a 1 px cream outline round its cell for this long.
export const MAPFLASH_MS = 300;
export const MAPSTRIKE_BOLT_MS = 200;
export const MAPSTRIKE_PAST = 2;
export const MAPSTRIKE_CORE = 4;
export const MAPSTRIKE_WHITE = 8;            // the palette's white (the cream is data/hold.mjs COLOUR_CREAM)
export const MAPSTRIKE_LEG_MIN = 10;
export const MAPSTRIKE_REACH_LEGS = 9;
export const MAPSTRIKE_REACH_DIV = 6;
export const MAPSTRIKE_REACH_SWING = 9;
export const MAPSTRIKE_REACH_WIDTH = 3;
export const MAPSTRIKE_WHOLE_LEGS = 6;
export const MAPSTRIKE_WHOLE_DIV = 5;
export const MAPSTRIKE_WHOLE_SWING = 7;
export const MAPSTRIKE_WHOLE_WIDTH = 2;

// The fog bank on the map (render/mapfog.mjs, the reference's :5462-5464): each place whose middle lies within MAPFOG_OUT of the bank's
// centre (1.25 of its radius, in places) takes the fog colour on the 4 x 4 ordered grid, at the core's level inside MAPFOG_CORE and at the
// rim's outside it (the reference's d < 0.6 of 1.25 radii).
export const MAPFOG_COLOUR = 6;              // the palette's fog
export const MAPFOG_OUT = 3;                 // places: 1.25 x the bank's radius of 2.4
export const MAPFOG_CORE = 1.8;              // places: 0.6 of that
export const MAPFOG_CORE_LEVEL = 8;          // the steps of the grid under this take the colour, of 16
export const MAPFOG_RIM_LEVEL = 4;
