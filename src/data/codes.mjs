// Every code the rules, the state and the screen share: the actions (ACT_), the events (EV_), the check button's labels (CHECK_) and the
// messages (MSG_), each family one dense list from 0.
// One file, so no two codes of a family can share a number (data/codes.test.mjs reads this file's own exports); a new code is the next
// number and a COUNT line moves. In C each list is an enum.
// The words of a code are the editor's, by code (data/words.mjs and its siblings, joined to the codes by ui/lines.mjs); the notes'
// priorities are data/day.mjs's.
// ---- Actions: what a key means to the game
export const ACT_NONE = 0;
export const ACT_UP = 1;
export const ACT_DOWN = 2;
export const ACT_LEFT = 3;
export const ACT_RIGHT = 4;
export const ACT_CALL = 5;
export const ACT_CONFIRM = 6;
export const ACT_CASE = 7;        // open or shut the Case (the Cargo screen)
export const ACT_BACK = 8;        // leave the Case, the sealed screen
export const ACT_DOCK = 9;        // the page's Dock control: the Companion is seated at the Station (not a device key)
export const ACT_LIFT = 10;       // the page's Dock control again: lifted out
export const ACT_REST = 11;        // the rest at camp's next slice: a frame's press, never a key (main.mjs asks while game.rest.on)
export const ACT_WAIT = 12;        // the menu's Wait row (not a device key; the menu's confirm on that row makes it)
export const ACT_BEAT = 13;        // one beat of her habit while the watch view is up and the Note key is dimmed (not a device key)
export const ACT_COUNT = 14;

// ---- Events: what a press made, read by tests and by the screen
export const EV_NONE = 0;
export const EV_MOVED = 1;        // a = the new tile x, b = the new tile y
export const EV_REFUSED = 2;      // a = the reason, b = the direction
export const EV_CALLED = 3;       // a = tiles lifted, b = finds in sight to take
export const EV_TOOK = 4;         // a = the find kind, b = its place in the list
export const EV_PART = 5;         // a = the new part, b = the light spent
export const EV_DAY_TURNED = 6;   // a = the number of days passed (nights)
export const EV_SET_OUT = 7;      // a = the start cell
export const EV_ENTERED = 8;      // a = the cell, b = 1 the first time he is in it
export const EV_CROSSED = 9;      // a = the cell he left, b = the cell he is in
export const EV_MAP_STEP = 10;    // a = the cell he left, b = the cell he is in
export const EV_PUSHED = 11;      // a = the slab's place in the list, b = what lay under it (UNDER_NONE after the first push)
export const EV_TOOK_POD = 12;    // a = the pod's ground
export const EV_TOOK_LEFT = 13;   // a = the supply, b = how much
export const EV_ENDED = 14;       // a = the branch (END_*), b = the crate's place in the Bay, or -1
export const EV_FED = 15;         // a = the Loika's id
export const EV_CLOSED = 16;      // a = the Loika's id: her token gave way to her pod
export const EV_WOKE = 17;        // a = the Loika's id: her pod opened at first light
export const EV_TOOK_HER = 18;    // a = the Loika's id: her pod went into the case
export const EV_DOCKED = 19;      // a = 1 when an expedition runs (the field freezes): the page hands the Station dock_out
export const EV_LIFTED = 20;
export const EV_CRATES_TAKEN = 21;   // a = the crates that left the Bay, b = the pods in them ("The Station has them")
export const EV_PROBE_MENDED = 22;   // a = the Shield now
export const EV_TIER_UP = 23;     // a = the new tier, b = 1 when it waits for the next expedition
export const EV_MIBI_HOME = 24;   // a = the mibi's id: new at home, b = 1 when it came this dock
export const EV_CARRY_TOOK = 25;  // a = the mibi's id: with him now
export const EV_CARRY_LEFT = 26;  // a = the mibi's id: stays home
export const EV_CARRY_REFUSED = 27;   // a = the mibi's id, b = why (REFUSE_*)
export const EV_POD_RETURNED = 28;    // a = the cell
export const EV_PUT_FRUIT = 29;       // a = the tile x, b = the tile y: the fruit from his hand onto the ground
export const EV_TOOK_FRUIT = 30;      // a = the tile x, b = the tile y: a fruit of the ground into his hand
export const EV_TOOK_CHARGE = 31;     // a = the supply (MAT_E), b = how much: a stone's charge into the hold
export const EV_TOOK_DEW = 32;        // a = the supply (MAT_S), b = how much: a cup's dew
export const EV_READ_MARK = 33;       // a = the supply (MAT_D), b = how much: a strike mark read
export const EV_TOOK_TUFT = 34;       // a = the supply (MAT_S), b = how much: a tuft picked up
export const EV_PRESSED = 35;         // a = the supply (MAT_S), b = how much: fruit pressed on a stone or tree
// a = the plate that went (its place in the bar, the plates left), b = the most the Shield has: a stray strike hit him
export const EV_PLATE_LOST = 36;
// a = the pods that fell, b = the supplies lost (how many kinds): the last plate is gone, the Probe goes dark here
export const EV_DARK = 37;         
export const EV_DARK_REFUSED = 38;    // a dark Probe was asked for what needs it: the pawn bumps, nothing is spent
export const EV_STRIKE_LANDED = 39;   // a = the realm cell: a strike landed on the map there (a warned one, or a stray aimed at his cell)
export const EV_READ_PRINTS = 40;   // a, b = the tile: her prints were read (fxJuice prints): the burst there and a two-note sound
export const EV_STORM_FLASH = 41;     // a = the realm cell: the band's flash of this beat fell on that cell of the map
export const EV_STRIKE_PLACE = 42;    // a, b = the tile: a strike landed on that tile of the place he is in (render/weather.mjs draws it)
export const EV_HEARD = 43;           // a = the Loika's id: her ear took his step, or his staying (the carry ring shows it for a beat)
export const EV_TELL = 44;            // a = the Loika's id, b = the habit: her tell was said (a habit is about to start)
export const EV_DUG = 45;             // a, b = the tile: a Rupar went to ground on a fresh hole there (render/holes.mjs shows her go down)
export const EV_DIG_HELP = 46;        // a, b = the cut's left column, lip row: his Rupar dug a way there (render/dig.mjs)
export const EV_DIG_FROM = 47;        // a, b = the tile his Rupar left to dig a way (before EV_DIG_HELP; render/dig.mjs)
export const EV_COUNT = 48;

