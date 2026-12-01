// Constants of the night: feeding a named wild Loika from the hand, her pod at nightfall, taking her up, and first light.
// Plain numbers only, so each line has a C twin. The numbers are the reference's (index.html closeSleepers / wakeSleepers / offer, data/words.mjs DAY_TEXT and WORDS.pod, commit f901589).
// The checks, events and messages count from 140, so they never meet another step's.

// Loikas are told apart by the realm's id (a small whole number); a table by id has this many places.
export const ID_MAX = 256;
export const FED_MAX = 12;      // Loikas fed in one day, in the order they were fed
export const MET_MAX = 16;      // Loikas named so far, in the order they were met

// A named Loika is one in the walk view's window round the explorer (the reference's awayFrom: 6 tiles across, 7 up and down) and in sight: by day all of the window, at night the lamp's 3 tiles and a half.
export const WINDOW_X = 6;
export const WINDOW_Y = 7;
export const SIGHT_NIGHT_SQ = 12;   // hypot <= 3.5 in whole numbers: dx * dx + dy * dy <= 12 (the squares of 3.5 are 12.25)

// A Loika that takes fruit stands eating for this many actions before her routine goes on.
export const EAT_ACTIONS = 2;

// How a pod came (data/hold.mjs holds HOW_GROUND and HOW_SLAB): her night pod carries her id and the tile of her bed.
export const HOW_NIGHT = 2;
export const NO_LOIKA = -1;

// The check button in front of a Loika with fruit in the hand, and in front of a Loika's pod.
export const CHECK_OFFER = 140;      // "Offer fruit"
export const CHECK_TAKE_HER = 141;   // "Take her up"
export const CHECK_ONE_SLEEPER = 142; // "One sleeper only" (dim: the Case holds one sleeper)

// What a press makes: events and messages.
export const EV_FED = 140;          // a = the Loika's id
export const EV_CLOSED = 141;       // a = the Loika's id: her token gave way to her pod
export const EV_WOKE = 142;         // a = the Loika's id: her pod opened at first light
export const EV_TOOK_HER = 143;     // a = the Loika's id: her pod went into the case
export const MSG_FED = 140;         // a = the Loika's id: "Gale takes the fruit from your hand. Tonight she sleeps in her pod, if she is left in peace."
export const MSG_DUSK_FED = 141;    // a = the first Loika fed (id), b = how many were fed
export const MSG_NIGHT_FED = 142;   // a = id: "Night. Gale sleeps in her pod"
export const MSG_NIGHT_FED_MORE = 143;   // a = id of the first, b = how many others
export const MSG_NIGHT_WOKEN = 144; // a = id: "Night. Gale was woken · no pod tonight"
export const MSG_WOKE_SET = 145;    // a = id: "Gale woke where her pod lay"
export const MSG_TOOK_HER = 146;    // a = id: "Gale's pod · it goes home in the crate"
export const MSG_ONE_SLEEPER = 147; // a = id of the sleeper already in the case: "The Case holds one sleeper · Gale is in it"
