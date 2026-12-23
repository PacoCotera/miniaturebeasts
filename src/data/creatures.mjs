// Constants of the wild creatures: where they keep, how they are drawn from the realm's seed, and the codes their routine
// reads. Plain numbers only, so each line has a C twin. The numbers are the reference's (gen7/haunts.mjs,
// data/walk-data.mjs ROUTINE_BASE, logic/day.mjs).

// Limits: every list has a maximum, the C record is fixed.
// wild creatures of all kinds a place keeps: a cell of the 48 baked seeds holds up to 16 as made (architect-13 1.4)
export const CR_MAX = 16;
export const SITE_MAX = 160;       // sites a place offers before the walk filter
export const PROP_FAM_MAX = 512;   // props that can make a site (the place's props, the hollow trunks after them)
export const BIN_MAX = 128;        // 4 x 4 bins of a place holding a prop family
export const NO_FLIGHT = -1;       // a creature's tiles of flight left (cr_fl) when it is not fleeing
export const NO_VISITOR = -1;      // the creature's visitor (cr_visit_id) when none is drawn to it

// The families of prop the sites are made from (the reference's famOf of the sprite's kind name).
export const FAM_NONE = 0;
export const FAM_SWEEPS = 1;   // tall grass
export const FAM_TREES = 2;
export const FAM_ROCKS = 3;    // boulders
export const FAM_REEDS = 4;

// The kinds of site. LAND is the spare one: plain ground, taken only when no site of a kind has room.
export const SITE_REED = 0;
export const SITE_SHORE = 1;
export const SITE_SWEEP = 2;
export const SITE_GROVE = 3;
export const SITE_OUTCROP = 4;
export const SITE_LAND = 5;

// The four haunts of one Loika, in the order the reference keeps them.
export const SLOT_WATER = 0;
export const SLOT_GRASS = 1;
export const SLOT_THIRD = 2;
export const SLOT_BED = 3;
export const SLOT_N = 4;
export const NO_SITE = -1;
export const SLOT_TAG = ['water', 'grass', 'third', 'bed'];   // the words a night's draw is tagged with

// Haunts within 2 tiles of each other are one haunt: her four stand at least 3 tiles apart (design f1cf4262ae).
export const HAUNT_GAP = 3;
// Where a Loika can be stood to be watched: 3 to 5 tiles off (E8).
export const SPOT_MIN = 3;
export const SPOT_MAX = 5;
// A spare land site must lie on ground that reaches this share of the place's walkable ground (three fifths).
export const ROOMY_NUM = 3;
export const ROOMY_DEN = 5;
// Every fifth shore tile is a site.
export const SHORE_EVERY = 5;
// Plain land: a spare site every third tile.
export const LAND_STEP = 3;

// The doings of a wild Loika, in whole percent (the frame's pools: species-S01.json). Two copies of each, drawn from
// the realm's seed and her id.
export const DOING_COPIES = 2;
export const DRIVE_LOW = 60;
export const DRIVE_HIGH = 140;
export const EFF_LOW = 60;
export const EFF_HIGH = 100;
// A copy of the attitude gene is curious when its draw is under 0.6325 / (0.3675 + 0.6325) of 2^32; the draw is under a half for the
// low drive and the low efficiency.
export const CURIOUS_BELOW = 2716566815;
export const HALF_DRAW = 2147483648;
export const WARY_AT = 50;      // wary >= 50 percent: a curious pair is bold (0), one copy 50, a content pair 100
export const RESTLESS_AT = 100; // drive >= 100 percent: bursts take the far haunts
export const LATE_AT = 50;      // late >= 50 percent: a late one wakes slow and beds in the dusk

// A night's change (canon 4): a draw under 0.4 of 2^32 changes two of the three haunts, else one; under a quarter, her bed too.
export const NIGHT_TWO_BELOW = 1717986919;
export const BED_CHANGE_BELOW = 1073741824;

