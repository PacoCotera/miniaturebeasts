// The Untuva's round: from fruit bush to fruit bush, one stop in each of the morning, midday and afternoon (rules/round.mjs). Plain numbers
// only, so each line has a C twin (#define or enum).

// The day's record of her round is a byte of the creature's id (night.calmed, cleared each day): a bit for each stop she has made,
// and what she is doing now.
export const ROUND_MORNING = 1;     // she has made her morning stop
export const ROUND_MIDDAY = 2;
export const ROUND_AFTERNOON = 4;
export const ROUND_NAPPING = 32;    // she lies in the nap that ends her round (he sees her wake: her pod)
export const ROUND_EATING = 64;     // she stands eating at a stop of her round
export const ROUND_OVER = 128;      // her round is over for today: a fruit he put down was her meal and her nap

export const ROUND_EAT_T = 4;       // actions she stands eating at a bush
export const ROUND_SET_MIN = 5;     // she sets out this much light into the part, plus a draw below ROUND_SET_SPAN
export const ROUND_SET_SPAN = 36;
export const ROUND_STOPS = 3;       // the stops of a round: morning, midday, afternoon (an Azkon's morning round makes all three)
export const ROUND_PACE_EVERY = 2;  // she walks one tile every second action

// The Tuikis's round (rules/round.mjs): three places of her own, one for each part of day, instead of the Untuva's stops. Her stones come
// first (an outcrop of the place); her cup is the dew cup nearest them, and her burrow a free hole near them, else a hollow trunk or stone.
export const PLACE_STONES = 0;
export const PLACE_CUP = 1;        // where the place has no cup, her stones stand in for it
export const PLACE_BURROW = 2;     // where the place has no hole nor hollow, her stones stand in for it
// Her place of each part of day (data/creatures.mjs RT_DAWN .. RT_NIGHT): the cup at dawn and in the morning, the stones by day, and the
// burrow at dusk, in the dusk's last light and at night.
export const PLACE_OF_PART = [PLACE_CUP, PLACE_CUP, PLACE_STONES, PLACE_STONES, PLACE_BURROW, PLACE_BURROW, PLACE_BURROW];
export const PLACE_CUP_REACH = 64;   // her cup is the nearest of the place, however far (a place is at most 64 tiles wide)
export const PLACE_HOLE_REACH = 8;   // a hole is her burrow when it lies within this many tiles of her stones
export const PLACE_NONE = -1;

// The Rupar's day (rules/sites-rupar.mjs draws her four places by kind): a fruit bush in the morning, a sunning spot of open ground at
// midday, the foot of a bank in the afternoon, and her den (the foot of a whole face) at dawn, dusk and night. Where the place lacks one,
// the next stands in: the bank by the sunning spot, the fruit by the sunning spot, the sunning spot by the den, the den by a quiet site.
export const PLACE_FRUIT = 3;
export const PLACE_SUN = 4;
export const PLACE_DEN = 5;
export const PLACE_BANK = 6;
export const PLACE_OF_PART_RUPAR = [PLACE_DEN, PLACE_FRUIT, PLACE_SUN, PLACE_BANK, PLACE_DEN, PLACE_DEN, PLACE_DEN];
// The bank site test (rules/sites-rupar.mjs sites_bank): a straight run of this many face columns, each this many rock rows high, on one
// lip row; the cut is the middle two. A place holds at most BANK_SITES_MAX sites.
export const FACE_ROWS = 3;
export const BANK_RUN_MIN = 6;
export const BANK_SITES_MAX = 3;
// The open ways up of a place (store/level.mjs gaps_make): a gap of two columns through FACE_ROWS rock rows. A place holds at most this
// many; the most any baked place has is one.
export const GAP_SITES_MAX = 4;

