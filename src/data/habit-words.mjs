// The words of a habit that plays, copied letter for letter from the reference (prototypes/exploration/src/data/words.mjs WORDS.habit,
// commit f901589). None is new.
// The tell's line is "<tell> · <card>": the card names the habit and what is still to learn of it.

// The tell of each habit and its four beats, by habit code (data/habit.mjs: none, sleep, calm, shake). The shake's last beat is the
// reference's own working words ([copy] there: "editorial's wording to confirm"); the editor has given none.
export const WORD_TELL = [
  '', 'she walks a small circle', 'she stops · ears up, her head turns', 'her nose lifts · the rain is thinning',
  'she sniffs the air · time for fruit', 'she stops eating · her head sinks', 'she lifts her tail · the tip warms to gold',
  'she flutters down to a leaf',
  'she turns her side to the sun', 'she lands · her plume tips', 'her plume goes still · she looks up',
  'she noses at a gap between two stones', 'she scratches at the bank', 'the grass stirs · she leans',
  'the rain has stopped · she is wet', 'she stops at the edge · she looks down',
  'she stops · her head goes down, her front feet set wide', 'she lifts her head toward the next bush',
];
// Her first stop of the day: an Azkon's lumbering tell says only "a bush" (the next one is no other yet). The bit TELL_FIRST_STOP of the
// tell's row (data/habit.mjs) carries it in the tell's note.
export const WORD_TELL_FIRST = 'she lifts her head toward a bush';
export const WORD_BEAT = [
  [],
  ['she goes round once', 'she folds her legs', 'her nose goes under her tail', 'her breathing slows'],
  ['she stops and looks', 'she sits a little lower', 'the wary one\'s startle drops', 'it comes closer'],
  ['a shiver runs from her head back', 'the fur flies', 'she turns to the water and trots on', 'the drops settle where she stood'],
  ['she turns to her bush', 'one slow step, then a sniff', 'another step, no hurry', 'she trundles on'],
  ['she chews the last of it', 'she sits down where she is', 'her nose goes under her fleece', 'she is asleep'],
  ['she lifts her tail', 'the tip warms to gold', 'the stones around her show', 'the light sinks back'],
  ['she bends to the leaf', 'a drop, still round', 'she drinks', 'she is up and gone'],
  ['her slats tip to the light', 'she holds them there', 'she hardly moves', 'her slats settle again'],
  ['a hop, plume and all', 'another, higher', 'she hardly touches the grass', 'she lands, wings up'],
  ['she stops in the grass', 'her face tips up', 'still looking, no hurry', 'she gazes straight up'],
  ['she scrapes at the grit', 'the grit flies behind her', 'her head and shoulders go in', 'only her tail shows'],
  ['the spade paws go', 'the earth slides down behind', 'the soil climbs the wall', 'there is a way up now'],
  ['she leans one way', 'then back, with the stems', 'her plume follows, late', 'still again in the grass'],
  ['her scales lift, one row', 'then the next', 'she stands, every scale up', 'they settle, dry'],
  ['she leans out', 'down she hops', 'she lands, sure-footed', 'and on she walks'],
  ['she sets her feet wide', 'her head goes down', 'she does not give a step', 'she stays where she stands'],
  ['she lifts her head', 'she lumbers across', 'her shoulders roll', 'she is on her way to the fruit'],
];

// The tail of her nap's fourth beat when he stands facing her: the foot reads Keep still there, and that press makes her his pod; the press
// after it reads Take her up (beside the line it extends: 'she is asleep').
export const WORD_BEAT_TAKES_HER = ' · keep still, then ✓ takes her up';

// The same tells when the one who tells has a name he knows: her name stands before these, in place of "she".
export const WORD_TELL_NAMED = [
  '', ' walks a small circle', ' stops · ears up, her head turns', '\'s nose lifts · the rain is thinning',
  ' sniffs the air · time for fruit', ' stops eating · her head sinks', ' lifts her tail · the tip warms to gold',
  ' flutters down to a leaf',
  ' turns her side to the sun', ' lands · her plume tips', '\'s plume goes still · she looks up',
  ' noses at a gap between two stones', ' scratches at the bank', ' leans', ' is wet', ' stops at the edge · she looks down',
  ' stops · her head goes down, her front feet set wide', ' lifts her head toward the next bush',
];
export const WORD_TELL_FIRST_NAMED = ' lifts her head toward a bush';
// What stands before her name in her tell, by habit row ('' for none): the sway's tell opens on the grass, the airing's on the rain
// (editorial's: "the rain has stopped · <Name> is wet").
export const WORD_TELL_LEAD = [
  '', '', '', '', '', '', '', '', '', '', '', '', '', 'the grass stirs · ', 'the rain has stopped · ', '', '', '',
];

