// Her page: where each piece stands (the reference's drawHer and faceFrame, commit f901589, on its 450 x 600 screen) and the codes of
// what she says. Plain numbers only.
import { HINT_FRUIT } from './diet.mjs';
import { SP_LOIKA, SP_UNTUVA, SP_TUIKIS, SP_PEPLOS, SP_AZKON, SP_WICKLE, SP_RUPAR, SP_TULIKO } from './species.mjs';

// The state line (the reference's herState): none, fed today, asleep in her pod, her pod in the Case.
export const HER_STATE_NONE = 0;
export const HER_STATE_FED = 1;
export const HER_STATE_ASLEEP = 2;
export const HER_STATE_CASE = 3;
export const HER_STATE_HOME = 4;      // her pod went home in a crate: "Gone home · day N"

// Whether a named wild Loika shows the saddle, as her page keeps the answer once asked (the reference's S.looks: 0 or 1 for an id, unknown
// until asked). The answer comes from the baked table data/coat.mjs and, once kept, is never asked again.
export const LOOKS_UNKNOWN = 0;
export const LOOKS_PLAIN = 1;
export const LOOKS_SADDLE = 2;

// Her own pod (the reference's S.own): none yet, lying at her bed, in the Case, gone home in a crate.
export const HER_POD_NONE = 0;
export const HER_POD_BED = 1;
export const HER_POD_CASE = 2;
export const HER_POD_HOME = 3;

