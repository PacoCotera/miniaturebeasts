// The one place a code meets its words: the check button's label by CHECK_ code, and the message box's line by MSG_ code. A line with no numbers is a text; a line that needs the status record's numbers
// (msg_a, msg_b) or the place's word is a composer. Both tables are as long as the codes (data/codes.mjs), so a code with no entry says nothing; in C they are two arrays indexed by the enum.
// Pure: strings in, strings out.
import {
  CHECK_NEEDS_RAMBLER, CHECK_NEEDS_DIGGER, MSG_BLOCK_WADE, MSG_BLOCK_SCREE, MSG_BLOCK_BANK,
  CHECK_COUNT, CHECK_PICK, CHECK_VEILED, CHECK_FULL, CHECK_SET_OUT, CHECK_ENTER, CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD, CHECK_OFFER, CHECK_TAKE_HER, CHECK_ONE_SLEEPER,
  CHECK_STILL, CHECK_FACE_POD, CHECK_LIFT, MSG_NOTHING_MOVING,
  MSG_COUNT, MSG_CALL_FRUIT, MSG_CALL_NONE, MSG_TOOK_FRUIT, MSG_BLOCK_WATER, MSG_BLOCK_TREE, MSG_BLOCK_STONE, MSG_BLOCK_ROCK, MSG_BLOCK_THING, MSG_BLOCK_VEILED, MSG_BLOCK_LOIKA,
  MSG_DUSK, MSG_NIGHT, MSG_NEW_DAY, MSG_TURN_FRUIT, MSG_TURN_QUIET, MSG_RANGE, MSG_NOT_ABOARD, MSG_CROSS_STEEP, MSG_PLACE_NAMED, MSG_SHORE, MSG_NEXT_DOOR,
  MSG_BLOCK_SLAB, MSG_BLOCK_POD, MSG_SLAB_BUDGE, MSG_PUSH_POD, MSG_PUSH_MAT, MSG_PUSH_FIND, MSG_FULL, MSG_TOOK_POD, MSG_CALL_LEFT, MSG_END_FAR,
  MSG_FED, MSG_DUSK_FED, MSG_NIGHT_FED, MSG_NIGHT_FED_MORE, MSG_NIGHT_WOKEN, MSG_WOKE_SET, MSG_TOOK_HER, MSG_ONE_SLEEPER, MSG_DOCKED, MSG_STATION_HAS, MSG_DOCK_TEACH,
} from '../data/codes.mjs';
import {
  WORD_CHECK_PICK, WORD_CHECK_VEILED, WORD_CHECK_FULL, WORD_CHECK_START, WORD_CHECK_GO_IN, WORD_TOOK_FRUIT,
  WORD_BLOCK_WADE, WORD_BLOCK_SCREE, WORD_BLOCK_BANK, WORD_CHECK_RAMBLER, WORD_CHECK_DIGGER,
  WORD_BLOCK_WATER, WORD_BLOCK_TREE, WORD_BLOCK_STONE, WORD_BLOCK_ROCK, WORD_BLOCK_THING, WORD_BLOCK_VEILED, WORD_BLOCK_LOIKA,
  WORD_TURN_QUIET, WORD_RANGE, WORD_NOT_ABOARD, WORD_CROSS_STEEP, WORD_SHORE,
} from '../data/words.mjs';
import {
  WORD_CHECK_PUSH, WORD_CHECK_TAKE_MAT, WORD_CHECK_TAKE_FIND, WORD_CHECK_POD, WORD_BLOCK_SLAB, WORD_BLOCK_POD, WORD_SLAB_BUDGE, WORD_PUSHED_POD, WORD_TOOK_POD,
} from '../data/hold-words.mjs';
import { WORD_CHECK_OFFER, WORD_CHECK_TAKE_HER, WORD_CHECK_ONE_SLEEPER } from '../data/night-words.mjs';
import { WORD_FACE_STILL, WORD_FACE_POD, WORD_NOTHING_MOVING } from '../data/words.mjs';
import {
  walk_call_fruit, walk_call_none, walk_dusk, walk_night, walk_new_day, walk_turn_fruit,
} from './walk-lines.mjs';
import { lines_map_next_door, lines_map_place_named } from './lines-map.mjs';
import { hold_call_left, hold_push_mat, hold_push_find, hold_full } from './hold-lines.mjs';
import {
  night_fed, night_dusk_fed, night_night_fed, night_night_fed_more, night_night_woken, night_woke_set, night_took_her, night_one_sleeper,
} from './night-lines.mjs';
import { dock_say, dock_station_has } from './dock-lines.mjs';
import { WORD_TEACH_DOCK } from '../data/end-words.mjs';
import { WORD_LIFT_TO_EXPLORE } from '../data/dock-words.mjs';
import { end_lines_far } from './end-lines.mjs';

// The check button's label by code ('' where the button says nothing).
export const CHECK_TEXT = new Array(CHECK_COUNT).fill('');
// The message box's line by code: a text, or '' where the code has a composer or says nothing.
export const MSG_TEXT = new Array(MSG_COUNT).fill('');
// The composer by code, (st, land) to a line, or null where the code has a text.
export const MSG_COMPOSE = new Array(MSG_COUNT).fill(null);