// The once-only words that end the tell's line and tell him what to do, joined by the card's ' · '.
export const WORD_TELL_KEEP = 'keep still to note it';
// The same where the tell was read from far: he walks nearer first.
export const WORD_TELL_NEAR = 'walk nearer to note it';
// A hold that ended on a tell of a creature he has no name for: "Kept still · a wild Loika · napping right where she stopped".
export const WORD_KEPT_WILD = 'a wild ';

// Said when the habit is lost to a heard step, in sight.
export const WORD_LOST = 'It heard you · the habit is lost';

// The card: the habit's name, then what is still to learn ("curling up to sleep · still to learn: her coat"), or "learned".
export const WORD_NAME_SLEEP = 'curling up to sleep';
export const WORD_NAME_CALM = 'calming a wary one';
export const WORD_NAME_SHAKE = 'shaking dry';
export const WORD_NAME_TRUNDLE = 'trundling to fruit';   // the Untuva's habit
export const WORD_NAME_NAP = 'napping right where she stopped';   // the Untuva's second habit
export const WORD_NAME_GLOW = 'lighting her tail tip';   // the Tuikis's habit
export const WORD_NAME_DEW = 'finding dew';   // the Peplos's habit
export const WORD_NAME_SUN = 'slats to the sun';   // the Rupar's habit
export const WORD_NAME_BOUNCE = 'bouncing about';   // the Peplos's second habit
export const WORD_NAME_GAZE = 'gazing straight up';   // the Wickle's habit
export const WORD_NAME_DIG = 'digging in among the stones';   // the Tuikis's second
export const WORD_NAME_BANK = 'digging up a bank';   // the Rupar's second habit
export const WORD_NAME_SWAY = 'swaying with the stems';   // the Wickle's second
export const WORD_NAME_AIR = 'airing her scales';   // the Tuliko's habit
export const WORD_NAME_HOP = 'hopping down a slope';   // the Tuliko's second
export const WORD_NAME_PLANT = 'standing firm';   // the Azkon's habit
export const WORD_NAME_LUMBER = 'lumbering to the next fruit';   // the Azkon's second
export const WORD_CARD_JOIN = ' · ';
export const WORD_CARD_STILL = 'still to learn: ';
export const WORD_CARD_KNOWN = ' · learned';
// What is still to learn, by want (data/habit.mjs WANT_*): her coat, her face, and for the sleep card where she goes at first light.
export const WORD_WANT_SLEEP = ['her coat', 'her face', 'where she goes at first light'];

// A note (WORDS.habit): "<name> · <what she does> · <range> · <what it gave>" then the tail. What she does: a plain sight, or asleep.
export const WORD_NOTE_STILL = 'keeping still';
export const WORD_NOTE_ASLEEP = 'asleep, curled up';
export const WORD_NOTE_RANGE = ['from far', 'from mid range', 'from near'];
// What a note gave, by GOT_* bit (coat, face, where she goes), and the shape it says when it gave nothing:
// a plain sight's, and a sleeper's.
export const WORD_NOTE_GAVE = ['her coat', 'her face', 'where she goes'];
// (A note on the sleep habit in play says where she goes as the card does: WORD_WANT_SLEEP.)
export const WORD_NOTE_SHAPE_STILL = 'a small shape in the grass';
export const WORD_NOTE_SHAPE_SLEEP = 'a round shape low in the grass';
export const WORD_NOTE_SHAPE_CALM = 'she has stopped';
export const WORD_NOTE_SHAPE_SHAKE = 'a small grey shape shivering';
export const WORD_NOTE_SHAPE_TRUNDLE = 'a round shape, moving slowly';
export const WORD_NOTE_SHAPE_NAP = 'a round shape, gone still';
export const WORD_NOTE_SHAPE_GLOW = 'a small gold light, low down';
export const WORD_NOTE_SHAPE_DEW = 'a small shape, low to the ground';
export const WORD_NOTE_SHAPE_GAZE = 'a small shape, standing still';
export const WORD_NOTE_SHAPE_BOUNCE = 'a small shape, up and down';
export const WORD_NOTE_SHAPE_DIG = 'a small russet shape among the stones';
export const WORD_NOTE_SHAPE_PLANT = 'a big still shape';
export const WORD_NOTE_SHAPE_LUMBER = 'a big shape by a bush';
// The tail: the first note of a habit, the day's first sighting of her (each adds 1 Data), a stirring sleeper, a keepsake by item
// (data/hold.mjs ITEM_*, 0 is none), and a full satchel.
export const WORD_NOTE_FIRST = ' · +1 Data';
export const WORD_NOTE_SIGHTING = ' · a sighting · +1 Data';
export const WORD_NOTE_STIRRED = ' · she is stirring · no keepsake until she settles';
export const WORD_NOTE_SAMPLE = [
  '', ' · a gold fleck from her tail for the Station', ' · a whisker for the Station', ' · a shed claw for the Station',
  ' · a downy feather for the Station',
  ' · a shed scale for the Station',   // a Tuikis's claw-coded keepsake (data/hold.mjs item_noun)
  ' · a tuft of her fleece for the Station',   // an Untuva's tuft (her nap's)
  ' · a tuft of her coat for the Station',   // an Azkon's tuft (her standing firm's)
];
// A keepsake whose noun is its kind's own, by habit row ('' says the item's): the Wickle's tuft of her plume.
export const WORD_NOTE_SAMPLE_OWN = [
  '', '', '', '', '', '', '', '', '', '', ' · a tuft of her plume for the Station', '', '',
  ' · a tuft of her plume for the Station', '', '', ' · a tuft of her coat for the Station', '',
];
export const WORD_NOTE_NO_ROOM = ' · The satchel is full · the find stays';

