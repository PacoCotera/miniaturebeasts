// The words of the map screen, by code: the editor's (internal repo bus 0958ef6e0e, 2026-12-02). Each fits the bottom line's 18 characters.
// The back word carries no arrow of its own: the bottom line draws the back arrow before it, as it does for "menu" in a place.
export const WORD_MAP_ROW = 'Map';                    // the field menu's row
export const WORD_MAP_CLOSE = 'Leave';                // what back does on the map (the bottom line)
export const WORD_MAP_CALL_WHOLE = 'Call · whole land';
export const WORD_MAP_CALL_CLOSER = 'Call · your reach';

// The layers' words, the editor's (bus ca6a99, 2026-12-05): they stand as they are. The five states of Call's hold, in the order
// MAP_SHOW has them (data/map.mjs), and the hint of the key, long and short.
export const WORD_LAYER_STATE = ['All marks', 'Mibis', 'Finds', 'Trail', 'Land only'];
export const WORD_LAYER_HOLD = 'hold Call · layers';
export const WORD_LAYER_HOLD_SHORT = 'hold · layers';

// The reach view's words, copied from the reference's MAP_TEXT: the cell he faces, a shut side, a cell not shown, one past the reach.
export const WORD_MAP_AHEAD = 'Ahead: ';
export const WORD_MAP_CLIFF = 'cliff';
export const WORD_MAP_FOG = 'fog';
export const WORD_MAP_RANGE_EDGE = 'edge of range';
export const WORD_MAP_SCREE = 'loose scree';
export const WORD_MAP_BANK = 'earth bank';
export const WORD_MAP_MORE_LAND = 'more land';
// The land beyond an edge, by the word of its slot (stand-ins until the editor rules: one word for any land but the Meadows).
// a land's word by its kind (data/map.mjs LANDK_MEADOWS, LANDK_CLIFFS, LANDK_HILLS, LANDK_TALLWOOD)
export const WORD_FAR_LAND = ['the Meadows', 'the Cliffs', 'the Hills', 'the Tallwood'];
export const WORD_TOWARD = 'toward ';   // before a land's name on the start map's foot: "toward the Cliffs"
// The line when he stands in a land (the editor, 12-22; 12-31): the land's word (above) stands between A and END; NEW follows the first
// time he is ever in it.
export const WORD_LAND_NEW_A = 'You walk into ';
export const WORD_LAND_END = '.';
export const WORD_LAND_NEW = ' It is all new ground here.';
export const WORD_MAP_HIGH_CLIFFS = 'high cliffs';
export const WORD_MAP_SHORE = 'shore';
export const WORD_SIGN_POD = 'pod found';                // the signs the reach view names, in the reference's SIGN_NAME
export const WORD_SIGN_TRACKS = 'tracks';
export const WORD_SIGN_BEAT = 'slow beat';
export const WORD_SIGN_BOLT = 'bolt';
export const WORD_AT_START = 'The start · end the expedition here';   // the place's box when he walks back into the flag's place
export const WORD_START_COLD = 'no warm stone here today';   // the start map's foot: a start with no bolt, after the first expedition
export const WORD_SIGN_WARM = 'warm stone';
export const WORD_TEACH_END = '← End · your finds go in a crate';   // the reference's FIRST_TEXT.teach.endHere
export const WORD_TEACH_GO ='Press ✓ to go into this place';   // the reference's FIRST_TEXT.teach.go

export const WORD_START_NOTE = 'storm start';   // the start map's title bar, right side (the reference's START_TEXT.noteWeather)

// The start map's storm words for the cell under the cursor (the reference's START_TEXT), copied as the reference says them.
export const WORD_STORM_IN = 'in the storm';
export const WORD_STORM_BEHIND = 'storm moving away';
export const WORD_STORM_LIGHT = ['storm here in ', ' light'];   // before the number, after it

