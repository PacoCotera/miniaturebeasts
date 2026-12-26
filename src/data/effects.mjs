// The event-to-effect table: what each event of the loop makes the page show and play. The rules only emit events (state/game.mjs
// game_emit); main hands each press's events to this table's readers (render/fx.mjs for what is seen, sound/sound.mjs for what is heard),
// so no rule calls a sound or an effect. The effects and the sounds are the reference's (commit f901589): fxJuice, addMat, fxGlint and
// the Call's pulse in index.html, src/sound/blips.mjs and src/render/effects.mjs. A row stands for every event, in the order of the EV_
// codes (data/codes.mjs): data/effects.test.mjs fails when an event has no row. An event that shows and plays nothing has a row of
// nothing, with its reason beside it.
import {
  EV_COUNT, EV_NONE, EV_MOVED, EV_REFUSED, EV_CALLED, EV_TOOK, EV_PART, EV_DAY_TURNED, EV_SET_OUT, EV_ENTERED, EV_CROSSED, EV_MAP_STEP,
  EV_PUSHED, EV_TOOK_POD,
  EV_TOOK_LEFT, EV_ENDED, EV_FED, EV_READ_PRINTS, EV_CLOSED, EV_WOKE, EV_TOOK_HER, EV_DOCKED, EV_LIFTED, EV_CRATES_TAKEN,
  EV_PROBE_MENDED, EV_TIER_UP,
  EV_MIBI_HOME, EV_CARRY_TOOK,
  EV_CARRY_LEFT, EV_CARRY_REFUSED, EV_POD_RETURNED, EV_PUT_FRUIT, EV_TOOK_FRUIT, EV_TOOK_CHARGE, EV_TOOK_DEW, EV_READ_MARK, EV_TOOK_TUFT,
  EV_PRESSED,
  EV_PLATE_LOST, EV_DUG, EV_DIG_HELP, EV_DIG_FROM, EV_DARK, EV_DARK_REFUSED, EV_STRIKE_LANDED, EV_STORM_FLASH, EV_STRIKE_PLACE, EV_HEARD,
  EV_TELL,
} from './codes.mjs';
import { RING_ENTRIES } from './ring.mjs';

// ---- Sounds: each is a few notes of the synth (sound/synth.mjs), whole numbers in a table.
// A note is a row [voice, hz, hz_to, at, ms, gain, attack, release]: the voice (VOICE_*), the pitch at its start (a noise's clock), the
// pitch at its end (0: no slide), its start after the sound is asked, its length, its gain in thousandths of full scale, and its rise and
// fall in ms. The reference's blips are square notes (voice 2) that fall to nothing over their length. Each next note of a blip starts at
// four fifths of the length of the one before.
export const SND_NONE = 0;
export const SND_FRUIT = 1;         // fruit picked up
export const SND_POD = 2;           // a pod taken
export const SND_SLAB = 3;          // a slab pushed
export const SND_FEED = 4;          // a Loika fed
export const SND_TALLY_POD = 5;     // a pod counted in the end tally: a knock
export const SND_TALLY_SETTLE = 6;  // the tally's count has settled
export const SND_STONE = 7;         // a stone's charge drawn
export const SND_CUP = 8;           // a cup of dew taken
export const SND_TUFT = 9;          // a tuft picked up
export const SND_PRESS = 10;        // fruit pressed on a stone or tree
export const SND_STRIKE = 11;       // a strike mark read
export const SND_PRINTS = 12;        // her prints read (fxJuice prints)
export const SND_TELL = 13;         // a wild one's tell: two quiet notes, the second a step higher (tell_a)
export const SND_STEP = 14;         // a step: one soft tick (steps_a); the tick's noise clock alternates in sound/sound.mjs
export const SND_STRIKE_LAND = 15;  // a strike lands: the crack and the roll (the strike rows of weather_c)
export const SND_DOCK = 16;         // the Companion seated on the Dock: a falling note, then two rising (dock_a)
export const SND_HATCH = 17;        // a pod opened: a crackle, then four rising notes (hatch_a); the Station's page asks for it
export const SND_PROOF = 18;        // a trait seen through the lens: a tick, then one long note (proof_a); the Station's page asks
export const SND_THEME_OUT = 19;    // the short tune, out: it rises, on the page's first key or tap (theme_c_out)
export const SND_THEME_HOME = 20;   // the short tune, home: it falls after the dock's sound (theme_c_home)
export const SND_CALL = 21;         // the Call: one soft round note that opens upward, like the ring it draws
export const SND_COUNT = 22;        // the sounds with rows above
// Two sounds made from a number the asker gives, not from a row: the tally's tick (a pitch from its row and count) and a raindrop (a
// pitch from the page's own random).
export const SND_TICK = 22;
export const SND_DROP = 23;
export const THEME_HOME_AT = 400;   // the dock's sound is 320 ms long; the tune that follows it starts here, one beat of quiet after