// By habit code (none, sleep, calm, shake): its name, what its card still asks by want (the sleep card's last is its own line; the
// calm's and shake's are what a note gave), and the shape of her a note says when it gave nothing.
// Then the Untuva's two (data/habit.mjs ROW_TRUNDLE, ROW_NAP): her nap is the editor's wording;
// then the Tuikis's glow (ROW_GLOW), the Peplos's dew (ROW_DEW), the Rupar's slats (ROW_SUN), the Peplos's bounce (ROW_BOUNCE), the
// Wickle's gaze, the Tuikis's dig, the Rupar's bank (ROW_BANK), the Wickle's sway, the Tuliko's airing and hop (ROW_HOP) and the Azkon's
// standing firm and lumbering (ROW_PLANT, ROW_LUMBER)
// (her shape is the gaze's: she stands still).
export const WORD_NAME = [
  WORD_NOTE_STILL, WORD_NAME_SLEEP, WORD_NAME_CALM, WORD_NAME_SHAKE, WORD_NAME_TRUNDLE, WORD_NAME_NAP, WORD_NAME_GLOW, WORD_NAME_DEW,
  WORD_NAME_SUN, WORD_NAME_BOUNCE, WORD_NAME_GAZE, WORD_NAME_DIG, WORD_NAME_BANK, WORD_NAME_SWAY, WORD_NAME_AIR, WORD_NAME_HOP,
  WORD_NAME_PLANT, WORD_NAME_LUMBER,
];
export const WORD_WANT = [
  [], WORD_WANT_SLEEP, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE,
  WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE, WORD_NOTE_GAVE,
  WORD_NOTE_GAVE,
];
// By habit row: where she goes, said as the habit's own place when a note gives it ('' says the plain "where she goes"): the sleep
// card's own words; the glow's burrow.
export const WORD_PLACE_SAID = [
  '', WORD_WANT_SLEEP[2], '', '', '', 'where she ate', 'at her burrow', '', 'in the sun', '', '', 'among the stones', 'at her bank', '', '',
  '', 'where she stands', '',
];
export const WORD_SHAPE = [
  WORD_NOTE_SHAPE_STILL, WORD_NOTE_SHAPE_SLEEP, WORD_NOTE_SHAPE_CALM, WORD_NOTE_SHAPE_SHAKE, WORD_NOTE_SHAPE_TRUNDLE, WORD_NOTE_SHAPE_NAP,
  WORD_NOTE_SHAPE_GLOW, WORD_NOTE_SHAPE_DEW, WORD_NOTE_SHAPE_STILL,
  WORD_NOTE_SHAPE_BOUNCE, WORD_NOTE_SHAPE_GAZE, WORD_NOTE_SHAPE_DIG, WORD_NOTE_SHAPE_STILL, WORD_NOTE_SHAPE_STILL,
  WORD_NOTE_SHAPE_GAZE, WORD_NOTE_SHAPE_STILL, WORD_NOTE_SHAPE_PLANT, WORD_NOTE_SHAPE_LUMBER,
];
