// The words of the end of an expedition, as the editor wrote them in the reference (prototypes/exploration/src/data/words.mjs
// WORDS.case and WORDS.waits, field-words.mjs PRESS_TEXT.endFar and TIER_NAME, field-lines.mjs FIRST_TEXT.empty, index.html
// drawSealed and sealPreview, commit f901589). None is new. A screen looks a word up by code; a line with a number in it is its
// parts, the number between them.

// The menu's row and the Case's bottom line.
export const WORD_END = 'End expedition';
export const WORD_FIELD = 'field';

// "Brought home": pods, finds and pages; each count's word by its number, one then many.
export const WORD_TALLY_TITLE = 'Brought home';
export const WORD_TALLY_ONE = ['pod', 'find', 'page'];
export const WORD_TALLY_MANY = ['pods', 'finds', 'pages'];

// What End will do, said in the Case's panel (the reference's sealPreview), the cases in the order of END_*.
export const WORD_WAITS = ['Nothing explored · the world waits', 'your finds stay in the hold'];
export const WORD_FULL_BAY = ['Bay full · your finds stay in the hold', 'dock to free it'];
export const WORD_MENDS_SHIELD = 'Docking mends the Shield';   // the last line of the preview when the expedition has lost a plate
export const WORD_SEALS = ['Seals ', ' · crate ', ' of '];
export const WORD_SEALS_TAIL = 'The Station takes it when you dock';
// "Seals Gale, asleep + supplies · crate 1 of 3": her name, then what else the crate holds
export const WORD_SLEEP_SEALS = ['Seals ', ', asleep + '];
export const WORD_SLEEP_TAIL = 'She wakes at the Station';
export const WORD_SLEEP_BAY_FULL = ['Bay full · ', ' wakes here at first light · dock to empty the bay'];
export const WORD_THE_SUPPLIES = 'the supplies';
export const WORD_PLUS = ' + ';
export const WORD_AND = ' and ';
export const WORD_SUPPLIES = 'supplies';
export const WORD_POD_ONE = ' pod';
export const WORD_POD_MANY = ' pods';
export const WORD_NUM_SMALL = ['no', 'one', 'two', 'three'];

// The way back to the start, and what is said when End is pressed away from it (PRESS_TEXT.endFar over SEND_TXT.hint).
export const WORD_START = 'Start';
// Where he must stand to end it: said on the greyed row, and in front of the way back when End is pressed away from it.
export const WORD_END_WHERE = 'only at the start';
export const WORD_FAR = 'End it ' + WORD_END_WHERE + ': ';
export const WORD_ABOUT = ' · about ';
export const WORD_CELL_ONE = ' cell';
export const WORD_CELL_MANY = ' cells';
export const WORD_WAYS = ['', 'north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

// The Case's crates (WORDS.case): the place under the brackets, what a crate holds.
export const WORD_CRATE_NAME = 'Crate ';
export const WORD_CRATE_WHEN = 'sealed · day ';
export const WORD_CRATE_NONE = 'A crate with nothing in it';
export const WORD_CASSETTES = [' cassette', ' cassettes'];   // "1 cassette", "2 cassettes": what a crate holds of them
export const WORD_SATCHEL = [' rides in the satchel.', ' ride in the satchel.'];   // "1 cassette rides in the satchel.": cassettes that come home outside a crate
export const WORD_CRATE_HAS = [' pod', ' pods', ' Energy', ' Data', ' Essence'];

// The goal line of the sealed screen (the reference's goalLine after the end, with a crate in the Bay), the teaching line over it, and
// the bottom line's check words there.
export const WORD_GOAL_DOCK = 'Dock the Companion · the pod goes home';
export const WORD_GOAL_DOCK_FINDS = 'Dock the Companion · your finds go home';
export const WORD_TEACH_DOCK = 'Dock: the key below';
export const WORD_NEXT = 'Next expedition';
export const WORD_MENU = 'menu';
export const WORD_OPEN = 'Open ';       // the menu's check words for a row that opens a face: "Open Case"
export const WORD_CLOSE = 'close';      // the menu's way out

// The sealed screen's menu (index.html menuItems, drawMenu, LINE_OK): its title.
export const WORD_MENU_TITLE = 'Menu';

// The sealed screen (drawSealed).
export const WORD_ENDED = ['Expedition ', ' ended'];
export const WORD_WHY_ENDED = 'You ended the expedition.';
export const WORD_DAYS = [' day', ' days'];
export const WORD_DAYS_UNKNOWN = 'days not known';   // an old save's expedition that was out when it was loaded
export const WORD_PLACES = [' place walked', ' places walked'];
export const WORD_SEALED = 'Sealed';
export const WORD_EXPEDITION = 'Expedition ';
// The sealed screen once the Station has taken the crates while the Companion is still docked (editor, bus 97a95e2b4e).
export const WORD_HOME_AGAIN = 'Home again';
export const WORD_AT_STATION = 'Your crate is at the Station.';
export const WORD_NOTHING_EXPLORED = 'Nothing explored';
export const WORD_WORLD_WAITS = ['The world waits · nothing is sealed.', 'Your finds stay in the hold.'];
export const WORD_BAY_FULL = ['Bay full', 'Your finds stay in the hold, unsealed.', 'A break would lose them.'];
export const WORD_EMPTY_CRATE = 'An empty crate';
// The break's card (index.html :7375-7378): "One pod lies where it broke." / "Two pods lie where it broke.", or the empty hold;
// "Lost: 3 Energy, 2 Essence" or "Lost: nothing".
export const WORD_BROKE = 'The Probe broke';
export const WORD_BROKE_PODS = [' pod lies where it broke.', ' pods lie where it broke.'];
export const WORD_BROKE_EMPTY = 'Nothing was in the hold.';
export const WORD_BROKE_LOST = ['Lost: ', ', ', 'nothing'];
export const WORD_BROKE_MENDS = 'Docking mends the Probe for free.';
export const WORD_YIELD = ['+', ' Data · ', ' place · ', ' creature act'];   // "+0 Data · starter place · 0 creature acts"
export const WORD_TIER = ['', 'starter', 'early', 'mid', 'late'];
export const WORD_CRATES_SEALED = [' crate', ' crates', ' sealed · dock to transfer'];
export const WORD_STATION_TAKES = 'The Station takes them when you dock';
export const WORD_CRATE_EMPTY = 'empty';
export const WORD_MEANWHILE = 'Meanwhile, the world turned';
export const WORD_WORLD_TURN = 'World turn ';   // the world's turn number is the nights passed, and one