export const VOICE_PULSE_12 = 0;
export const VOICE_PULSE_25 = 1;
export const VOICE_SQUARE = 2;
export const VOICE_TRIANGLE = 3;
export const VOICE_NOISE = 4;
export const VOICE_NOISE_SHORT = 5;

export const SND_NOTES_MAX = 13;   // the tune's: seven of the tune, three of its bass, three of its under line
export const SND_FIRST = [0, 0, 1, 4, 6, 8, 10, 13, 15, 17, 19, 21, 23, 25, 27, 28, 30, 33, 41, 43, 56, 69]; // each sound's first note
export const SND_LEN = [0, 1, 3, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 1, 2, 3, 8, 2, 13, 13, 1];
export const SND_ROWS = [
  [2, 500, 0, 0, 70, 12, 0, 70],   // FRUIT
  [2, 262, 0, 0, 80, 12, 0, 80], [2, 392, 0, 64, 80, 12, 0, 80], [2, 523, 0, 128, 110, 12, 0, 110],   // POD
  [2, 130, 0, 0, 110, 12, 0, 110], [2, 98, 0, 88, 90, 12, 0, 90],   // SLAB
  [2, 500, 0, 0, 70, 12, 0, 70], [2, 700, 0, 56, 70, 12, 0, 70],   // FEED
  [2, 110, 0, 0, 70, 12, 0, 70], [2, 82, 0, 56, 90, 12, 0, 90],   // TALLY_POD
  [2, 392, 0, 0, 90, 12, 0, 90], [2, 523, 0, 72, 90, 12, 0, 90], [2, 659, 0, 144, 150, 12, 0, 150],   // TALLY_SETTLE
  [2, 330, 0, 0, 60, 12, 0, 60], [2, 660, 0, 48, 90, 12, 0, 90],   // STONE
  [2, 520, 0, 0, 60, 12, 0, 60], [2, 660, 0, 48, 70, 12, 0, 70],   // CUP
  [2, 440, 0, 0, 60, 12, 0, 60], [2, 550, 0, 48, 70, 12, 0, 70],   // TUFT
  [2, 392, 0, 0, 60, 12, 0, 60], [2, 588, 0, 48, 90, 12, 0, 90],   // PRESS
  [2, 700, 0, 0, 50, 12, 0, 50], [2, 900, 0, 40, 80, 12, 0, 80],   // STRIKE
  [2, 600, 0, 0, 50, 12, 0, 50], [2, 450, 0, 40, 70, 12, 0, 70],   // PRINTS
  [3, 988, 0, 0, 70, 11, 3, 60], [3, 1109, 0, 110, 150, 10, 3, 140],   // TELL
  [4, 5500, 0, 0, 12, 5, 0, 12],   // STEP (a second tick pitch, 4500, is SND_STEP_ALT)
  [4, 9000, 0, 0, 35, 7, 0, 30], [4, 2800, 1800, 20, 750, 11, 5, 720],   // STRIKE_LAND: the crack, then the roll falling
  [3, 520, 400, 0, 60, 14, 2, 58], [1, 659, 0, 70, 90, 10, 4, 80], [1, 988, 0, 150, 170, 9, 4, 160],   // DOCK
  [5, 7000, 0, 0, 15, 8, 0, 15], [5, 6000, 0, 130, 15, 9, 0, 15], [5, 8000, 0, 220, 15, 10, 0, 15], [3, 523, 0, 320, 110, 12, 3, 100],
  [3, 659, 0, 400, 110, 12, 3, 100], [3, 784, 0, 480, 110, 12, 3, 100], [3, 1047, 0, 560, 320, 12, 3, 310],
  [0, 1047, 0, 560, 320, 4, 3, 310],   // HATCH
  [4, 2500, 0, 0, 40, 13, 0, 40], [3, 880, 0, 30, 280, 11, 3, 270],   // PROOF
  // THEME_OUT: one motif told two ways, in G; the tune on a 25% pulse, a bass on a 12.5% pulse, a soft triangle under
  [1, 784, 0, 0, 160, 8, 4, 120], [1, 880, 0, 170, 160, 8, 4, 120], [1, 988, 0, 340, 160, 8, 4, 120], [1, 1175, 0, 510, 330, 8, 4, 248],
  [1, 988, 0, 850, 160, 8, 4, 120], [1, 1175, 0, 1020, 160, 8, 4, 120], [1, 1319, 0, 1190, 1010, 8, 4, 758],
  [0, 196, 0, 0, 670, 6, 6, 570], [0, 294, 0, 680, 670, 6, 6, 570], [0, 262, 0, 1360, 840, 6, 6, 714],
  [3, 587, 0, 0, 670, 4, 30, 402], [3, 494, 0, 680, 670, 4, 30, 402], [3, 784, 0, 1360, 840, 4, 30, 504],
  // THEME_HOME: the same motif falling; every note THEME_HOME_AT later, so the dock's sound is over before it begins
  [1, 1319, 0, 400, 160, 8, 4, 120], [1, 1175, 0, 570, 160, 8, 4, 120], [1, 988, 0, 740, 160, 8, 4, 120], [1, 880, 0, 910, 330, 8, 4, 248],
  [1, 988, 0, 1250, 160, 8, 4, 120], [1, 880, 0, 1420, 160, 8, 4, 120], [1, 784, 0, 1590, 1010, 8, 4, 758],
  [0, 262, 0, 400, 670, 6, 6, 570], [0, 294, 0, 1080, 670, 6, 6, 570], [0, 196, 0, 1760, 840, 6, 6, 714],
  [3, 784, 0, 400, 670, 4, 30, 402], [3, 740, 0, 1080, 670, 4, 30, 402], [3, 587, 0, 1760, 840, 4, 30, 504],
  // CALL: pressed dozens of times a walk, so one triangle note at the step tick's gain, a fourth up from 330 Hz, 130 ms
  [3, 330, 440, 0, 130, 5, 25, 70],
];
export const SND_STEP_ALT = 4500;   // every other step's tick has this noise clock, the first has SND_ROWS' 5500 (left and right differ)
export const SND_TICK_GAIN = 12;     // the tally tick's gain and the drop's, in thousandths
export const SND_DROP_GAIN = 4;
export const SND_DROP_MS = 30;       // a raindrop: a triangle that falls to 3/4 of its pitch in this time
export const SND_DROP_REL = 28;
export const RAIN_DROP_HZ = 900;     // its pitch is drawn from RAIN_DROP_HZ up to RAIN_DROP_HZ + RAIN_DROP_SPAN
export const RAIN_DROP_SPAN = 700;
export const RAIN_GAP_MIN_MS = 200;  // and the gap to the next drop from this up to + RAIN_GAP_SPAN_MS
export const RAIN_GAP_SPAN_MS = 400;
export const TICK_HZ = 520;         // the tally's tick for row r and count n: TICK_HZ + r * TICK_ROW + n * TICK_COUNT hertz, TICK_MS long
export const TICK_ROW = 120;
export const TICK_COUNT = 40;
export const TICK_MS = 40;