// The map card's words, the editor's, final (/home/mb/mb/editorial/game-words/map-card.md, bus 0065f716d4 and 4fa67f, 2026-12-03),
// letter for letter. What the game fills stands before or after the piece as its comment says; the middle dot is the game's own.
export const WORD_CARD_SEEN_TODAY = ' · seen today';            // after the place's name
export const WORD_CARD_SEEN_BEFORE = ' · seen before';
export const WORD_CARD_SURVEYED = 'Surveyed · not seen yet';
export const WORD_CARD_NOT_KNOWN = 'Not known';
export const WORD_CARD_WHO_TODAY = ' · seen T';                 // after a Loika's name, the turn after it (her page writes the T so)
// What a skull, a slow beat and a bolt mean, said on the card in place of the reach view's names; two on one tile are joined "x, y".
export const WORD_CARD_SKULL = 'your lost pods lie here';
export const WORD_CARD_BEAT = 'a pod not found yet';
export const WORD_CARD_BOLT = 'a charged stone';
export const WORD_CARD_WARM = 'a warm stone';
// After a sign's words, the side of the place it lies in: "a charged stone · north side", the middle "· in the middle".
// What the sweep read and he cannot see, in the bottom line, said with the way as the fruit is ("charged stone north"), by SWEEP_* kind.
export const WORD_SWEEP = ['', 'charged stone', 'slow beat', 'warm stone'];
// The arrival line (editorial 12-24): the Probe reads it once on coming into the place; the way follows, "close by" within two tiles.
export const WORD_SWEEP_SAYS = [
  '', 'The Probe reads a charged stone · ', 'The Probe reads a slow beat, a pod · ', 'The Probe reads a warm stone · ',
];
// The short forms of the bottom line, tried where the middle has no room for the long one ("stone north").
export const WORD_SWEEP_SHORT = ['', 'stone', 'beat', 'warm stone'];
// The last form tried: the warm stone keeps "warm", so it is never taken for a charged one ("warm north").
export const WORD_SWEEP_LEAST = ['', 'stone', 'beat', 'warm'];
export const WORD_CARD_SIDE = ' side';
export const WORD_CARD_MIDDLE = 'in the middle';
export const WORD_CARD_TRACKS ='Tracks · creatures here';
export const WORD_CARD_POD = 'Pod · found, not taken';
export const WORD_CARD_FRUIT_ONE = 'Fruit · seen, not taken';
export const WORD_CARD_FRUIT_MORE = ' fruit · seen, not taken';  // after the count
// The first-time lines of the marks the map and look around draw (data/signs.mjs): each is said once, and its tile joins the Probe's signs.
export const WORD_SIGN_LANDMARK = 'The landmark. Hold Call to read its name.';
export const WORD_SIGN_LANDMARK_Q = 'Landmark ? · the Station told of it. You have not found it yet.';
export const WORD_SIGN_BED = 'A bed · she sleeps here tonight.';
export const WORD_SIGN_KEEPS = 'The dotted ring · she keeps here by day.';
export const WORD_SIGN_SEEN = 'Last seen · she stood here when you last saw her. Faded: an earlier day.';
export const WORD_CARD_LANDMARK = ' · a landmark';              // after the landmark's name
export const WORD_ARRIVE_LANDMARK_TOLD = 'A landmark is here. Go find it.';   // the place-name box, coming into a place whose landmark is not found
export const WORD_CARD_LANDMARK_NO_NAME = '? · a landmark, not named';
export const WORD_CARD_LANDMARK_TOLD = '? · a landmark';
export const WORD_CARD_REST = 'rest here at night';             // the card's promise, a line of its own under a found landmark's line
export const WORD_CARD_REST_TOLD = 'rest here once found';      // the same under a landmark not found
export const WORD_CARD_LANDMARK_REST = 'a landmark · rest here at night';   // a found, named landmark's line
// A found landmark's gift, a line of its own, by the landmark's kind (land/landmarks-k.mjs LM_*); the Hollow Tree keeps none.
export const WORD_CARD_GIFT = ['', 'the Probe reads farther here', 'charged by every storm', 'dew cups every dawn', '', ''];
// The line a landmark's first finding pays with (state of rules/signs-marks.mjs): "<Name> · found · +3 Data", or the count of them.
export const WORD_LM_NO_NAME = 'A landmark';
export const WORD_LM_WAITS = ' · found\n';                  // "<Name> · found", then "3 Data when there is room" on a line of its own
export const WORD_LM_WAITS_END = ' Data when there is room';
export const WORD_LM_MORE_WAITS = ' landmarks found\n';        // "3 landmarks found", then "9 Data when there is room"
export const WORD_LM_PAID = ' · found · +';
export const WORD_LM_MORE = [' landmarks found · +', ' Data'];
export const WORD_CARD_TRAIL = 'Trail · the way you walked';
// The two lines of names (the editor, bus edf8ca 2026-12-06): the Loikas that keep in the place, the kinds seen in it. The names run on
// after the words, joined with ', '; names that run past the line's room are cut at the last that fits and end with the count left out.
export const WORD_CARD_KEEPS = 'Keeps here · ';
export const WORD_CARD_KINDS = 'Kinds seen · ';
export const WORD_CARD_MORE = ' +';                              // before the count of the names left out

// The finder's line for a named Loika (docs/map.md): "Mallow · seen today · 2 places north", with
// the way in the words the goal band uses (data/words.mjs WORD_WAY).
export const WORD_FIND_PLACE = ' place ';                      // after the count of one
export const WORD_FIND_PLACES = ' places ';
export const WORD_FIND_HERE = ' · here';                        // after her name, when she was last seen in his own place
// ✓ on her page once she has been seen: the map opens on her. Not the reference's words, so not in her-words.mjs (checked against it).
export const WORD_FIND_HER = 'Find her';

// The way to the target, on the card of the place that is the target (docs/map.md): the crossings and the light they cost, then what
// the flag costs from there, in light as the line's own unit: "3 crossings · 30 light · +10 to the flag".
export const WORD_WAY_CROSSING = ' crossing';
export const WORD_WAY_CROSSINGS = ' crossings';
export const WORD_WAY_LIGHT = ' light';
export const WORD_WAY_THEN_FLAG = ' · +';
export const WORD_WAY_TO_FLAG = ' to the flag';
// The card's row where Go there is offered (rules/go-there.mjs), before the way's price: "✓ Go there · 3 crossings · 30 light".
// Stand-ins for the editor's words, as the file's other lines are.
export const WORD_GO_THERE = '✓ Go there · ';
export const WORD_WAY_NONE = 'No way known yet';
export const WORD_WAY_BACK = '✓ on the flag · way back';   // the card's last line, away from the flag (the Case key does it too, unnamed)

// His own marks (docs/map.md). Stand-ins for the editor, who rules on them: the builder wrote them, short enough for the bottom
// line (18 characters, the long form first) and the card.
export const WORD_MARK_HERE = 'Mark this place';                // the card's line while he picks a shape
export const WORD_MARK_BACK = 'Cancel';                         // what back does while he picks (the bottom line)
export const WORD_MARK_KEYS = ['◀ ▶ shape · ✓ drop', '◀ ▶ · ✓ drop'];   // the bottom line while he picks
export const WORD_MARK_OLDEST = 'Eight marks · the oldest went';   // the card's line after a ninth mark took the oldest one's place
