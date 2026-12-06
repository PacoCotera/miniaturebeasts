// The numbers of a window's trails (reference gen7/place.mjs lines 731-866), copied at f901589.

// The raised tops a trail may run over: the 6 x 6 box of a brush (the 2 x 2 brush and 2 tiles round it) holds this many raised tiles.
export const TOP_BOX = 36;

// Where the trail meets a way up's foot: the offsets from the way up's tile, the open spot first (the reference's FOOT).
export const FOOT_COUNT = 10;
export const FOOT_DX = Int8Array.of(0, -1, 1, 0, -1, 1, -2, 2, -2, 2);
export const FOOT_DY = Int8Array.of(2, 2, 2, 3, 3, 3, 2, 2, 3, 3);

// The cell's hub tile and the bend of a trail with two ports.
export const HUB_X = 12;
export const HUB_Y = 14;
export const HUB_SPREAD = 7;         // the hub lies 3 tiles either side of (HUB_X, HUB_Y): the hash modulo this, less HUB_HALF
export const HUB_HALF = 3;
export const BEND_MIN = 3;           // a bend lies 3 to 6 tiles off the straight line between the ports
export const BEND_SPAN = 4;
export const BEND_TRIES = 4;
export const BEND_EDGE_X = 3;        // and 3 tiles from the cell's edge
export const BEND_EDGE_Y = 3;
export const NEAR_OPEN_REACH = 9;    // the hub moves to the nearest open tile within this many rings

// The slide of a port along its edge: the tiles the pairs at a slide of s, s - 1, s + 1, s + 2 (mode 1) or s, s + 1 (mode 2) are asked of.
export const PAIR_K1 = Int8Array.of(0, -1, 1, 2);
export const PAIR_K2 = Int8Array.of(0, 1);
// a slid port stays SLIDE_MIN from the edge's start and SLIDE_TAIL from its end (a pinch, mode 3, may go to the end)
export const SLIDE_MIN = 2;
export const SLIDE_TAIL = 4;
export const BANK_WORST = 1e9;       // a bridge's bank: the depth to a dry brush to beat, and the depth that is good enough to stop looking
export const BANK_GOOD = 4;

// A trail's route.
export const ROUTE_HW = 2;           // the A*'s weight of the distance left (the reference's default)
export const JOIN = 3;              // an arm after the first ends where it first comes within this many tiles of a line laid
export const TIERS = 5;              // the routing tiers -1 to 3
export const BOX_PAD = 4;            // the route box of a way up's foot: round the two ends by this much (5 on the far side)
export const COST_WANDER = 0.7;      // a route step costs 1 plus this much of the trail noise
export const COST_SAND = 0.5;
export const COST_ROUGH = 3;
export const COST_CLEAR = 4;         // a tile of thicket a trail clears
export const COST_PINCH = 12;
