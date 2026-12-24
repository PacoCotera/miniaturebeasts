// A named Tuikis's gap among the stones (rules/sites-rupar.mjs dig_spots_make): where she digs, and the numbers
// of her dig's showing (render/tuikis-dig.mjs). Plain numbers only, so each line has a C twin.

// The most gaps a place holds: one for each named Tuikis of the place that keeps stones, the named ones first, then the rest in the creature list's order.
export const GAP_MAX = 4;
// Her two rocks reach this many pixels past her 32 px frame, on the side she faces, into the tile she faces (a tile is 48 px, her frame
// stands 8 px in): the tile she faces must be free of a bush and of a wall, and a rock stands on it.
export const GAP_REACH = 12;
// The picture the rocks are drawn in is 44 px wide (her frame and the reach).
export const GAP_W = 44;
// The draw of the side she faces: 0 east, 1 west, by her own draw (stream GAP_DRAW_KEY); the other side when the first is not free.
export const GAP_DRAW_KEY = 9;
// How long each of her five shows lasts at least, in ms by the page's clock: idle, eat-1 and grit-1, eat-2 and grit-2, head in,
// and the head in held longest (render/tuikis-dig.mjs).
export const DIG_SHOW_MS = [600, 600, 600, 600, 1800];
export const DIG_SHOWS = 5;
