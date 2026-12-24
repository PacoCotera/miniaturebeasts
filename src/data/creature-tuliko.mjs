// The Tuliko's pictures, after the Wickle's (signed: slots pixel/tuliko-game/*): her idle (4) and walk (6), which are the last ten of
// art.frames; her mini, the last of art.minis; then her eat (3: down, bite, bite: played as 0, 1, 2, 0), her hop (3: crouch, in the air,
// landing), her air (3: the scales' top row, all rows, settling) and her asleep (2, played as the curled four 0, 1, 1, 0).
export const CREATURE_ENTRY_TULIKO = 194;
export const CREATURE_TULIKO_FRAMES = 10;
export const CREATURE_ENTRY_TULIKO_MINI = 204;
export const CREATURE_ENTRY_TULIKO_EAT = 205;
export const CREATURE_TULIKO_EAT_FRAMES = 3;
export const CREATURE_ENTRY_TULIKO_HOP = 208;
export const CREATURE_TULIKO_HOP_FRAMES = 3;
export const CREATURE_ENTRY_TULIKO_AIR = 211;
export const CREATURE_TULIKO_AIR_FRAMES = 3;
export const CREATURE_ENTRY_TULIKO_CURL = 214;
export const CREATURE_TULIKO_CURL_FRAMES = 2;
// A Tuliko's airing is due each time she is wet and the rain ends or lulls, so it has no day bit: bit 1 of her day's record (night.sleep)
// says he walked, left her sight or stirred her while it played, which takes her pod from her (rules/air.mjs). The same near as the gaze.
export const AIR_BROKEN_BIT = 1;
// Her air picture (art.creature_tuliko_air) by beat: her top row lifts, then every row, held, then they settle; the tell stands.
export const AIR_FRAME = [0, 1, 1, 2];