// ---- Effects: what an event shows. The flags say which, AT_ where
export const FXF_BURST = 1;         // the burst at the thing: four frames of 80 ms, a ring and eight ticks, cream then dashed amber
export const FXF_FLOAT = 2;         // the +N (or the pod's icon) that rises over the thing, and the counter it fed
export const FXF_GLINT = 4;         // the find's glint where the thing lies, 900 ms
export const FXF_PULSE = 8;         // the Call's ring sweeping out from him, 300 ms
export const FXF_BUMP = 16;         // the pawn jitters, 160 ms
export const FXF_GLINT_PODS = 32;   // a glint at every pod the Call reached, 350 ms after it
export const FXF_RING_HEARD = 128;  // the carry ring shows its heard picture for a beat (data/ring.mjs RING_HEARD_MS)
export const FXF_FLASH = 64;       // the tiles the Call lifted show bright in the top bar's corner map, three burst frames

const AT_NONE = 0;
export const AT_PAWN = 1;           // his tile
export const AT_FRONT = 2;          // the tile he faces
export const AT_BUSH = 3;           // the bush of the place's list the event's b names
export const AT_SLAB_LEFT = 4;      // the tile the pushed slab (a) just left, when something lay under it (b)
export const AT_LOIKA = 5;          // the wild Loika the event's a names
export const AT_TILE = 6;           // the tile (a, b) of the event