// Her page's own places.
export const HER_NAME_X = 22;
export const HER_NAME_Y = 74;
export const HER_RULE_Y = 104;
export const HER_CUT_X = 22;
export const HER_CUT_Y = 114;
export const HER_TEXT_X = 134;
export const HER_TEXT_Y = 116;
export const HER_TEXT_W = 296;
export const HER_LINE_H = 24;
export const HER_NAME_ROOM = 400;      // alone; 300 when more than one Loika is met
export const HER_NAME_ROOM_MANY = 300;
export const HER_LINES_MAX = 8;
// The reference's drawHer (f901589 index.html 6823-6852): the count "2 of 3" ends at x 430 on the name's row; her kind stands
// beside her name at y 80 when it fits in the room, else it takes the first row of the text column; her own pod waits below
// the text, never above y 214 (under her picture), as a clay dot of radius 7 at x 30 and its line at x 46.
export const HER_COUNT_X = 430;
export const HER_COUNT_Y = 80;
export const HER_KIND_Y = 80;
export const HER_KIND_GAP = 16;        // between her name and her kind
export const HER_KIND_ROOM = 430;      // the room for the kind beside the name; 340 when several are met (the count takes the right)
export const HER_KIND_ROOM_MANY = 340;
export const HER_KIND_PAGE_ROOM = 320;   // a kind's page: its words beside the name end here, the count "kind 1 of 4" takes the right
export const HER_POD_MIN_Y = 214;
export const HER_POD_GAP = 2;
export const HER_POD_DOT_X = 30;
export const HER_POD_DOT_DY = 9;
export const HER_POD_TEXT_X = 46;
// What he has been shown of her habits (the reference's drawHer, 6841-6849): a block of 46 for each habit noted, in the order shake, calm,
// sleep: its name at x 22, the keepsake's word ending at x 430, and under them three squares of 10 (filled teal when got, else a clay
// ring) each followed by its word, 26 below the name (the word 22 below it, 16 right of its square, 18 before the next square).
export const HER_BLOCK_MAX = 3;
// A bit of her page's record of a habit (above REC_SHARP_FACE's 64): her keepsake of it is still in the Case.
export const HER_HABIT_HELD = 128;
export const HER_BLOCK_X = 22;
export const HER_BLOCK_RIGHT = 430;
export const HER_BLOCK_STEP = 46;
// A block whose name and keepsake do not fit side by side puts the keepsake on its own line below the name: this much taller.
export const HER_BLOCK_LINE = 22;
// The least space between a habit's name and its keepsake at the right.
export const HER_BLOCK_SPACE = 6;
export const HER_BLOCK_SQUARE_X = 30;
export const HER_BLOCK_SQUARE_Y = 26;
export const HER_BLOCK_SQUARE = 10;
export const HER_BLOCK_WORD_DX = 16;
export const HER_BLOCK_WORD_DY = 22;
export const HER_BLOCK_GAP = 18;
// Where she keeps (the reference's drawHer, 6853-6858): the header at x 22, a sand rule 22 below it, then a row for each haunt every 24,
// drawn no lower than y 542; the day's picture of the row's
// first part stands at x 22 (28 x 28, 4 above the row), the words at x 58 within 330.
export const HER_KEEP_X = 22;
export const HER_KEEP_ROW_X = 58;
export const HER_KEEP_ROW_ROOM = 330;
// One line under the header from the first meeting (as soon as she has a page): how her kind comes to him (the editor's words,
// bus aedaa91c2a). A kind with no word has no line. The Loika sleeps at her bed, a haunt of her own
// (rules/bed.mjs, rules/night.mjs close_into_pod); the Rupar's morning meal at her bush ends with no nap (round.mjs round_meal_end),
// she naps where she ate a fruit he put down (seek.mjs seek_eat_act).
// The Tuliko and the Wickle take to him, for a whole airing or
// gaze watched makes her a pod that night (rules/air.mjs night_scene_bond); the Tuliko never settles (SP_SETTLE is 0).
export const WORD_HER_HOW = new Map([
  [SP_LOIKA, 'Eats from the hand · sleeps at her bed'],
  [SP_UNTUVA, 'Naps after her own meal · a short nap'],
  [SP_TUIKIS, 'Shy · at dusk keep still, 3 steps off'],
  [SP_AZKON, 'Eats fruit left beside her · then naps'],
  [SP_RUPAR, 'Eats fruit left beside her · then naps'],
  [SP_PEPLOS, 'Dawn or fog · keep still, 3 steps off'],
  [SP_WICKLE, 'Gazes at dusk · takes to you if watched'],
  [SP_TULIKO, 'Airs after rain · takes to you if watched'],
]);
export const HER_KEEP_HOW_ROOM = 418;   // the line of how her kind comes: x 22 to x 440, 4 short of the paper's edge
export const HER_KEEP_PAW_X = 408;
export const HER_KEEP_LINE_H = 24;
export const HER_KEEP_END_Y = 542;
// The block "Her young may land" (rules/young.mjs): below where she keeps, a heading at x 22 and two bars of seven steps. A bar is a
// clay frame 331 x 14 at x 92 with seven cells 45 wide and 2 apart inside it; the cells of the part where her pod can fall are teal, the
// others paper. The bar's name stands at x 22 beside it and the words of its two ends under it, 16 below its top. The second bar is
// YOUNG_BAR_STEP below the first, and the block takes YOUNG_H from the heading to the last words.
export const YOUNG_STEPS = 7;           // the steps of a bar
export const YOUNG_X = 22;
export const YOUNG_BAR_X = 92;
export const YOUNG_CELL = 45;
export const YOUNG_CELL_GAP = 2;
export const YOUNG_BAR_H = 14;
export const YOUNG_BAR_RIGHT = 423;
export const YOUNG_HEAD_GAP = 4;        // below where she keeps
export const YOUNG_BAR_Y = 24;          // the first bar's top, below the heading's
export const YOUNG_BAR_STEP = 40;       // from one bar to the next
export const YOUNG_WORD_DY = 16;        // the end words, below the bar's top
export const YOUNG_NAME_DY = -3;        // the bar's name, against its top
export const YOUNG_H = 96;              // the block's height, heading to the last words
// Sharpening a bar with Data (rules/sharpen.mjs): what one costs and how many a game day allows.
export const SHARPEN_PRICE = 1;
export const SHARPEN_PER_DAY = 2;
export const SHARP_DONE = 0;
export const SHARP_NOTHING = 1;   // no noted habit has an empty square of that bar
export const SHARP_TWICE = 2;     // the day's sharpenings are used
export const SHARP_SHORT = 3;     // less Data carried than the price
// What her page's pad is on: "Find her" (the check button as before), or one of the two bars.
export const HER_FOCUS_FIND = 0;
export const HER_FOCUS_TINT = 1;
export const HER_FOCUS_EYES = 2;