// The routine by part of day: the slot she keeps (W water, G grass, S the third, B her bed), early and late. The last 20 light of the dusk
// is a part of its own (dusk2).
export const RT_DAWN = 0;
export const RT_MORNING = 1;
export const RT_MIDDAY = 2;
export const RT_AFTERNOON = 3;
export const RT_DUSK = 4;
export const RT_DUSK2 = 5;
export const RT_NIGHT = 6;
// The part of day a creature's target is made for (cr_go_part) while the target is her bolt's: the stand of her
// next haunt (made at the bolt).
export const GO_BOLT = -2;
export const ROUTINE_EARLY = [SLOT_WATER, SLOT_GRASS, SLOT_THIRD, SLOT_GRASS, SLOT_BED, SLOT_BED, SLOT_BED];
export const ROUTINE_LATE = [SLOT_BED, SLOT_WATER, SLOT_BED, SLOT_THIRD, SLOT_WATER, SLOT_BED, SLOT_BED];
export const BED_LIGHT = 20;    // the last light of the dusk a late one beds down in

// After this many waits behind another creature the greedy step takes over.
export const HELD_GREEDY = 3;

// The ring round a haunt a stand is looked for in, when the haunt's own tile is taken.
export const STAND_RING = 3;
// Walking-distance fields cached for the next move; the cache is dropped whole when full (the reference's).
export const FIELD_CACHE_MAX = 40;
// A tile as one number: y * TILE_KEY + x (a place is at most 28 wide).
export const TILE_KEY = 64;

// Tile kinds that are not stood on (the reference's NOSTAND): a step, a stair, an apron, a wade, loose scree, a bank.
export const T_STEP = 12;
export const T_STAIR = 17;
export const T_APRON = 18;
export const T_WADE = 19;
export const T_SCREE = 20;
export const T_BANK = 21;
// Water for a shore.
export const T_WATER_K = 5;
export const T_DEEP_K = 13;

// A wild creature's pictures: 32 x 32 frames and a 12 x 12 mini; a frame is drawn on the tile as the pawn is (centred,
// its feet on the tile's foot).
export const CREATURE_SIZE = 32;
export const CREATURE_MINI_SIZE = 12;
export const CREATURE_SORT = 4;   // a creature is sorted by its tile's top plus 4 (the pawn's is 5)

// A kind's row in the creature pack (art.rows, by `cr_sp`): the number of its first frame (its idle; its step, when it has one, is the
// next), how many frames it has (1 the idle, 2 the idle and the step), 1 + the place of its mini among the minis or 0 for none, and 1
// when its step frame is drawn 1 px higher (a hopper's: the reference's HOPPER_SP).
export const CREATURE_ROW_FIRST = 0;
export const CREATURE_ROW_FRAMES = 1;
export const CREATURE_ROW_MINI = 2;
export const CREATURE_ROW_HOP = 3;
export const CREATURE_ROW_N = 4;
// The kinds drawn from game frames, the idle's four and the walk's six at the start of the row: a bit of the mask for each kind number, the
// Loika (0), the Tuikis (1), the Untuva (2), the Azkon (6) and the Rupar (7); the store's tests hold the mask to the pack's rows.
export const CREATURE_GAME_KINDS = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 6) | (1 << 7) | (1 << 11) | (1 << 16) | (1 << 19);
// Where the fruit bubble sits for a kind drawn from game frames: the pixel of her mouth in her 32 x 32 picture facing right (mirrored
// across 31 for one facing left); the bubble is centred on it. -1 for a kind with no mouth point: the bubble stays over her.
export const CREATURE_MOUTH_X = Int8Array.from([27, -1, 26, -1, -1, -1, -1, -1]);
export const CREATURE_MOUTH_Y = Int8Array.from([20, -1, 22, -1, -1, -1, -1, -1]);
// The rows table has a row for each kind number up to the highest the pack holds (the Rupar's 7); a kind with no pictures has a row of
// zeros (no frames, no mini). Every reader of the rows goes through creature_row_get: the number in column `column` of kind `kind`'s row,
// and 0 for a kind past the table.
export const CREATURE_ROWS = 20;
export function creature_row_get(rows, kind, column) {
  return kind < CREATURE_ROWS ? rows[kind * CREATURE_ROW_N + column] : 0;
}

