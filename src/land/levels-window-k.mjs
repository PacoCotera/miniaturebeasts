// The numbers the levels of one cell read (the window, the stairs' sites, the earth banks), copied from the reference at f901589
// (prototypes/exploration/src/gen7/levels.mjs):
//   :783 SITE_W, SITE_UP    :815 NAT_FOOT, NAT_PART, NAT_DEEP    :849-850 FILL_UNDER, STAIR_RIM, STAIR_REACH
//   :867 BANK_PART, BANK_FLOOD    :885-903 SB, BMIN, BMAX, JOG_RUN, JOG_X    :906 PART_MIN    :1101 BANK_MARGIN    :1120 STRADDLE
// and the sizes of the fixed tables that stand for the reference's lists (a list that outgrows its table is counted in V.over; the checker
// refuses a run where it is not zero).
import { MW, MH } from './realm-k.mjs';
import { CW, CH } from './levels-k.mjs';

export const SITE_W = 6;
export const SITE_UP = 4;
export const NAT_FOOT = 3;
export const NAT_PART = 200;
export const NAT_DEEP = 20;
export const FILL_UNDER = 200;
export const STAIR_RIM = 2;
export const STAIR_REACH = 4;
export const BANK_PART = 200;
export const BANK_FLOOD = 12000;
export const BANK_MARGIN = 16;
export const BANK_CELLS = 30;
export const SB = 20;
export const BMIN = 4;
export const BMAX = 7;
export const JOG_RUN = 9;
export const JOG_X = 3;
export const PART_MIN = 200;
export const STRADDLE = 6;
export const REG_W = MW * CW;
export const REG_H = MH * CH;
export const NB4X = [1, -1, 0, 0];
export const NB4Y = [0, 0, 1, -1];

// The reference clears the labels of the parts when more than this many tiles are labelled (checked once a row of the lattice).
export const LAB_CLEAR = 500000;
export const LOG_MAX = 4194304;
export const PARTS_MAX = 32768;

// The fixed tables.
export const SITES_MAX = 512;
export const PK_MAX = 256;
export const RUN_MAX = 4096;
export const COMPS_MAX = 2048;
export const PW_MAX = 64;
export const BANKS_MAX = 128;
export const REG_MAX = 256;
export const SB_MAX = 64;
export const QUEUE_MAX = 16384;
export const WAYUP_K = 4;

// The sizes of the reference's caches, in cells (a Map cleared when it holds more); the small set is the checker's second size.
export const LIM_BIG = { cells: 4000, rf: 3000, rf0: 3000, nbw: 12, land: 600, pkr: 400, banks: 4000, pw: 4000 };
export const LIM_SMALL = { cells: 3, rf: 40, rf0: 40, nbw: 2, land: 3, pkr: 3, banks: 2, pw: 2 };
