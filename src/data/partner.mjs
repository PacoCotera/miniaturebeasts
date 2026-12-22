import { SP_LOIKA, SP_AZKON } from './species.mjs';
// The partner on the walk: her states, and where her name sits in the top bar (the walk's 240-wide screen).
export const PARTNER_NONE = -1;     // no partner carried; also her tile when she has none
export const PARTNER_HEEL = 0;      // she walks one tile behind him
export const PARTNER_STAY = 1;      // she was told to stay and keeps her tile
export const PARTNER_WATCH_KIND = SP_LOIKA;   // the kind with alert frames: she watches in them while she stays by day
export const PARTNER_ALERT_FRAME = 1;         // the held alert frame (head up)
export const PARTNER_NAME_X = 106;
export const PARTNER_NAME_Y = 9;
// The kinds whose grown partner shelters him from the storm when she plants herself at his side (rules/lee.mjs). The Peplos's, the Rupar's
// and the Untuva's helps come later, each its own build.
export const PARTNER_LEE_KINDS = [SP_AZKON];