// What a wild creature is doing, by the reference's own word for it (a token's `st`). A save names one of them.
// The rules that make a state are the creatures' (rules/notice.mjs, flight.mjs, seek.mjs, habit.mjs); a state no rule makes yet (shelter,
// dive, hidden) is kept so a place comes back as the save left it. A word the reference has and no save has met is ST_IDLE.
export const ST_IDLE = 0;
export const ST_ALERT = 1;
export const ST_WATCH = 2;
export const ST_FLEE = 3;
export const ST_APPROACH = 4;
export const ST_HAB = 5;
export const ST_SHELTER = 6;
export const ST_EAT = 7;
export const ST_DIVE = 8;
export const ST_HIDDEN = 9;
export const ST_SEEK = 10;
export const ST_FULL = 11;
export const ST_HUDDLE = 12;
export const ST_SHAKE = 13;
export const ST_CURL = 14;
export const ST_GLOW = 15;
// state 16, ST_DIG, a Rupar digging her way up a bank, is data/dug.mjs's (this file is read by too many to grow)
// The reference's word of each state, by code.
export const ST_WORDS = [
  'idle', 'alert', 'watch', 'flee', 'approach', 'hab', 'shelter', 'eat', 'dive', 'hidden', 'seek', 'full', 'huddle', 'shake', 'curl',
  'glow', 'dig',
];
// 1 for the states that show a tell or play a habit: a hold ends when the set of creatures in them changes (the reference's TELLING:
// shake, glow, full, curl and hab).
export const ST_TELLS = Uint8Array.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 0]);
// 1 for the states of a creature with nothing on its mind (idle, watch and seek): a threat makes one alert, and only one of them is
// drawn to a calm Loika's haunt or walks to her.
export const ST_QUIET = Uint8Array.from([1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);

// How a creature meets him (the reference's creatureTick), in whole hundredths of a creature's bold and in tiles and actions.
export const BOLD_CURIOUS = 55;       // above it a creature is curious: creeping does not alarm it, and it comes for fruit and a Call
export const BOLD_NOTICE = 60;        // above it its walking notice range is one tile less
export const NOTICE_FOG = 2;          // tiles less of walking notice range in fog
export const ALERT_T = 2;             // actions a "!" lasts before the creature hides or flees
export const APPROACH_T = 3;          // actions a creature comes toward him (a Call): 2 for one drawn by the fruit in his hand
export const APPROACH_FRUIT_T = 2;
export const APPROACH_STOP = 2;       // it stops coming at this many tiles
export const WATCH_T = 3;             // quiet actions it watches after a flight before it is idle again
export const STRIKE_STARTLE = 3;      // a strike within this many tiles startles a creature
export const FLEE_PACE = 2;           // tiles of flight in one action, at most
// The dive (the reference's hideOrFlee and its `dive` branch, index.html f901589 :3607, :3724-3729): a diver goes into a free hole within
// DIVE_RANGE tiles (walking distance), two tiles an action, and hides there HIDE_T actions, HIDE_T_RAIN while it rains.
export const DIVE_RANGE = 7;
export const NO_HOLE = 0;   // a diver's hole (cr_fid) when it has none: no hole stands on the corner of a place's ring
export const DIVE_PACE = 2;
// The Wickle startled goes to the nearest tall grass within GRASS_RANGE tiles (walking distance), DIVE_PACE tiles an action, and
// stands there
// (rules/sites-wickle.mjs); with none near she runs her own two tiles.
export const GRASS_RANGE = 5;
// Added to the grass tile in cr_fid, so a diver's hole and her grass are told apart (a tile is under 4096).
export const GRASS_FLAG = 8192;
export const HIDE_T = 4;
export const HIDE_T_RAIN = 6;
// A Rupar goes down a hole of her own and stays under longer: DIG_HIDE_T actions, DIG_HIDE_T_RAIN while it rains; she does not come up
// while he stands within DIG_STAY_NEAR tiles of the hole.
export const DIG_HIDE_T = 10;
export const DIG_HIDE_T_RAIN = 15;
export const DIG_STAY_NEAR = 2;
// Coming for fruit on the ground (the reference's creatureTick, seek and eat, and seekPace in logic/creatures.mjs).
export const SEEK_RANGE = 10;         // fruit further than this, in tiles each way, is not gone for
export const SEEK_KEEP = 3;           // tiles he must stand from a fruit before an eater goes for it
export const SEEK_KEEP_CLOSE = 1;     // the same for a curious creature, and in fog
export const SEEK_PACE_FAR = 6;       // over this many tiles to the fruit it takes three steps an action
export const SEEK_PACE_MID = 3;       // over this many two, else one
export const EAT_T = 2;               // actions it stands eating
// What a creature's moment is (the reference's actDone and shedReady, tuning.mjs SHED_BOND and SHED_MAX): the acts it may have done
// this expedition (game.momented), the pods the moments may drop an expedition, and the chance that a creature not ready to shed but
// that has eaten or settled sheds all the same, as the first draw that fails it: ceil(0.5 * 2^32).
export const CURL_SHED_AT = 3;        // a curled creature may shed once it has curled up this many actions in the rain
export const CURL_DONE = -99;         // its curl count once it has shed for it: it counts no more
// A settling creature (the reference's creatureTick, idle branch): each quiet action he stands SETTLE_NEAR tiles off and is not walking
// counts one; it stays put from SETTLE_STAYS_AT counts, glows from SETTLE_GLOW_AT. A Tepor within WARM_STONE_REACH tiles of a warm stone
// settles by it in WARM_GLOW_AT quiet actions in a row; his walking within WARM_WALK_NEAR tiles breaks them.
export const SETTLE_NEAR = 3;
// A Tuikis outside a cave settles within SETTLE_HOLE_REACH tiles (walking distance) of a free hole (the reference's canSettle).
export const SETTLE_HOLE_REACH = 2;
export const SETTLE_STAYS_AT = 2;
export const SETTLE_GLOW_AT = 8;
export const WARM_STONE_REACH = 1;
export const WARM_WALK_NEAR = 3;
export const WARM_GLOW_AT = 3;
export const MOMENT_DATA = 1;         // the Data a settle pays while the hold has room
export const MOMENT_ACT_EAT = 1;
export const MOMENT_ACT_SETTLE = 2;
export const SHED_MAX = 1;
export const NAP_T = 6;   // actions a kind whose moment is a meal naps where it stopped before it wakes (and leaves its pod)
export const SHED_BOND_BELOW = 2147483648;
// An idle creature in his sight takes one small step in about one action in three (the reference's stirStep), the share as the first draw
// that fails it, ceil(1/3 * 2^32); it holds still within this many tiles beyond the carry of his step.
export const STIR_BELOW = 1431655766;
export const STIR_OUTSIDE = 3;
export const STIR_KEPT = -1;   // the stir's anchor of a kind with no routine: the tile it stood on, not a routine's

// The entries of the creature pack (baked/pack/creature.pack), for the kinds of the home region (data/home-kinds.mjs) and the Azkon, who
// lives in the Cliffs: the rows table (CREATURE_ROWS rows of CREATURE_ROW_N numbers), the frames (the Loika's four
// idle and six walk frames, Tuikis idle and step, the Untuva's and the Azkon's four idle and six walk each), the minis (one a kind with
// one, CREATURE_MINIS), the tables the page draws them through at dusk and at night, the colours the
// walk palette lacked (the palette numbers they go at, and the colours as 0xRRGGBB), the first row of the Loika that is drawn (a table
// of one number), and the four frames of the Loika asleep (the art director's signed game frames, drawn in place of her idle).
export const CREATURE_MINIS = 8;
export const CREATURE_CURL_FRAMES = 4;
export const CREATURE_IDLE_FRAMES = 4;   // the Loika's idle frames, one a beat (the first frames of her row)
export const CREATURE_WALK_FRAMES = 6;   // and her walk frames after them, one a half step
export const CREATURE_FRAMES = 76;
export const CREATURE_ENTRY_ROWS = 0;
export const CREATURE_ENTRY_FRAME = 1;
export const CREATURE_ENTRY_MINI = 51;
export const CREATURE_ENTRY_DUSK = 56;
export const CREATURE_ENTRY_NIGHT = 57;
export const CREATURE_ENTRY_EXTRA_AT = 58;
export const CREATURE_ENTRY_EXTRA_COLOUR = 59;
export const CREATURE_ENTRY_TOP = 60;
export const CREATURE_ENTRY_CURL = 61;
// The saddled Loika's four frames, after the plain ones: her idle (her step's first frame too), her step's second frame, and her two curled
// frames (the reference's SADDLED_ART and CURLED_LOIKA.saddled), drawn in place of the plain ones when `wild_saddled` says so.
export const CREATURE_ENTRY_SADDLED = 65;
export const CREATURE_SADDLED_FRAMES = 2;
export const CREATURE_SADDLED_CURL_FRAMES = 2;
export const CREATURE_ENTRY_SADDLED_CURL = 67;
// The Loika's 17 idle-beat pictures, after those (the reference's WILD_BEAT: its look and groom, each in the plain and the saddled
// coat), in this order: the look's seven frames plain, the look's seven saddled, the groom's two plain, the groom's one saddled. The
// slots are the places in art.beats (store/creatureart.mjs); the dusk and night tables are the ones of the other frames.
export const CREATURE_ENTRY_BEAT = 69;
export const CREATURE_BEATS = 17;
export const CREATURE_BEAT_LOOK_PLAIN = 0;
export const CREATURE_BEAT_LOOK_SADDLED = 7;
export const CREATURE_BEAT_GROOM_PLAIN = 14;
export const CREATURE_BEAT_GROOM_SADDLED = 16;
// The Loika's four eat frames, after those (the art director's signed game frames, one a beat while she stands eating).
export const CREATURE_ENTRY_EAT = 86;
export const CREATURE_EAT_FRAMES = 4;
export const CREATURE_EAT_HEAD_DOWN = 2;   // the eat frame that shows the head down: held when she moves less
// Her two alert frames and four shake frames, after those (signed the same way).
export const CREATURE_ENTRY_ALERT = 90;
export const CREATURE_ALERT_FRAMES = 2;
export const CREATURE_ENTRY_SHAKE = 92;
export const CREATURE_SHAKE_FRAMES = 4;
// The Untuva's four eat frames and four curled (sleep) frames, after those, signed the same way: one a beat while she eats or lies curled.
export const CREATURE_ENTRY_UNTUVA_EAT = 96;
export const CREATURE_ENTRY_UNTUVA_CURL = 100;
// The Azkon's four curled (sleep) frames, after those.
export const CREATURE_ENTRY_AZKON_CURL = 104;
// The Tuikis's four eat frames and four curled (sleep) frames, after those, signed the same way.
export const CREATURE_ENTRY_TUIKIS_EAT = 108;
export const CREATURE_ENTRY_TUIKIS_CURL = 112;
// The Tuikis's three drink frames, after those (signed the same way): down, low (held while she drinks), up.
export const CREATURE_ENTRY_TUIKIS_DRINK = 116;
export const CREATURE_DRINK_FRAMES = 3;
export const CREATURE_DRINK_LOW = 1;   // the drink frame that shows the head low: held while she drinks and when she moves less
export const CREATURE_DRINK_UP = 2;
// The Rupar's four eat frames and four curled (sleep) frames, after those, signed the same way.
export const CREATURE_ENTRY_RUPAR_EAT = 123;
export const CREATURE_ENTRY_RUPAR_CURL = 127;
// The Loika's four flee frames, after those (signed the same way): reach, contact (front feet), reach, contact (hind feet).
export const CREATURE_ENTRY_FLEE = 131;
export const CREATURE_FLEE_FRAMES = 4;
// The Tuikis's four flee frames, after those (signed the same way): gathered, reaching, gathered, reaching.
export const CREATURE_ENTRY_TUIKIS_FLEE = 135;
// The Untuva's flinch frame, after those (signed: slot pixel/untuva-game/flinch-0): the squash a moment before a strike lands near her.
export const CREATURE_ENTRY_UNTUVA_FLINCH = 139;
export const CREATURE_FLINCH_FRAMES = 1;
// The Azkon's two planted frames, after those (signed: slots pixel/azkon-game/planted-1 and planted-2):
// the drop, then the held stance of a startled one who stands her ground.
export const CREATURE_ENTRY_AZKON_PLANTED = 140;
export const CREATURE_PLANTED_FRAMES = 2;
// The Tuikis's tail-ember pictures, after those (signed: slot pixel/tuikis-game/tail-ember-set): the bulb's own day pixels for her idle-0,
// idle-1, curled-0 and curled-1 frames, shown ungraded over her bulb while she glows at dusk and at night (render/ember.mjs).
export const CREATURE_ENTRY_TUIKIS_EMBER = 142;
export const CREATURE_EMBER_FRAMES = 4;
// The Peplos's pictures, at the end of the pack so no earlier entry moves (signed: slots pixel/peplos-game/*): her idle (4) and
// flutter (6), which are the last ten of art.frames; her mini, the last of art.minis; then her bob (4, her habit), settled (2),
// curled (4: asleep) and drink (3: down, low, up), and her shadow (12 x 5, a picture with holes), drawn under her flutter frames only.
export const CREATURE_ENTRY_PEPLOS = 146;
export const CREATURE_PEPLOS_FRAMES = 10;
export const CREATURE_ENTRY_PEPLOS_MINI = 156;
export const CREATURE_ENTRY_PEPLOS_BOB = 157;
export const CREATURE_PEPLOS_BOB_FRAMES = 4;
export const CREATURE_ENTRY_PEPLOS_SETTLED = 161;
export const CREATURE_PEPLOS_SETTLED_FRAMES = 2;
export const CREATURE_ENTRY_PEPLOS_CURL = 163;
export const CREATURE_ENTRY_PEPLOS_DRINK = 167;
export const CREATURE_ENTRY_PEPLOS_SHADOW = 170;
export const CREATURE_PEPLOS_SHADOW_W = 12;
export const CREATURE_PEPLOS_SHADOW_H = 5;
// The Rupar's four go-to-ground pictures, after those (signed: slots pixel/rupar-game/ground-1-hole, ground-2-hole, ground-3-hole and
// ground-4): the first three are her going down a hole she digs where she stands; the fourth is the hole that stays, empty.
export const CREATURE_ENTRY_RUPAR_GROUND = 171;
export const CREATURE_GROUND_FRAMES = 4;
// Her three soils of a dig (signed: slots pixel/rupar-game/dig-soil-1 to -3), the earth heaps laid over her eat frames 1, 2 and 1.
export const CREATURE_ENTRY_RUPAR_DIG = 175;
export const CREATURE_DIG_FRAMES = 3;
// The Untuva's sniff frame, after those (signed: slot pixel/untuva-game/sniff-0): her nose lifted, shown with her idle while she tells
// that she sets out for fruit (render/wild-motion.mjs).
export const CREATURE_ENTRY_UNTUVA_SNIFF = 178;
export const CREATURE_SNIFF_FRAMES = 1;
// Her two slat pictures, after those (signed: slots pixel/rupar-game/slat-1 and slat-2): she lies flat in the sun at midday, her slats
// tipping, and then held (rules/sun.mjs, render/wild-motion.mjs).
export const CREATURE_ENTRY_RUPAR_SLAT = 216;
export const CREATURE_SLAT_FRAMES = 2;
export const CREATURE_ENTRIES = 218;

// What a sprite of the tile set is to the rules, one number each in the tile set's pack (sprite_fam and sprite_flag, data/tileset.mjs).
export const SPRITE_FLAG_CLIFF = 1;        // a bit of sprite_flag: the cliff's own pieces, which the layout never drops
export const SPRITE_FLAG_HOLLOW = 2;       // the hollow trunk, which makes a hiding place
export const SPRITE_FLAG_STAND = 4;        // a hard thing one may stand on (a stump, a small rock): drawn before whoever stands on its tile