// Where a kind that keeps places of its own is, by part of day, on her page (rules/her.mjs keeps_fill): its row of WORD_HER_HAUNT for dawn,
// morning, midday, afternoon, dusk and night. Drawn from the kind's table, so nothing is saved. The Peplos: where the dew is, her flowers,
// and asleep at them (the editor's words, design 12-22: the shorter form, the longer one is cut off on her page). The Azkon:
// out among the rocks at dawn and in the morning, by her rocks by day, and from dusk asleep at her rock (the editor's words, design 12-22).
export const HAUNT_CUP = 8;
export const HAUNT_FLOWERS = 9;
export const HAUNT_ROOST = 10;
export const HAUNT_ROCKS = 11;
export const HAUNT_SLEEP_ROCK = 12;
export const HAUNT_AMONG_ROCKS = 13;
// The Wickle: where the dew is, in her grass, where her grass ends at dusk, and asleep in her grass.
export const HAUNT_GRASS = 14;
export const HAUNT_EDGE = 15;
export const HAUNT_GRASS_ROOST = 16;
// The Tuliko (the editor's words, true wherever she lives): out in the wood (her bush or her leaves), out in the open (her edge
// or her glade), and asleep in the wood (by her trunk where a tree stands in the place, else a quiet spot).
export const HAUNT_LEAVES = 17;
export const HAUNT_OPEN = 18;
export const HAUNT_TRUNK = 19;
// The Rupar (her day: rules/sites-rupar.mjs): at her hole at dawn, dusk and night, at a fruit bush in the morning, in the sun at midday
// (her slats), at her bank in the afternoon. The Tuikis: where the dew is (her cup) at dawn and in the morning, by her stones by day,
// and asleep at her burrow from dusk.
// The words already in the table serve the rest: the fruit bush (HINT_FRUIT) and the cup (HAUNT_CUP).
export const HAUNT_HOLE = 21;
export const HAUNT_SUN = 22;
export const HAUNT_BANK = 23;
export const HAUNT_BURROW_SLEEP = 24;
export const HAUNT_HER_STONES = 25;   // 'among the stones' (HINT_STONES) is 332 wide, 2 over the row's room
export const HER_PLACES_OF_KIND = new Map([
  [SP_PEPLOS, [HAUNT_CUP, HAUNT_CUP, HAUNT_FLOWERS, HAUNT_FLOWERS, HAUNT_ROOST, HAUNT_ROOST]],
  [SP_AZKON, [HAUNT_AMONG_ROCKS, HAUNT_AMONG_ROCKS, HAUNT_ROCKS, HAUNT_ROCKS, HAUNT_SLEEP_ROCK, HAUNT_SLEEP_ROCK]],
  [SP_WICKLE, [HAUNT_CUP, HAUNT_CUP, HAUNT_GRASS, HAUNT_GRASS, HAUNT_EDGE, HAUNT_GRASS_ROOST]],
  [SP_TULIKO, [HAUNT_LEAVES, HAUNT_OPEN, HAUNT_LEAVES, HAUNT_OPEN, HAUNT_TRUNK, HAUNT_TRUNK]],
  [SP_RUPAR, [HAUNT_HOLE, HINT_FRUIT, HAUNT_SUN, HAUNT_BANK, HAUNT_HOLE, HAUNT_HOLE]],
  [SP_TUIKIS, [HAUNT_CUP, HAUNT_CUP, HAUNT_HER_STONES, HAUNT_HER_STONES, HAUNT_BURROW_SLEEP, HAUNT_BURROW_SLEEP]],
]);
