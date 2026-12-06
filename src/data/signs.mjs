// The signs: a line with a picture, said once ever, and found again on the Probe (the reference's SIGN table :1017-1040, its SIGN_LINE words
// in field-lines.mjs, commit f901589). A sign is a note of its message kind; it stands alone in the box, shows when no plain note is louder, and
// is spent (its once-flag and its Probe tile) only when it shows. The order of the rows is the reference's SIGN_RANK: a tie in priority goes to the earlier.
// Before a pod is home only the hazard signs show (FIRST_HAZARD :1000); the fruit sign is the rewrite's own exception.
import {
  MSG_SIGN_WARN, MSG_SIGN_SHELTER, MSG_SIGN_FOG, MSG_SIGN_MUFFLED, MSG_TOOK_FRUIT,
} from './codes.mjs';
import { ONCE_FRUIT } from './once.mjs';
import {
  TILE_WARNED, TILE_SHELTER, TILE_FOGBANK, TILE_FRUIT,
} from './probe-tiles.mjs';

// The once-flags of the signs the rewrite meets, by the code of data/once.mjs (the reference's key, then what also counts as seen).
const ONCE_SHELTER = 3;     // strayexp
const ONCE_WARN = 4;
const ONCE_FOG = 7;         // fogbank
const ONCE_MUFFLED = 8;
const ONCE_ODDS = 36;       // 'odds' also counts the shelter sign as seen
const ONCE_WARN_MAP = 37;   // 'warnMap'
const ONCE_HUD_FOG = 41;    // 'hudfog'
const NONE = 0;

export const SIGN_PRI_HAZARD = 3;
export const SIGN_PRI_NOTICE = 2;

// kind: the message kind; once: the flag it spends; also: another flag that counts it as seen (0 none); tile: the Probe tile it opens;
// pri: its priority against a plain note (2); walk: 1 shows on the first walk, before a pod is home.
export const SIGNS = [
  { kind: MSG_SIGN_SHELTER, once: ONCE_SHELTER, also: ONCE_ODDS, tile: TILE_SHELTER, pri: SIGN_PRI_HAZARD, walk: 1 },
  { kind: MSG_SIGN_WARN, once: ONCE_WARN, also: ONCE_WARN_MAP, tile: TILE_WARNED, pri: SIGN_PRI_HAZARD, walk: 1 },
  { kind: MSG_SIGN_FOG, once: ONCE_FOG, also: ONCE_HUD_FOG, tile: TILE_FOGBANK, pri: SIGN_PRI_NOTICE, walk: 0 },
  { kind: MSG_SIGN_MUFFLED, once: ONCE_MUFFLED, also: NONE, tile: TILE_FOGBANK, pri: SIGN_PRI_HAZARD, walk: 0 },
  { kind: MSG_TOOK_FRUIT, once: ONCE_FRUIT, also: NONE, tile: TILE_FRUIT, pri: SIGN_PRI_NOTICE, walk: 1 },   // shown on the first walk as before this table, so the replays stay the same
];

// The row of a message kind, -1 when it is not a sign.
const ROW_OF = new Int8Array(256).fill(-1);
for (let i = 0; i < SIGNS.length; i++) ROW_OF[SIGNS[i].kind] = i;
export function sign_row(kind) {
  return ROW_OF[kind];
}

