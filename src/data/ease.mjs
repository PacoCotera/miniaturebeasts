// A wild Loika's ease and hearing: the reference's carry table (data/walk-data.mjs CARRY, G1's numbers as round 4 tested them) and
// logic/ease.mjs's constants. Plain numbers only, so each line has a C twin.

// Her ease, as the record keeps it (cr_ease).
export const EASE_GRAZE = 0;     // grazing
export const EASE_UP = 1;        // ears up
export const EASE_WATCH = 2;     // watching
export const EASE_GONE = 3;      // bolted

// The gaits a step is heard at (the carry's first row): a tapped arrow creeps, a held arrow's repeats walk.
export const GAIT_CREEP = 0;
export const GAIT_WALK = 1;
export const CARRY_GAIT = [2, 4];

// The ground the step lands on: cover takes a tile off the carry, open ground adds one.
export const GROUND_PLAIN = 0;
export const GROUND_COVER = 1;
export const GROUND_OPEN = 2;
export const CARRY_GROUND = [0, -1, 1];

// The wind against the line from her to the step: downwind (from the step to her), across, upwind.
export const WROW_DOWN = 0;
export const WROW_ACROSS = 1;
export const WROW_UP = 2;
export const CARRY_WIND = [-1, 0, 2];
export const CARRY_RAIN = -1;
export const CARRY_FOG = -2;
export const CARRY_MIN = 1;
export const CARRY_HEEL = 1;   // her partner at his heel: his steps are heard one tile farther (rules/partner.mjs)

// Her wariness (whole percent of the doings): 67 or more is wary (+1), under 34 is calm (-1), else steady.
export const WARY_HIGH = 67;
export const WARY_LOW = 34;

// The stay: light a still explorer may stay within 2 tiles, less twice the creeping carry there.
export const STAY = 10;
export const STAY_NEAR = 2;

// Her quiet counts: the quiet actions in a row that lower ears up to grazing (QUIET_UP) and watching to ears up (QUIET_WATCH).
export const QUIET_UP = 2;
export const QUIET_WATCH = 3;

// What his step was to her: heard, not heard (the stay still runs), or not heard and no stay counted either. rules/ease.mjs ease_heard
// answers HEARD or HEARD_NOT as 1 and 0.
export const HEARD = 1;
export const HEARD_NOT = 0;
export const HEARD_NO_STAY = -1;

// What an action of hers did to her ease (the reference's easeTick events).
export const EASE_EV_NONE = 0;
export const EASE_EV_HEARD = 1;       // to watching
export const EASE_EV_GONE = 2;        // a second heard step: she bolts
export const EASE_EV_SETTLED = 3;     // one step calmer
export const EASE_EV_STIRRED = 4;     // a sleeper's first heard step
export const EASE_EV_CALMED = 5;      // a grazing one's heard step, with the partner's calm over her: ears up, not watching

// What the message box says of an event in sight (the reference's WORDS.ease lines, by the order its easeLoika picks them): the code is
// the note's b. A heard step that was his staying too long has a line of its own. A bolt's line stands over the others.
export const EASE_SAY_HEARD = 0;
export const EASE_SAY_STAYED = 1;
export const EASE_SAY_GONE = 2;
export const EASE_SAY_STIRRED = 3;
export const EASE_SAY_SETTLED = 4;
export const EASE_SAY_CALMED = 5;        // under the partner's calm: "only lifts her ears"
export const EASE_SAY_CALMED_FIRST = 6;  // the first time: the partner's own words follow
export const EASE_PRI = 2;
export const EASE_PRI_GONE = 3;

// A bolt ends once he has stayed more than GONE_SAFE tiles off for GONE_REST actions (or at the next part of day, or the next night).
export const GONE_SAFE = 4;
export const GONE_REST = 6;
export const GONE_NONE = -1;     // cr_gone_key: no bolt kept
export const GONE_NIGHT_AT = 16;   // cr_gone_key: a night's bolt is GONE_NIGHT_AT + the night, a day's is its part of day (0 to 5)
export const GONE_NIGHT_MAX = 30000;   // the night is held at this in the key (an Int16)

// The stage word of the bottom line under a Loika in sight (data/ease-words.mjs WORD_EASE_STAGE): the four eases by their own
// number, then a curled or settling sleeper, then one fed today.
export const EASE_WORD_ASLEEP = 4;
export const EASE_WORD_FED = 5;

// Keeping still (rules/keep.mjs): the most light one hold spends, and why a hold ended (the reference's holdRun). A beat is a hold that
// ran one wait while a habit played in the place: it says nothing of its own. "The day ends" is not here: no wait can end the walk.
// A warned strike and a lost plate end a hold at camp only. KEEP_RESTING is not an ending: a rest at camp has slices to run yet.
export const KEEP_MAX = 10;
export const KEEP_TEN = 0;
export const KEEP_EASE = 1;
export const KEEP_TELL = 2;
export const KEEP_WEATHER = 3;
export const KEEP_PART = 4;
export const KEEP_WARN = 5;
export const KEEP_PLATE = 6;
export const KEEP_BEAT = 7;
export const KEEP_RESTING = 8;
// A hold that ended on a tell says whose habit began (the note's msg_b): the habit's row (low five bits), her kind (five bits: there
// are 20), her id + 1 (0: none).
// The row field also says what a creature did that is no habit (rows from KEEP_SAY_FIRST): the last of the habit rows is below it.
export const KEEP_SAY_SHAKE = 24;      // shaking off the rain
export const KEEP_SAY_FULL = 25;       // has eaten her fill
export const KEEP_SAY_ASLEEP = 26;     // a napper falling asleep where she stopped
export const KEEP_SAY_CURL = 27;       // curling up against the rain
export const KEEP_SAY_GLOW = 28;       // a settled one starting to glow
export const KEEP_SAY_ENDED = 29;      // one of these ended in sight
export const KEEP_SAY_FIRST = 24;
export const KEEP_TELL_KIND_SHIFT = 5;
export const KEEP_TELL_WHO_SHIFT = 10;
export const KEEP_SHOWN = 9;   // a habit's beat was shown in the wait: the beat's line stands, the hold says nothing
// No creature is being offered fruit (the step record's `offered`, rules/keep.mjs keep_offer: a creature's id when one is).
export const OFFER_NONE = -1;