// ---- Check button labels: what the check button says in front of what he faces
export const CHECK_NONE = 0;          // nothing: the label stays empty
export const CHECK_PICK = 1;          // a bush with fruit, hands free: "Pick up the fruit"
export const CHECK_VEILED = 2;        // something stands under the veil: "Veiled · Call to see", nothing is spent
export const CHECK_FULL = 3;          // fruit in the hand and a bush with fruit in front: "Hands full"
export const CHECK_SET_OUT = 4;       // on a start place: set out
export const CHECK_ENTER = 5;         // on the reach view: go into the place
export const CHECK_PUSH = 6;          // "Push the slab"
export const CHECK_TAKE_MAT = 7;      // "Pick up the Essence": what did not fit when the slab was pushed
export const CHECK_TAKE_FIND = 8;     // "Pick up the find"
export const CHECK_POD = 9;           // "Take the pod"
export const CHECK_OFFER = 10;        // "Offer fruit"
export const CHECK_TAKE_HER = 11;     // "Take her up"
export const CHECK_STILL = 12;        // facing nothing to act on: "Keep still", one wait (rules/idle.mjs)
export const CHECK_FACE_POD = 13;     // "Face the pod": turns him toward the nearest pod in view; nothing is spent
// "Turn north": toward where a Call's lead points (the status record's check_a is the way); nothing is spent
export const CHECK_TURN = 14;
export const CHECK_WAY_BACK = 15;     // "Way back: north": toward the start, when he is away from it (check_a is the way); nothing is spent
// "Below: Lift the Companion": the start map while docked, where the set-out is refused until the Companion is lifted
export const CHECK_LIFT = 16;
export const CHECK_NEEDS_TULIKO = 17; // mud or scree in front, no Tuliko at his heel, not his own path: "Needs a Tuliko"; nothing is spent
export const CHECK_DIG_UP = 18;       // his Rupar can dig a way up from the foot: "Earth bank · dig a way up" (rules/partner-dig.mjs)
// fruit in the hand, open ground in front: "Put down the fruit" (rules/fruit.mjs puts it on the tile in front)
export const CHECK_PUT_DOWN = 19;
// fruit in the hand, something in front that is no stone or tree: "Press on a stone or tree", dimmed, nothing is spent
export const CHECK_PRESS_DIM = 20;
export const CHECK_TAKE_CHARGE = 21;  // a stone with charge in sight in front: "Take the charge"
export const CHECK_TAKE_DEW = 22;     // a full cup in front: "Take the dew"
// an unread strike mark that fits the hold: "Read the strike mark" (its context forms: ui/pieces-lines.mjs, check_a the Data it adds)
export const CHECK_READ_MARK = 23;
export const CHECK_MARK_FULL = 24;    // an unread strike mark and the hold full of Data: "Data full · mark stays", nothing is spent
export const CHECK_TAKE_TUFT = 25;    // a tuft in front: "Pick up the tuft"
export const CHECK_PRESS_STONE = 26;  // fruit in the hand, a stone in front: "Press fruit on the stone"
export const CHECK_PRESS_TREE = 27;   // fruit in the hand, a tree in front: "Press fruit on the tree"
export const CHECK_FACE_STONE = 28;   // "Face the stone": turns him toward the nearest stone to draw from; nothing is spent
export const CHECK_FACE_MARK = 29;    // "Face the strike mark": turns him toward the nearest mark to read; nothing is spent
export const CHECK_DIG_POD = 30;      // a buried pod in front, a cradle free: "Dig up the pod"
// "Face the beat": turns him toward the nearest hidden pod of a place whose map sign is a slow beat; nothing is spent
export const CHECK_FACE_BEAT = 31;
// her prints at a haunt she has left lie beside him: "Read her prints" (rules/prints.mjs); a new read spends a
// light, a read one spends none
export const CHECK_READ_PRINTS = 32;
export const CHECK_KEEP = 33;         // "Keep still" about a creature: a hold on her, the note first (rules/keep.mjs)
export const CHECK_HER_NAME = 34;     // a named one of a kind not yet known, bolted: "Bracken · a wild Loika"; nothing is spent
export const CHECK_UNKNOWN = 35;      // a creature of a kind not known, no hold to offer: "Unknown creature"; nothing is spent
export const CHECK_BRING_FRUIT = 36;  // a known kind in front, nothing in the hand: "Bring fruit, or Call"; a line, no light
export const CHECK_KEEP_TO = 37;      // "Keep still · until midday": the same hold at camp, which runs to the next part of day
export const CHECK_OFFER_HOLD = 38;     // "Offer fruit" to one not yet at ease: the offer's hold, then she takes it (rules/keep.mjs)
export const CHECK_LOOK_CASSETTE = 39;   // a cassette lying in front: "Look at it", opens its card; nothing is spent
export const CHECK_TAKE_CASSETTE = 40;   // its card is open: "Take it", one satchel place
export const CHECK_COME = 41;         // her partner stays on the tile in front: "<name>, come"; nothing is spent, she is at heel again
// A hole a Rupar left lies in front of him or under his feet: its words, nothing is spent (rules/idle.mjs)
export const CHECK_HOLE_TURF = 42;   // "a fresh hole in the turf"
export const CHECK_HOLE_ROCK = 43;   // "a fresh hole", on rock field
export const CHECK_GO_ACROSS = 44;    // mud or scree in front that a Tuliko at his heel or his own path lets him onto: "Go across"
// a pod in front that no free cradle can take: "Case full"; nothing is spent, the press says why (MSG_CASE_FULL)
export const CHECK_CASE_FULL = 45;
export const CHECK_DIG_DOWN = 46;     // the same from the lip, facing down: "Earth bank · dig a way down"
// a sleeper's pod in front, no free cradle, a tile to put one down on: "Swap"; ✓ opens the question of which Case pod goes down for her
export const CHECK_SWAP = 47;
export const CHECK_COUNT = 48;

