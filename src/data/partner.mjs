import { SP_LOIKA, SP_AZKON, SP_PEPLOS, SP_UNTUVA } from './species.mjs';
// The partner on the walk: her states, and where her name sits in the top bar (the walk's 240-wide screen).
export const PARTNER_NONE = -1;     // no partner carried; also her tile when she has none
export const PARTNER_HEEL = 0;      // she walks one tile behind him
export const PARTNER_STAY = 1;      // she was told to stay and keeps her tile
export const PARTNER_AWAY = 2;      // she went off on a help of her own and waits where it took her (the Untuva beside a
                                    // buried pod, the Rupar at the way she dug): no help, the top bar says she stays
export const PARTNER_WATCH_KIND = SP_LOIKA;   // the kind with alert frames: she watches in them while she stays by day
export const PARTNER_ALERT_FRAME = 1;         // the held alert frame (head up)
export const PARTNER_NAME_X = 106;
export const PARTNER_NAME_Y = 9;
// The kinds whose grown partner shelters him from the storm when she plants herself at his side (rules/lee.mjs). The Peplos's help is
// the weather's (below); the Untuva's is the nose and the Rupar's the dig (rules/partner-dig.mjs).
export const PARTNER_LEE_KINDS = [SP_AZKON];

// The kinds whose grown partner at his heel reads the weather's turns for him (state/partner-weather.mjs): she settles when rain or a fog
// bank will reach his place within PARTNER_WEATHER_LIGHT, and bounces when the rain will stop or pause, or the fog leave, within it. A
// place costs a light an action, so the light is also the bank's actions.
export const PARTNER_WEATHER_KINDS = [SP_PEPLOS];
export const PARTNER_WEATHER_LIGHT = 12;
export const PW_NONE = 0;     // nothing turns near
export const PW_SETTLE = 1;   // weather is coming: her settled frames
export const PW_BOUNCE = 2;   // it will clear soon: her bob frames

// What the Tuikis at his heel lights (one place for the numbers; the rules ask state/partner-lights.mjs partner_lights). Her tail glows
// gold in a fog bank, at dusk and at night: his Call reaches 6 tiles in a fog bank (4 without her), and at night the lit round about him
// is 3.5 + 1.5 x her vigour tiles, to the whole tile: 5 at full vigour, 4 at the lowest (3 and a half without her). The lamp's radius in
// picture pixels is the same tiles at 48 px, and the sight's square the same tiles squared, so what he sees is what is lit
// (state/partner-lights.mjs partner_glow_reach). The fog Call stays 6: vigour does not weaken it.
export const PARTNER_CALL_FOG = 6;
export const PARTNER_GLOW_BASE = 3.5;
export const PARTNER_GLOW_VIGOUR = 1.5;
// What the Loika at his heel calms: a wild one within this many tiles of him at full vigour; at lower vigour 4 x her vigour to the whole
// tile, never under PARTNER_CALM_MIN; an elder's reach is PARTNER_ELDER_TIMES times that, after vigour (state/partner-lights.mjs).
export const PARTNER_CALM_REACH = 4;
export const PARTNER_CALM_MIN = 2;
export const PARTNER_ELDER_TIMES = 2;
// The once-flag of the calm's first line (the rewrite's own, after the glow's two).
export const ONCE_CALM = 92;
// The once-flag of the partner's ring line (the Tuliko along: one ring further).
export const ONCE_RING_MORE = 93;
// The once-flags of the two first-time lines (the rewrite's own, after the reference's 89 of data/once.mjs): the fog's and the dark's.
export const ONCE_GLOW_FOG = 90;
export const ONCE_GLOW_DARK = 91;
// The once-flag of the Wickle's hiding line (the rewrite's own, after the calm's 92).
export const ONCE_HIDE = 94;
// How far the Untuva at his heel smells a buried pod (rules/partner-nose.mjs) and how far the Rupar at his heel reaches to dig
// (rules/partner-dig.mjs); the one place of the number: 1 + 2 x her vigour tiles to the whole tile (3 at full vigour, 2 at the lowest).
export const PARTNER_REACH_BASE = 1;
export const PARTNER_REACH_VIGOUR = 2;
export const PARTNER_NOSE_KIND = SP_UNTUVA;   // the kind that has the nose
// The once-flag of the nose's first line (the rewrite's own, after the hiding's), shared by its two readings.
export const ONCE_NOSE = 95;