// The Peplos's day (rules/sites-peplos.mjs draws her places): her flowers (a flower of the place, by her own draw), her cup (the dew cup
// nearest her flowers; where the place has none, her flowers: dew sits in a leaf there) and her roost (her flowers). The cup at dawn and in
// the morning, the flowers at midday and in the afternoon, the roost from dusk.
export const PLACE_FLOWERS = 7;
export const PLACE_DEW = 8;
export const PLACE_ROOST = 9;
export const PLACE_OF_PART_PEPLOS = [PLACE_DEW, PLACE_DEW, PLACE_FLOWERS, PLACE_FLOWERS, PLACE_ROOST, PLACE_ROOST, PLACE_ROOST];

// The Azkon's day (rules/sites-azkon.mjs draws her places): a fruit bush at dawn and in the morning (the bush of her first stop,
// round_bush in rules/round.mjs; in the morning she goes round the bushes near it), a rock outcrop by day, and a sheltered spot under rock
// from dusk, where she sleeps curled. Where the place lacks one, the next stands in: the bush by an outcrop, the outcrop by the sheltered
// spot, that by an outcrop (another outcrop than her day rock where the place has two: she walks from rock to rock), at last a quiet site.
export const PLACE_AZKON_FRUIT = 10;
export const PLACE_AZKON_ROCK = 11;
export const PLACE_AZKON_SHELTER = 12;
export const PLACE_OF_PART_AZKON = [
  PLACE_AZKON_FRUIT, PLACE_AZKON_FRUIT, PLACE_AZKON_ROCK, PLACE_AZKON_ROCK, PLACE_AZKON_SHELTER, PLACE_AZKON_SHELTER, PLACE_AZKON_SHELTER,
];

// The Wickle's day (rules/sites-wickle.mjs draws her places): her grass (a tall-grass tile of the place by her own draw), her cup (the dew
// cup nearest her grass; where the place has none, her grass: she drinks the dew there) and her edge (a clear tile beside her grass). The
// cup at dawn and in the morning, the grass at midday, in the afternoon, at last light and at night, the edge at dusk.
// The decals of the tile set that are the tall grass clumps, 15 x 19 px (sprites 140 and 141, the first of the plant run PLANT_CLUMP): her
// grass is one of them where the place has one.
export const WICKLE_CLUMP_SPRITES = [140, 141];
export const PLACE_GRASS = 13;
export const PLACE_GRASS_CUP = 14;
export const PLACE_GRASS_EDGE = 15;
export const PLACE_OF_PART_WICKLE = [
  PLACE_GRASS_CUP, PLACE_GRASS_CUP, PLACE_GRASS, PLACE_GRASS, PLACE_GRASS_EDGE, PLACE_GRASS, PLACE_GRASS,
];

// The Tuliko's day (rules/sites-rupar.mjs draws her places): her bush (a fruit bush of the place by her own draw; where there is none,
// leaves at a trunk), her edge (the lip of a drop; where there is none, an open glade) and her trunk (a tree trunk of the place; her bed).
// She goes round them by day, the bush at dawn and midday, the edge in the morning and the afternoon, and from dusk her trunk.
export const PLACE_TULIKO_BUSH = 16;
export const PLACE_TULIKO_EDGE = 17;
export const PLACE_TULIKO_TRUNK = 18;
export const PLACE_OF_PART_TULIKO = [
  PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_BUSH, PLACE_TULIKO_EDGE, PLACE_TULIKO_TRUNK, PLACE_TULIKO_TRUNK, PLACE_TULIKO_TRUNK,
];
// The place a cassette of each block of data/cassette-kinds.mjs lies beside, -1 where the kind has its own rule (the Loika's bed, the
// Untuva's bush); its tile is rules/round.mjs round_places_thing's. The Tuliko's saddle is left out until its picture is on main.
export const CASSETTE_BLOCK_PLACE = [-1, -1, PLACE_DEN, PLACE_ROOST, PLACE_GRASS, PLACE_TULIKO_TRUNK, PLACE_BURROW, PLACE_AZKON_SHELTER];