export const BURST_MS = 320;
export const BURST_FRAME_MS = 80;
export const BURST_R0 = 8;          // the ring's radius at its first frame, 7 more each frame
export const FLASH_FRAMES = 3;      // the corner map's flash is this many frames of the burst's rate: 240 ms
export const FLASH_MS = FLASH_FRAMES * BURST_FRAME_MS;
export const BURST_R_STEP = 7;
export const BURST_TICK_N = 8;
export const FLOAT_MS = 1200;
export const FLOAT_RISE_MS = 60;    // it rises a pixel every 60 ms, to 12
export const FLOAT_RISE_MAX = 12;
export const FLOAT_BLINK_FROM = 960; // it blinks out from here, every 80 ms
export const FLOAT_BLINK_MS = 80;
export const GLINT_MS = 900;
export const GLINT_CALL_DELAY_MS = 350;
export const PULSE_MS = 300;
export const BUMP_MS = 160;
export const BUMP_STEP_MS = 40;
export const POP_MS = 1000;         // the bracket round the counter that rose
export const COUNT_STEP_MS = 90;    // a counter climbs a number each 90 ms
export const COUNT_FLASH_MS = 260;
export const FX_ENTRY_GLINT = 0;           // the effects' pack (baked/pack/fx.pack): the glint, then the supplies' icons (MAT_COUNT)
export const FX_ENTRY_ICON = 1;
// After the icons: the six bubbles (BUBBLE_*, in that order), the wet drop, the settle's pip lit and unlit.
export const BUBBLE_NOTICE = 0;    // "!" over a creature that has noticed him
export const BUBBLE_SETTLE = 1;    // the "..." of a creature settling
export const BUBBLE_PARTNER = 2;   // "~", the partner's cue: over each wild one her calm reaches (render/wild-marks.mjs)
export const BUBBLE_FRUIT = 3;     // a creature that takes the fruit he carries, or goes for it
export const BUBBLE_CURIOUS = 4;   // the two paws walking toward him over a curious creature
export const BUBBLE_SLEEP = 5;     // the one "z" over a creature asleep in the open
export const BUBBLE_N = 6;
export const FX_ENTRY_BUBBLE = 4;
export const FX_ENTRY_DROP = 10;
export const FX_ENTRY_PIP_ON = 11;
export const FX_ENTRY_PIP_OFF = 12;
export const FX_ENTRY_RING = 13;   // then the carry ring's frames (data/ring.mjs): for each radius, its calm pictures and its heard one
export const FX_ENTRIES = FX_ENTRY_RING + RING_ENTRIES;
export const FX_NOTHING = 256;      // a clear pixel of the baked glint and icons
export const FX_BURST_MAX = 8;
export const FX_FLOAT_MAX = 8;
export const FX_GLINT_MAX = 16;
export const FX_PSTRIKE_MAX = 2;   // strikes alive in the place at once (380 ms): a stray and a warned one land in the same action at most
export const FX_MAPFLASH_MAX = 4;   // flashes of the band alive on the map at once (a beat each, 300 ms)
export const WILD_TWEEN_MS = 170;   // a wild one slides to her new tile in this time, her step frames in its two halves
export const WILD_ALERT_MS = 417;   // her alert frames: the first for this long, then the second while she stays alert
// A Tuikis drinking at a cup is drawn this many pixels toward it (her nose meets the rim): east or west, and north or south.
export const WILD_DRINK_LEAN_X = 20;
export const WILD_DRINK_LEAN_Y = 12;
export const WICKLE_DRINK_LEAN_X = 20;   // the Wickle's drink frames stand 20 px from the cup: her face meets its rim (art 12-23)
export const WILD_EAT_MS = 417;   // her eat frames play once through, one each this many ms from when she began to eat, the last held
export const WILD_SHAKE_MS = 170;   // her four shake frames change every this many ms, in a loop
export const WILD_FLINCH_MS = 500;   // her flinch frame is held this long from when a strike is warned near her, then her idle
export const WILD_SNIFF_MS = 250;   // while an Untuva tells, her idle-0 and her sniff frame swap every this many ms: twice a second each
export const WILD_SNIFF_HOLD_MS = 1200;   // and the swap runs at least this long from when her tell began, however fast he presses
export const WILD_PLANTED_MS = 300;   // her setting frame shows this long as she plants herself and as she lets go; the held one between
export const WILD_EMBER_MS = 600;   // a glowing Tuikis's tail ember rises to full, and sinks back, in this long (dusk, night)
export const WILD_DIG_MS = 600;   // each of a Rupar's three digs shows at least this long, whatever the actions (render/dig.mjs)
export const WILD_GROUND_MS = 150;   // a Rupar's first three go-to-ground pictures change every this many ms, then the hole that stays
export const WILD_FLEE_MS = 100;   // her four flee frames change every this many ms, in a loop, while she dashes
export const WILD_FLUTTER_FLEE_MS = 55;   // the Peplos's flutter frames change this fast, in a loop, while she flees (her walk's, faster)
export const WILD_SETTLED_MS = 1200;   // her two settled frames change every this many ms, in a loop, while she is settled
export const PARTNER_BOB_MS = 300;   // the partner Peplos's bounce changes her bob frame every this many ms, in a loop, while she bounces
export const WILD_WALK_MS = 85;   // her walk frames change every this many ms: one a half of a step
export const PAWN_TWEEN_MS = 110;       // the pawn slides to his new tile in this time after a tapped step (the reference's tween of RT.pl)
export const PAWN_WALK_TWEEN_MS = 150;  // and in this time for a step of a held arrow, drawn stand and step frame in turn
export const PAWN_FRAME_MS = 75;        // the held arrow's frame changes every this many ms of the slide
// her idle bob: a pixel down every 2 / 2.4 seconds, in cycles of this many ms (12 whole cycles, so the clock's wrap keeps the beat)
export const WILD_BOB_MS = 5000;
export const WILD_BOB_RATE = 12;
export const WILD_BOB_ID = 1850;    // each Loika's beat is moved on by her id: 0.37 of a beat
export const WILD_JIGGLE_RATE = 16;   // the shake, a full belly and the glow move her a pixel left, then right, 16 times a second

