// The signs: a line with a picture, said once ever, and found again on the Probe (the reference's SIGN table :1017-1040, its
// SIGN_LINE words in field-lines.mjs, commit f901589). A sign is a note of its message kind; it stands alone in the box, shows when
// no plain note is louder, and is spent (its once-flag and its Probe tile) only when it shows. The order of the rows is the
// reference's SIGN_RANK: a tie in priority goes to the earlier.
// Before a pod is home only the hazard signs show (FIRST_HAZARD :1000); the fruit sign is the rewrite's own exception.
import {
  MSG_SIGN_WARN, MSG_SIGN_SHELTER, MSG_SIGN_FOG, MSG_SIGN_MUFFLED, MSG_SIGN_RING, MSG_SIGN_PARTNER,
  MSG_SIGN_GLOW_FOG, MSG_SIGN_GLOW_DARK, MSG_SIGN_RING_MORE, MSG_SIGN_HIDE, MSG_SIGN_NOSE_HERE, MSG_SIGN_NOSE_NEAR, MSG_TOOK_FRUIT,
  MSG_SIGN_LANDMARK, MSG_SIGN_LANDMARK_Q, MSG_SIGN_BED, MSG_SIGN_KEEPS, MSG_SIGN_SEEN, MSG_SIGN_DOTS,
} from './codes.mjs';
import { ONCE_FRUIT } from './once.mjs';
import { once_met } from './once-met.mjs';
import { ONCE_GLOW_FOG, ONCE_GLOW_DARK, ONCE_RING_MORE, ONCE_HIDE, ONCE_NOSE } from './partner.mjs';
import { HUD_SIGN_FIRST } from './hud.mjs';
import {
  TILE_WARNED, TILE_SHELTER, TILE_FOGBANK, TILE_FRUIT, TILE_RING, TILE_PARTNER, TILE_LANDMARK, TILE_LANDMARKQ, TILE_BED, TILE_KEEPS,
  TILE_SEEN, TILE_DOTS,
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
const NO_PIC = -1;
const PIC_WARN = HUD_SIGN_FIRST;       // the HUD pack's sign pictures, in the order of data/hud.mjs
const PIC_SHELTER = HUD_SIGN_FIRST + 1;
const PIC_FOG = HUD_SIGN_FIRST + 2;

export const SIGN_PRI_HAZARD = 3;
export const SIGN_PRI_NOTICE = 2;

// kind: the message kind; once: the flag it spends; also: another flag that counts it as seen (0 none); tile: the Probe tile it opens;
// pri: its priority against a plain note (2); walk: 1 shows on the first walk, before a pod is home; pic: the HUD piece of the picture
// on its card (the muffled line shows the fog's, as in the reference), NO_PIC where the pixel desk has made none: the plain box.
export const SIGNS = [
  { kind: MSG_SIGN_SHELTER, once: ONCE_SHELTER, also: ONCE_ODDS, tile: TILE_SHELTER, pri: SIGN_PRI_HAZARD, walk: 1, pic: PIC_SHELTER },
  { kind: MSG_SIGN_WARN, once: ONCE_WARN, also: ONCE_WARN_MAP, tile: TILE_WARNED, pri: SIGN_PRI_HAZARD, walk: 1, pic: PIC_WARN },
  { kind: MSG_SIGN_FOG, once: ONCE_FOG, also: ONCE_HUD_FOG, tile: TILE_FOGBANK, pri: SIGN_PRI_NOTICE, walk: 0, pic: PIC_FOG },
  { kind: MSG_SIGN_MUFFLED, once: ONCE_MUFFLED, also: NONE, tile: TILE_FOGBANK, pri: SIGN_PRI_HAZARD, walk: 0, pic: PIC_FOG },
  { kind: MSG_SIGN_RING, once: once_met(TILE_RING), also: NONE, tile: TILE_RING, pri: SIGN_PRI_NOTICE, walk: 1, pic: NO_PIC },
  { kind: MSG_SIGN_PARTNER, once: once_met(TILE_PARTNER), also: NONE, tile: TILE_PARTNER, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  // the marks of the map and of look around (rules/signs-marks.mjs), each said once, after the signs above; not on the first walk
  { kind: MSG_SIGN_LANDMARK, once: once_met(TILE_LANDMARK), also: NONE, tile: TILE_LANDMARK, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  {
    kind: MSG_SIGN_LANDMARK_Q, once: once_met(TILE_LANDMARKQ), also: NONE, tile: TILE_LANDMARKQ, pri: SIGN_PRI_NOTICE, walk: 0,
    pic: NO_PIC,
  },
  { kind: MSG_SIGN_BED, once: once_met(TILE_BED), also: NONE, tile: TILE_BED, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  { kind: MSG_SIGN_KEEPS, once: once_met(TILE_KEEPS), also: NONE, tile: TILE_KEEPS, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  { kind: MSG_SIGN_SEEN, once: once_met(TILE_SEEN), also: NONE, tile: TILE_SEEN, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  { kind: MSG_SIGN_DOTS, once: once_met(TILE_DOTS), also: NONE, tile: TILE_DOTS, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  // the Tuikis's glow, once each: no Probe tile (tile -1) and no picture
  { kind: MSG_SIGN_GLOW_FOG, once: ONCE_GLOW_FOG, also: NONE, tile: -1, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  { kind: MSG_SIGN_GLOW_DARK, once: ONCE_GLOW_DARK, also: NONE, tile: -1, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  // the Untuva's nose, once
  { kind: MSG_SIGN_NOSE_HERE, once: ONCE_NOSE, also: NONE, tile: -1, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  { kind: MSG_SIGN_NOSE_NEAR, once: ONCE_NOSE, also: NONE, tile: -1, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  { kind: MSG_SIGN_RING_MORE, once: ONCE_RING_MORE, also: NONE, tile: -1, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  { kind: MSG_SIGN_HIDE, once: ONCE_HIDE, also: NONE, tile: -1, pri: SIGN_PRI_NOTICE, walk: 0, pic: NO_PIC },
  // on the first walk as before, so the replays stay
  { kind: MSG_TOOK_FRUIT, once: ONCE_FRUIT, also: NONE, tile: TILE_FRUIT, pri: SIGN_PRI_NOTICE, walk: 1, pic: NO_PIC },
];

// The row of a message kind, -1 when it is not a sign.
export function sign_row(kind) {
  for (let row = 0; row < SIGNS.length; row++) if (SIGNS[row].kind === kind) return row;
  return -1;
}

// The HUD piece of the picture a message kind's card shows, -1 for a plain note or a sign with no picture.
export function sign_piece(kind) {
  const row = sign_row(kind);
  return row < 0 ? NO_PIC : SIGNS[row].pic;
}

