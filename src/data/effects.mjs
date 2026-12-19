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
  EV_PLATE_LOST, EV_DARK, EV_DARK_REFUSED, EV_STRIKE_LANDED, EV_STORM_FLASH, EV_STRIKE_PLACE, EV_HEARD,
} from './codes.mjs';
import { RING_ENTRIES } from './ring.mjs';

// ---- Sounds: short square-wave blips, [Hz, ms] notes; each next note starts at four fifths of the one before (the reference's playNotes)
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
export const SND_COUNT = 13;        // (the tally's ticks are made from the row and the count: sound/sound.mjs)

export const SND_NOTES_MAX = 3;
export const SND_FIRST = [0, 0, 1, 4, 6, 8, 10, 13, 15, 17, 19, 21, 23];   // the first note of each sound in SND_HZ and SND_MS
export const SND_LEN = [0, 1, 3, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2];
export const SND_HZ = [
  500, 262, 392, 523, 130, 98, 500, 700, 110, 82, 392, 523, 659, 330, 660, 520, 660, 440, 550, 392, 588, 700, 900, 600, 450,
];
export const SND_MS = [70, 80, 80, 110, 110, 90, 70, 70, 70, 90, 90, 90, 150, 60, 90, 60, 70, 60, 70, 60, 90, 50, 80, 50, 70];
export const SND_STEP_NUM = 4;      // a note starts 4 / 5 of the one before's length after it
export const SND_STEP_DEN = 5;
export const SND_GAIN = 4;          // the reference's gain, in hundredths, ramping to nothing over the note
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
export const AT_SLAB = 4;           // the slab of the place's list the event's a names, where it lies now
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
// After the icons: the five bubbles (data/bubbles.mjs BUBBLE_*, in that order), the wet drop, the settle's pip lit and unlit.
export const BUBBLE_NOTICE = 0;    // "!" over a creature that has noticed him
export const BUBBLE_SETTLE = 1;    // the "..." of a creature settling
export const BUBBLE_PARTNER = 2;   // "~", the partner's cue (no rule sets it yet: its picture is placed, not drawn)
export const BUBBLE_FRUIT = 3;     // a creature that takes the fruit he carries, or goes for it
export const BUBBLE_CURIOUS = 4;   // the two paws walking toward him over a curious creature
export const BUBBLE_N = 5;
export const FX_ENTRY_BUBBLE = 4;
export const FX_ENTRY_DROP = 9;
export const FX_ENTRY_PIP_ON = 10;
export const FX_ENTRY_PIP_OFF = 11;
export const FX_ENTRY_RING = 12;   // then the carry ring's frames (data/ring.mjs): for each radius, its calm pictures and its heard one
export const FX_ENTRIES = FX_ENTRY_RING + RING_ENTRIES;
export const FX_NOTHING = 256;      // a clear pixel of the baked glint and icons
export const FX_BURST_MAX = 8;
export const FX_FLOAT_MAX = 8;
export const FX_GLINT_MAX = 16;
export const FX_PSTRIKE_MAX = 2;   // strikes alive in the place at once (380 ms): a stray and a warned one land in the same action at most
export const FX_MAPFLASH_MAX = 4;   // flashes of the band alive on the map at once (a beat each, 300 ms)
export const WILD_TWEEN_MS = 170;   // a wild one slides to her new tile in this time, her step frames in its two halves
export const WILD_ALERT_MS = 417;   // her alert frames: the first for this long, then the second while she stays alert
export const WILD_DRINK_LEAN_X = 20;   // a Tuikis drinking at a cup is drawn this many pixels toward it, east or west (her nose meets the rim)
export const WILD_DRINK_LEAN_Y = 12;   // and this many for a cup north or south of her
export const WILD_EAT_MS = 417;   // her eat frames play once through, one each this many ms from when she began to eat, the last held
export const WILD_SHAKE_MS = 170;   // her four shake frames change every this many ms, in a loop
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
  // a step: the reference's walk makes no sound and no burst; the pawn's creep is drawn from the state
  [EV_MOVED, SND_NONE, 0, AT_NONE],
  [EV_REFUSED, SND_NONE, FXF_BUMP, AT_PAWN],  // blocked: the pawn jitters (the reference's FX.bumpAt), no sound
  [EV_CALLED, SND_NONE, FXF_PULSE | FXF_GLINT_PODS | FXF_FLASH, AT_PAWN],   // the Call: its ring, glints and corner flash; no sound
  [EV_TOOK, SND_FRUIT, FXF_BURST, AT_BUSH],   // the fruit from the bush
  [EV_PART, SND_NONE, 0, AT_NONE],            // the day moved on: the light tables and the day strip show it
  [EV_DAY_TURNED, SND_NONE, 0, AT_NONE],      // a night passed: the cards' own screens
  [EV_SET_OUT, SND_NONE, 0, AT_NONE],         // the map's own screen
  [EV_ENTERED, SND_NONE, 0, AT_NONE],         // a new place's picture
  [EV_CROSSED, SND_NONE, 0, AT_NONE],         // an edge crossed: the reference's slide is the camera's
  [EV_MAP_STEP, SND_NONE, 0, AT_NONE],        // the map's cursor
  [EV_PUSHED, SND_SLAB, FXF_BURST | FXF_GLINT, AT_SLAB],   // a slab pushed: its burst and glint where it lies now
  [EV_TOOK_POD, SND_POD, FXF_BURST | FXF_FLOAT, AT_FRONT], // a pod into the case: the burst and the pod's chip
  // what a pushed slab left: the +N over the tile and the counter it feeds (the reference's addMat; its slab sound was the push's)
  [EV_TOOK_LEFT, SND_NONE, FXF_FLOAT, AT_FRONT],
  [EV_ENDED, SND_NONE, 0, AT_NONE],           // the expedition ended: the tally's own sounds play as it counts (sound/sound.mjs)
  [EV_FED, SND_FEED, FXF_BURST, AT_LOIKA],    // fruit from his hand to hers
  [EV_CLOSED, SND_NONE, 0, AT_NONE],          // her token gave way to her pod at dusk: the reference shows it by the picture alone
  [EV_WOKE, SND_NONE, 0, AT_NONE],            // her pod opened at first light: the picture alone
  // her pod into the case: the reference takes it as any pod (its chip names her)
  [EV_TOOK_HER, SND_POD, FXF_BURST | FXF_FLOAT, AT_FRONT],
  [EV_DOCKED, SND_NONE, 0, AT_NONE],          // the Station's own page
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
  // reference plays no sound for it
  [EV_STRIKE_LANDED, SND_NONE, 0, AT_NONE],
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