// A row: the event, its sound, its effect flags, where the effect stands. The reason a row is empty stands beside it.
export const EVENT_ROWS = [
  [EV_NONE, SND_NONE, 0, AT_NONE],            // nothing happened
  // a step: the reference's walk makes no sound and no burst (the pawn's creep is drawn from the state); the Companion adds a soft tick
  [EV_MOVED, SND_STEP, 0, AT_NONE],
  [EV_REFUSED, SND_NONE, FXF_BUMP, AT_PAWN],  // blocked: the pawn jitters (the reference's FX.bumpAt), no sound
  [EV_CALLED, SND_CALL, FXF_PULSE | FXF_GLINT_PODS | FXF_FLASH, AT_PAWN],   // the Call: its ring, glints and corner flash, and one soft note
  [EV_TOOK, SND_FRUIT, FXF_BURST, AT_BUSH],   // the fruit from the bush
  [EV_PART, SND_NONE, 0, AT_NONE],            // the day moved on: the light tables and the day strip show it
  [EV_DAY_TURNED, SND_NONE, 0, AT_NONE],      // a night passed: the cards' own screens
  [EV_SET_OUT, SND_NONE, 0, AT_NONE],         // the map's own screen
  [EV_ENTERED, SND_NONE, 0, AT_NONE],         // a new place's picture
  [EV_CROSSED, SND_NONE, 0, AT_NONE],         // an edge crossed: the reference's slide is the camera's
  [EV_MAP_STEP, SND_NONE, 0, AT_NONE],        // the map's cursor
  [EV_PUSHED, SND_SLAB, FXF_BURST | FXF_GLINT, AT_SLAB_LEFT],   // a slab pushed: the find's burst and glint on the ground it left
  [EV_TOOK_POD, SND_POD, FXF_BURST | FXF_FLOAT, AT_FRONT], // a pod into the case: the burst and the pod's chip
  // what a pushed slab left: the +N over the tile and the counter it feeds (the reference's addMat; its slab sound was the push's)
  [EV_TOOK_LEFT, SND_NONE, FXF_FLOAT, AT_FRONT],
  [EV_ENDED, SND_NONE, 0, AT_NONE],           // the expedition ended: the tally's own sounds play as it counts (sound/sound.mjs)
  [EV_FED, SND_FEED, FXF_BURST, AT_LOIKA],    // fruit from his hand to hers
  [EV_CLOSED, SND_NONE, 0, AT_NONE],          // her token gave way to her pod at dusk: the reference shows it by the picture alone
  [EV_WOKE, SND_NONE, 0, AT_NONE],            // her pod opened at first light: the picture alone
  // her pod into the case: the reference takes it as any pod (its chip names her)
  [EV_TOOK_HER, SND_POD, FXF_BURST | FXF_FLOAT, AT_FRONT],
  [EV_DOCKED, SND_DOCK, 0, AT_NONE],          // the Station's own page takes over: the dock's sound
  [EV_LIFTED, SND_NONE, 0, AT_NONE],
  [EV_CRATES_TAKEN, SND_NONE, 0, AT_NONE],
  [EV_PROBE_MENDED, SND_NONE, 0, AT_NONE],
  [EV_TIER_UP, SND_NONE, 0, AT_NONE],
  [EV_MIBI_HOME, SND_NONE, 0, AT_NONE],
  [EV_CARRY_TOOK, SND_NONE, 0, AT_NONE],
  [EV_CARRY_LEFT, SND_NONE, 0, AT_NONE],
  [EV_CARRY_REFUSED, SND_NONE, 0, AT_NONE],
  [EV_POD_RETURNED, SND_NONE, 0, AT_NONE],
  // fruit put down: the reference's putDown makes no burst and no sound (its once-only help note is the notes' own)
  [EV_PUT_FRUIT, SND_NONE, 0, AT_NONE],
  // a fruit of the ground into the hand: the bush's burst and sound at its tile (fxJuice 'fruit')
  [EV_TOOK_FRUIT, SND_FRUIT, FXF_BURST, AT_TILE],
  // a stone's charge: fxJuice('stone') and addMat's +N over the stone (a = the supply, b = how much)
  [EV_TOOK_CHARGE, SND_STONE, FXF_BURST | FXF_FLOAT, AT_FRONT],
  [EV_TOOK_DEW, SND_CUP, FXF_BURST | FXF_FLOAT, AT_FRONT],       // a cup's dew: fxJuice('cup')
  [EV_READ_MARK, SND_STRIKE, FXF_BURST | FXF_FLOAT, AT_FRONT],   // a strike mark read: fxJuice('strike')
  [EV_TOOK_TUFT, SND_TUFT, FXF_BURST | FXF_FLOAT, AT_FRONT],     // a tuft picked up: fxJuice('tuft')
  // fruit pressed on a stone or tree: fxJuice('press'), the burst and the +N at the thing pressed on
  [EV_PRESSED, SND_PRESS, FXF_BURST | FXF_FLOAT, AT_FRONT],
  // a plate lost (shieldHit): no sound or burst of its own; the top bar blinks the plate's fill 700 ms (ui/screen.mjs) and the input stops
  // a held walk and waits 250 ms (input/)
  [EV_PLATE_LOST, SND_NONE, 0, AT_NONE],
  // the Probe goes dark (goDark): the reference's goDark makes no sound or burst, only its line (and stopRepeat, which the
  // plate lost before it already did)
  [EV_DARK, SND_NONE, 0, AT_NONE],         
  // a dark Probe refuses a take, the Call or an offer (darkRefuse): the pawn bumps (FX.bumpAt), nothing else
  [EV_DARK_REFUSED, SND_NONE, FXF_BUMP, AT_PAWN],
  // a strike landed on the map: the map's flash on its cell (render/mapstrike.mjs, 380 ms), made by main-fx.mjs from the event's cell; the
  // reference plays no sound for it; the Companion adds the crack and the roll, played only while he walks (main-fx.mjs)
  [EV_STRIKE_LANDED, SND_STRIKE_LAND, 0, AT_NONE],
  // her prints read: the burst and the sound at the print's tile (fxJuice 'prints'); no +N, the reference's row has no counter
  [EV_READ_PRINTS, SND_PRINTS, FXF_BURST, AT_TILE],
  // the band's flash of a beat: a cream outline on its cell of the map for MAPFLASH_MS (render/mapflash.mjs), made by main-fx.mjs
  // from the event's cell; no sound
  [EV_STORM_FLASH, SND_NONE, 0, AT_NONE],
  // a strike landed on a tile of the place: the bolt and the ring at it (render/weather.mjs, 380 ms), kept by main-fx.mjs from the
  // event's tile; the reference plays no sound for it
  [EV_STRIKE_PLACE, SND_NONE, 0, AT_NONE],
  // a wild one heard his step or his staying: the carry ring turns to its heard picture for a beat
  // (no sound: the bubble over her is her own)
  [EV_HEARD, SND_NONE, FXF_RING_HEARD, AT_LOIKA],
  // a wild one turned alert before a habit and her tell was said: two quiet notes (the Companion's own; the reference has none)
  [EV_TELL, SND_TELL, 0, AT_NONE],
  // a Rupar went to ground on a fresh hole: her three pictures play on it (render/holes.mjs), kept by render/fx.mjs from the event's tile
  [EV_DUG, SND_NONE, 0, AT_NONE],
  // his Rupar began to dig a way up or down a bank: her three digs show (render/dig.mjs), kept by main-fx.mjs from the event
  [EV_DIG_HELP, SND_NONE, 0, AT_NONE],
  // the tile she stood on at that press: her walk to the bank starts there (render/dig.mjs)
  [EV_DIG_FROM, SND_NONE, 0, AT_NONE],
];

// The row of each event as three arrays by event code (the form a C port keeps in flash).
export const EVENT_SOUND = new Uint8Array(EV_COUNT);
export const EVENT_FLAGS = new Uint8Array(EV_COUNT);
export const EVENT_AT = new Uint8Array(EV_COUNT);
for (let i = 0; i < EVENT_ROWS.length; i++) {
  const r = EVENT_ROWS[i];
  EVENT_SOUND[r[0]] = r[1];
  EVENT_FLAGS[r[0]] = r[2];
  EVENT_AT[r[0]] = r[3];
}

// The events whose a is a supply and b how much of it came in: the +N over the thing and the bracket
// round the counter that rose (render/fx.mjs).
export const EVENT_TAKES = new Uint8Array(EV_COUNT);
for (const kind of [EV_TOOK_LEFT, EV_TOOK_CHARGE, EV_TOOK_DEW, EV_READ_MARK, EV_TOOK_TUFT, EV_PRESSED]) EVENT_TAKES[kind] = 1;