CHECK_TEXT[CHECK_PICK] = WORD_CHECK_PICK;
CHECK_TEXT[CHECK_VEILED] = WORD_CHECK_VEILED;
CHECK_TEXT[CHECK_FULL] = WORD_CHECK_FULL;
CHECK_TEXT[CHECK_NEEDS_RAMBLER] = WORD_CHECK_RAMBLER;
CHECK_TEXT[CHECK_NEEDS_DIGGER] = WORD_CHECK_DIGGER;
CHECK_TEXT[CHECK_SET_OUT] = WORD_CHECK_START;
CHECK_TEXT[CHECK_ENTER] = WORD_CHECK_GO_IN;
CHECK_TEXT[CHECK_PUSH] = WORD_CHECK_PUSH;
CHECK_TEXT[CHECK_TAKE_MAT] = WORD_CHECK_TAKE_MAT;
CHECK_TEXT[CHECK_TAKE_FIND] = WORD_CHECK_TAKE_FIND;
CHECK_TEXT[CHECK_POD] = WORD_CHECK_POD;
CHECK_TEXT[CHECK_OFFER] = WORD_CHECK_OFFER;
CHECK_TEXT[CHECK_TAKE_HER] = WORD_CHECK_TAKE_HER;
CHECK_TEXT[CHECK_ONE_SLEEPER] = WORD_CHECK_ONE_SLEEPER;
CHECK_TEXT[CHECK_LIFT] = WORD_LIFT_TO_EXPLORE;
CHECK_TEXT[CHECK_STILL] = WORD_FACE_STILL;
CHECK_TEXT[CHECK_FACE_POD] = WORD_FACE_POD;   // "Turn <way>" and "Way back: <way>" carry a way: ui/lines.mjs lines_check

MSG_TEXT[MSG_TOOK_FRUIT] = WORD_TOOK_FRUIT;
MSG_TEXT[MSG_NOTHING_MOVING] = WORD_NOTHING_MOVING;
MSG_TEXT[MSG_BLOCK_WATER] = WORD_BLOCK_WATER;
MSG_TEXT[MSG_BLOCK_TREE] = WORD_BLOCK_TREE;
MSG_TEXT[MSG_BLOCK_STONE] = WORD_BLOCK_STONE;
MSG_TEXT[MSG_BLOCK_ROCK] = WORD_BLOCK_ROCK;
MSG_TEXT[MSG_BLOCK_THING] = WORD_BLOCK_THING;
MSG_TEXT[MSG_BLOCK_VEILED] = WORD_BLOCK_VEILED;
MSG_TEXT[MSG_BLOCK_LOIKA] = WORD_BLOCK_LOIKA;
MSG_TEXT[MSG_BLOCK_WADE] = WORD_BLOCK_WADE;
MSG_TEXT[MSG_BLOCK_SCREE] = WORD_BLOCK_SCREE;
MSG_TEXT[MSG_BLOCK_BANK] = WORD_BLOCK_BANK;
MSG_TEXT[MSG_TURN_QUIET] = WORD_TURN_QUIET;
MSG_TEXT[MSG_RANGE] = WORD_RANGE;
MSG_TEXT[MSG_NOT_ABOARD] = WORD_NOT_ABOARD;
MSG_TEXT[MSG_CROSS_STEEP] = WORD_CROSS_STEEP;
MSG_TEXT[MSG_SHORE] = WORD_SHORE;
MSG_TEXT[MSG_BLOCK_SLAB] = WORD_BLOCK_SLAB;
MSG_TEXT[MSG_BLOCK_POD] = WORD_BLOCK_POD;
MSG_TEXT[MSG_SLAB_BUDGE] = WORD_SLAB_BUDGE;
MSG_TEXT[MSG_PUSH_POD] = WORD_PUSHED_POD;
MSG_TEXT[MSG_TOOK_POD] = WORD_TOOK_POD;

MSG_COMPOSE[MSG_CALL_FRUIT] = walk_call_fruit;
MSG_COMPOSE[MSG_CALL_NONE] = walk_call_none;
MSG_COMPOSE[MSG_DUSK] = walk_dusk;
MSG_COMPOSE[MSG_NIGHT] = walk_night;
MSG_COMPOSE[MSG_NEW_DAY] = walk_new_day;
MSG_COMPOSE[MSG_TURN_FRUIT] = walk_turn_fruit;
MSG_COMPOSE[MSG_PLACE_NAMED] = lines_map_place_named;
MSG_COMPOSE[MSG_NEXT_DOOR] = lines_map_next_door;
MSG_COMPOSE[MSG_PUSH_MAT] = hold_push_mat;
MSG_COMPOSE[MSG_PUSH_FIND] = hold_push_find;
MSG_COMPOSE[MSG_FULL] = hold_full;
MSG_COMPOSE[MSG_CALL_LEFT] = hold_call_left;
MSG_COMPOSE[MSG_END_FAR] = end_lines_far;
MSG_COMPOSE[MSG_FED] = night_fed;
MSG_COMPOSE[MSG_DUSK_FED] = night_dusk_fed;
MSG_COMPOSE[MSG_NIGHT_FED] = night_night_fed;
MSG_COMPOSE[MSG_NIGHT_FED_MORE] = night_night_fed_more;
MSG_COMPOSE[MSG_NIGHT_WOKEN] = night_night_woken;
MSG_COMPOSE[MSG_WOKE_SET] = night_woke_set;
MSG_COMPOSE[MSG_TOOK_HER] = night_took_her;
MSG_COMPOSE[MSG_ONE_SLEEPER] = night_one_sleeper;
MSG_COMPOSE[MSG_DOCKED] = dock_say;
MSG_COMPOSE[MSG_STATION_HAS] = dock_station_has;
MSG_TEXT[MSG_DOCK_TEACH] = WORD_TEACH_DOCK;