// ---- The goal line, the hint under the top bar (the reference's goalLine on the first walk)
export const GOAL_NONE = 0;
export const GOAL_FIND = 1;       // no Loika met yet: "Find a Loika · feed her"
export const GOAL_FEED = 2;       // a = her id: "Mallow · feed her" (named, not fed today)
export const GOAL_FED = 3;        // a = her id, goal_way = the way to her bed or LAST_NO_WAY: "Mallow · Be at her bed by dusk · north"
export const GOAL_HOME = 4;       // a pod is in the Case: "Bring it home · north-east"; at the start "Home · ← menu, End expedition"
export const GOAL_TARGET = 5;      // a = the way to the target (WAY_*): "Pond · south-west"; it comes first
export const GOAL_LAST = 6;        // a = her id, goal_way = the way to where she was last seen: "Mallow · last seen west, in the meadow"
export const LAST_NO_WAY = -1;    // goal_way of GOAL_LAST when the tile she was seen on is not known: the line names the place only
export const GOAL_POD = 7;         // a = her id, goal_way = the way to her pod in this place (WAY_*): "Mallow · Take her up · north"
export const GOAL_FRUIT = 8;      // a = her id, goal_way = the way to the bush he is led to (WAY_*): "Fruit north · Mallow eats..."

// ---- Messages: what the message box says (a and b carry what the line needs)
export const MSG_NONE = 0;
export const MSG_CALL_FRUIT = 1;      // a = the way code (WAY_*), b = 1 when the place is explored
// b = 1 when the place is explored: "Meadow · explored · nothing left to take"; unexplored says nothing
export const MSG_CALL_NONE = 2;
export const MSG_TOOK_FRUIT = 3;
export const MSG_BLOCK_WATER = 4;
export const MSG_BLOCK_TREE = 5;
export const MSG_BLOCK_STONE = 6;
export const MSG_BLOCK_ROCK = 7;
export const MSG_BLOCK_THING = 8;
export const MSG_BLOCK_VEILED = 9;
export const MSG_BLOCK_LOIKA = 10;   // a = 0 (her kind), b = her diet code: a step into a wild Loika, the creature line
export const MSG_DUSK = 11;           // a = light to the night
export const MSG_NIGHT = 12;          // a = light to the dawn
export const MSG_NEW_DAY = 13;        // a = the part the new day starts in
export const MSG_TURN_FRUIT = 14;     // a = how many bushes bear fruit again: "Fruit is back on one bush."
export const MSG_TURN_QUIET = 15;     // "A quiet turn. Little changed."
export const MSG_RANGE = 16;          // past the Probe's reach
export const MSG_NOT_ABOARD = 17;     // land the rewrite does not hold yet
// the tile across the edge does not walk and is not one a word names: "Cliff · too steep · no stairs this way"
export const MSG_CROSS_STEEP = 18;
export const MSG_PLACE_NAMED = 19;    // the place's name, the first time he is in it
export const MSG_SHORE = 20;          // the realm's border
export const MSG_NEXT_DOOR = 21;      // the Call's round reached into a cell next door
export const MSG_BLOCK_SLAB = 22;
export const MSG_BLOCK_POD = 23;
export const MSG_SLAB_BUDGE = 24;
export const MSG_PUSH_POD = 25;
export const MSG_PUSH_MAT = 26;       // a = Essence taken
export const MSG_PUSH_FIND = 27;      // a = Data taken
export const MSG_FULL = 28;           // a = the supply that is full (MAT_*)
export const MSG_TOOK_POD = 29;
// the Call's list of what is in sight: see rules/left.mjs for how a and b carry the ways and the counts
export const MSG_CALL_LEFT = 30;
// "End it only at the start: Start · north": a = the way (1 to 8, 0 none), b = the cells away on the
// reach view (0 in a place)
export const MSG_END_FAR = 31;
// a = the Loika's id: "Gale takes the fruit from your hand. Tonight she sleeps in her pod, if she is left in peace."
export const MSG_FED = 32;
export const MSG_DUSK_FED = 33;       // a = the first Loika fed (id), b = how many were fed (0: a kind that settles, the Tuikis)
export const MSG_NIGHT_FED = 34;      // a = id: "Night. Gale sleeps in her pod"
export const MSG_NIGHT_FED_MORE = 35; // a = id of the first, b = how many others
export const MSG_NIGHT_WOKEN = 36;    // a = id: "Night. Gale was woken · no pod tonight"
export const MSG_WOKE_SET = 37;       // a = id: "Gale woke where her pod lay"
export const MSG_TOOK_HER = 38;       // a = id: "Gale's pod · it goes home in the crate"
export const MSG_NOTHING_MOVING = 39; // a wait in which nothing changed in sight: "Nothing is moving here · ← menu"
export const MSG_DOCKED = 40;         // a field press while docked, refused: a = DOCK_SAY_* (the first of a dock says why and what to do)
// the Station took crates at the dock: a = the pods in them (0: the supplies alone) — "The Station has them · 2 pods"
export const MSG_STATION_HAS = 41;
export const MSG_DOCK_TEACH = 42;     // on the start map with a crate in the Bay and nothing else to say: "Below: Dock the Companion"
export const MSG_BLOCK_WADE = 43;     // "Shallow water · a Tuliko could take you over"
export const MSG_BLOCK_SCREE = 44;    // "Loose scree · a Tuliko could take you over"
export const MSG_DIG_LINE = 45;       // a = 0 up or 1 down, b = the last line, 0 to 3 (ui/dig-lines.mjs); the page shows the dig on show's
export const MSG_PRESS_BUMP = 46;     // "Press fruit on a stone or tree · or put it down"
export const MSG_WAIT_WORDS = 47;    // a wait that changed the weather: a and b hold the parts (rules/wait-words.mjs, data/wait-words.mjs)
export const MSG_REFUSE_DEW = 48;     // a full hold of Essence: "Your Essence is full (20 of 20) · the cup keeps its dew"; nothing is spent
export const MSG_REFUSE_CHARGE = 49;  // a full hold of Energy: "... the stone keeps its charge"
export const MSG_REFUSE_TUFT = 50;    // a full hold of Essence: "... the tuft stays where it is"
export const MSG_TOOK_CHARGE = 51;    // a = Energy taken: "+2 Energy · it goes home in the crate"
export const MSG_TOOK_ESSENCE = 52;   // a = Essence taken: "+1 Essence · it feeds the Station" (a cup, a tuft or pressed fruit)
export const MSG_READ_MARK = 53;      // a = Data taken: "+3 Data"
export const MSG_MARK_FULL = 54;      // facing no press with the hold full of Data: "Data full · mark stays"
export const MSG_PRESS_NO_ROOM = 55;  // a = the Essence held: "Essence 20 of 20 · no room to press the fruit"
export const MSG_PRESS_LOST = 56;     // "Essence full (20 of 20) · the rest is lost"
export const MSG_STONE_KEEPS = 57;    // a = the supply that took part (MAT_*): "Your Energy is full (20 of 20) · the stone keeps the rest"
// the first plate lost on the expedition: the 'shield' sign's own line, "Plate lost · lose them all and the Probe breaks"
export const MSG_PLATE_LOST_FIRST = 58;
export const MSG_STRUCK_AGAIN = 59;       // a later plate lost: "Struck again · a plate lost"
export const MSG_DARK_GOES = 60;      // "The Probe goes dark. Your pods fall here. Walk back to the flag."
export const MSG_DARK_REFUSE = 61;    // "The Probe is dark · walk back to the flag": a take, a Call or an offer asked of a dark Probe
export const MSG_SKULL_LIES = 62;     // "The pods you lost lie here": he came down into the place that holds the skull's pods
// a named Loika's sleep habit starts: a = what the card still asks (data/habit.mjs WANT_*): "she walks a small circle · curling up to sleep
// · still to learn: her coat"
export const MSG_HAB_TELL = 63;
export const MSG_HAB_BEAT = 64;       // a = the beat (0 to 3): "she goes round once"
export const MSG_HAB_LOST = 65;       // "It heard you · the habit is lost"
export const MSG_TEACH_FRUIT = 66;    // a = the Loika's id: "Mallow eats fruit · pick it from a bush"
// 67 was New world (menu row gone). Saves hold message numbers (held_kind): 67 is never used again and says nothing.
export const MSG_RETIRED_67 = 67;
export const MSG_TEACH_GO = 68;       // on the reach view on the first walk, nothing else to say: "Press ✓ to go into this place"
export const MSG_HAB_NOTE = 69;       // a = her id, b = the parts (data/habit.mjs NOTE_B_*): "Mallow · keeping still · from near"
export const MSG_KEPT = 70;           // a = why the hold ended (data/ease.mjs KEEP_*): "Kept still · ten light gone"
export const MSG_BRING_FRUIT = 71;    // a = the kind in front (data/species.mjs): "The Loika watches you · bring fruit, or Call"
export const MSG_TEACH_STONE = 72;    // on the first walk, a charged stone on the screen: "A charged stone · ✓ takes its Energy"
export const MSG_TEACH_STRIKE = 73;   // on the first walk, an unread strike mark on the screen: "Strike mark · Data"
export const MSG_POD_SHUT = 74;       // a = her id: a step into her pod before morning, "Gale sleeps. Her pod stays shut until morning."
export const MSG_EASE_SAY = 75;       // a = her id, b = what her ease did (data/ease.mjs EASE_SAY_*): "Hazel heard that · she is watching"
export const MSG_MEAL_EATING = 76;    // a = the kind, b = 1 when the Station knows it: "The Untuva is eating the fruit"
export const MSG_MEAL_ATE = 77;       // the same: "The Untuva ate your fruit" (a kind that keeps no routine; she is fed instead)
// a = the kind, b = 1 if it paid Data, +2 if the kind is known, +SETTLED_FULL if the hold is full, and her name's number << SETTLED_NAME
// once she is a bonded settler: "+1 Data · the Tuikis settled"
export const MSG_SETTLED = 78;
export const SETTLED_FULL = 4;        // MSG_SETTLED's b: the Data was not paid and the hold is full
export const SETTLED_NAME = 3;        // MSG_SETTLED's b: her name's number stands above this many bits
export const MSG_SET_OUT_DAWN = 79;   // a set-out in the night's light: the night passed first, "A new day · you set out at dawn"
export const MSG_TURN_MOVED = 80;     // a = the kind (-1: unknown), b = its way (WAY_CLOSE: spread out): "The Loikas moved north."
export const MSG_TURN_STORM = 81;     // a = the kind of place (TURN_PLACE_*), b = 1 if it moved: "A storm charged stones in the meadows."
export const MSG_TURN_YOUNG = 82;     // a = the kind (-1: unknown), b = the place (TURN_PLACE_*): "Young Loikas appeared in the woods."
export const MSG_SIGN_WARN = 83;      // a sign (data/signs.mjs): "Lightning strikes here next"
export const MSG_SIGN_SHELTER = 84;   // a sign: "Overhangs and caves, not trees"
export const MSG_SIGN_FOG = 85;       // a sign: "Fog · creatures calm, sight short"
export const MSG_SIGN_MUFFLED = 86;   // a sign: "The fog muffles your Call"
export const MSG_RAIN_LULL = 87;      // a lull in a place where it was raining: "The rain eases for a moment"
export const MSG_TEACH_END = 88;     // on the reach view on the first walk, a pod in the Case at the start: "← End · ..."
export const MSG_MEAL_AWAY = 89;     // a = where it stands (data/where.mjs): "Something ate the fruit by the water", a meal off the screen
export const MSG_BEAT_SAY = 90;      // a = her id, b = what she does (data/beat.mjs BEAT_SAY_*): "Mallow grooms her tail"
export const MSG_SIGN_RING = 91;     // a sign: "The ring · a wild one inside it hears your steps."
export const MSG_BLOCK_CREATURE = 92;   // a = the kind: a step into a wild creature of another kind, "An Untuva is there"
export const MSG_TAKE_ASK = 93;   // a = her id: the take-her-up confirm waits, "Take Mallow up? · ← Leave her asleep"
export const MSG_CASSETTE_CARD = 94;   // a = the cassette (its number in the realm's set): the card of what it carries, before it is taken
export const MSG_CASSETTE_FULL = 95;   // the satchel has no place: "The satchel is full · the cassette stays"
export const MSG_TOOK_CASSETTE = 96;   // a = the cassette: "The cassette is in your satchel"
export const MSG_NIGHT_CASSETTE = 97;   // a = the cassette: at nightfall, "Nightfall · Hazel's cassette rides home in the satchel"
export const MSG_CASSETTE_LIES = 98;   // a = the cassette: it has come to lie, "Something lies by Gale's bed"
export const MSG_MORNING_FIND = 99;   // the first line of a day that follows a night at the camp, when the night left prints round it
export const MSG_DREW_EATING = 100;   // a = the kind, b = 1 when the Station knows it: "The Tuikis is drinking the dew"
export const MSG_DREW_AWAY = 101;     // a = where it stands (data/where.mjs): "Something drank the dew by the water", off the screen
export const MSG_SIGN_PARTNER = 102;   // a sign: "<name> walks at your heel"; the first place a partner walks in
export const MSG_NAP = 103;         // a = the kind, b = known + name x 2 if named + NAP_POD: "Fig eats very well, and naps where she ate."
export const MSG_NAP_POD = 104;     // the same: "The Untuva wakes and trundles on."
export const MSG_NAP_WOKEN = 105;   // the same: "Your step wakes the Untuva. She trundles off, and leaves no pod."
export const MSG_NAP_STRUCK = 106; // the same, for a strike: "The strike wakes the Untuva. She stays put, and leaves no pod."
export const NAP_POD = 65536;       // added to MSG_NAP's b when she became her pod: a named one is then told to take up
export const MSG_ROUND_EAT = 107;   // a = the kind, b = her name's number x 2 when named: "Fig noses under the bush and eats ..."
export const MSG_LAND_NAMED = 108;   // a = the land's LANDK_ kind (data/map.mjs), at every crossing; b 1 the first time he stands in it
export const MSG_DUSK_KINDS = 109;   // a = id of the first bonded today, b = how many were: the day's bonded ones are of more than one kind
export const MSG_NIGHT_KINDS = 110;   // a = id of the first closed, b = how many others: the same, at night
export const MSG_SIGN_GLOW_FOG = 111;    // a sign: the Tuikis at his heel, a Call in a fog bank, first time
export const MSG_SIGN_GLOW_DARK = 112;   // a sign: the same, first time at night
export const MSG_LEE = 113;          // her lee holds, the first time on a walk: "<name> plants herself beside you."
export const MSG_TEACH_WARM = 114;   // first walk, a stone only warm on the screen: "A warm stone · its Energy builds things at home"
export const MSG_PT_SETTLES = 115;   // the partner Peplos settles: weather is coming
export const MSG_PT_BOUNCES = 116;   // the partner Peplos bounces again: it will clear soon
export const MSG_SIGN_RING_MORE = 117;   // a sign: the Tuliko along, the first time: "With <name> along, you can go one ring further."
export const MSG_SIGN_HIDE = 118;   // a sign: the Wickle at his heel hides him in the reeds, first time: "The stems close round you..."
export const MSG_SIGN_NOSE_HERE = 119;   // a sign: the Untuva at his heel smells a buried pod, first time, he stands next to its tile
export const MSG_SIGN_NOSE_NEAR = 120;   // the same, he is farther off
export const MSG_SIGN_LANDMARK = 121;    // a sign: a landmark the Station named is found; the map and look around draw its mark
export const MSG_SIGN_LANDMARK_Q = 122;  // a sign: a landmark the Station told of, not found yet
export const MSG_SIGN_BED = 123;         // a sign: the bed of a Loika he fed today
export const MSG_SIGN_KEEPS = 124;       // a sign: the dotted ring of a haunt she keeps by day
export const MSG_SIGN_SEEN = 125;        // a sign: where a Loika was last seen
// a = her id (NO_LOIKA for a plain pod), b = the pods in the case: "Your Case is full (2 of 2) · Pillar sleeps on in her pod"
export const MSG_CASE_FULL = 126;
export const MSG_PUT_DOWN = 127;   // a = her id (NO_LOIKA for a plain pod): a pod of the case put down, "The pod · put down"
export const MSG_SWEEP_SAYS = 128;   // a, b: what the sweep read, nearer first (SWEEP_* x 16 + WAY_*); b 0 for one
export const MSG_LANDMARK_PAID = 129;   // a = how many landmarks paid, b = the cell of the one: "<Name> · found · +3 Data"
export const MSG_LANDMARK_WAITS = 130;   // a = how many wait, b = the cell of one: "<Name> · found", then "3 Data when there is room" below
export const MSG_ROUND_BURIED = 131;   // a wild Untuva stops by a pod buried in the place: "She stops, face to the moss ..."
export const MSG_TEACH_COLD = 132;   // after the first expedition, a place entered last time with no stone giving
export const MSG_NO_WAY_BACK = 133;   // Go in on a place no walk leads back from: "No way back to the flag · can’t go in here"
export const MSG_POD_OPENED = 134;   // a = id of the first pod that opened at morning, b = how many others: "Gale woke · her pod opened"
export const MSG_FIND_PICKED = 135;   // a = the kind picked in Find a kind (paid): "Untuva · marked on the Map today", on the start map
export const MSG_SWAP_ASK = 136;   // a = her id, b = her who: the take-her-up question with a full Case, one row for each pod of the Case
export const MSG_SWAPPED = 137;   // a = her who (taken up), b = the who of the pod put down (+ SWAP_PLAIN when it was a plain pod)
export const MSG_COUNT = 138;
