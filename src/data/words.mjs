// The words of the screens, keyed by a code, as the editor wrote them in the reference (prototypes/exploration/src/data/words.mjs,
// field-lines.mjs, line-words.mjs, commit f901589). None is new. Each row names the code of the thing it says; a screen looks a word up by
// code and never builds a sentence from parts a rule sent.

import { LAND_HEATH } from './turn.mjs';

export const WORD_CHECK_PICK = 'Pick up the fruit';
export const WORD_CHECK_VEILED = 'Veiled · Call to see';
export const WORD_CHECK_FULL = 'Hands full';
export const WORD_NOTHING_SEEN = 'nothing in sight to take';
// after a met Loika's name while her kind is not yet identified (the reference's WORDS.ease.wildKind)
export const WORD_WILD_KIND = 'a wild Loika';
export const WORD_KNOLL_CALL = 'Call · reads all round up here';
export const WORD_KNOLL_CALL_SHORT = 'Call · reads all round';
export const WORD_EXPLORED = 'explored';
export const WORD_NOTHING_LEFT = 'nothing left to take';
export const WORD_FRUIT = 'fruit';
export const WORD_CLOSE_BY = 'close by';
export const WORD_TOOK_FRUIT = '+1 fruit · in your hand for her';

// "n to take", for the bottom line's short form.
export const WORD_TO_TAKE = ' to take';
export const WORD_MORE_TO_TAKE = ' more to take';

// The refusals of a step, WORDS.block of the reference, and the one for a thing under the veil.
export const WORD_BLOCK_WATER = 'Water · no way across';
export const WORD_BLOCK_TREE = 'Tree · in the way';
export const WORD_BLOCK_STONE = 'Stone · in the way';
export const WORD_BLOCK_ROCK = 'Steep rock · no way over';
// A mud or scree tile refuses the step until a partner who crosses it is along (the reference's WADE_BUMP, SCREE_BUMP; a Tuliko takes
// him over mud and scree); the check button says what is lacking.
export const WORD_BLOCK_WADE = 'Shallow water · a Tuliko could take you over';
export const WORD_BLOCK_SCREE = 'Loose scree · a Tuliko could take you over';
export const WORD_CHECK_TULIKO = 'Needs a Tuliko';
export const WORD_CHECK_GO_ACROSS = 'Go across';
// The Rupar at his heel digs a way up or down an earth bank (the editor's words, 12-22): the check button, then the lines of her three digs
// and of the way opening, up and down (rules/partner-dig.mjs).
export const WORD_CHECK_DIG_UP = 'Earth bank · dig a way up';
export const WORD_CHECK_DIG_DOWN = 'Earth bank · dig a way down';
export const WORD_DIG_UP = ['the spade paws go', 'the earth slides down behind', 'the soil climbs the wall', 'there is a way up now'];
export const WORD_DIG_DOWN = ['the spade paws go', 'the edge crumbles away', 'the earth slides down ahead', 'there is a way down now'];
export const WORD_CHECK_PUT_DOWN = 'Put down the fruit';
export const WORD_CHECK_PRESS_DIM = 'Press on a stone or tree';
// A hole a Rupar left (the editor's words): on rock field it is not in turf.
export const WORD_CHECK_HOLE_TURF = 'a fresh hole in the turf';
export const WORD_CHECK_HOLE_ROCK = 'a fresh hole';
export const WORD_PRESS_BUMP = 'Press fruit on a stone or tree · or put it down';
export const WORD_BLOCK_THING ='In the way';
export const WORD_BLOCK_VEILED = 'Something is there under the veil · ))) Call to see';
export const WORD_BLOCK_IS_THERE = ' is there';   // after the article and the kind of a wild creature: "An Untuva is there"

// The compass words, in the order of the WAY_* codes (data/walk.mjs).
export const WORD_WAY = ['close by', 'north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

// ---- the day. The editor's words from the reference (DAY_TEXT, DAY.parts); none are new. ----
export const WORD_PARTS = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'];
export const WORD_DUSK_NEWS = ['Dusk. Night in ', '.'];
export const WORD_NIGHT_NEWS = ['Night. Dawn in ', '.'];
export const WORD_NIGHT_PASSED = ['Night passed. A new day: ', '.'];

// ---- the map and the edge. The editor words from the reference (data/words.mjs WORDS.edgeStep, START_TEXT, LINE_OK, NOT_ON_COMPANION,
// RANGE_TEXT, CLIFF_NO_WAY, SHORE_TEXT); none are new. ----
export const WORD_EDGE_COST = ' light to the next place';
export const WORD_CHECK_START = 'Start here';
export const WORD_CHECK_GO_IN = 'Go in';
export const WORD_RANGE = 'The Probe’s reach ends here · the Probe upgrade goes further';
export const WORD_RANGE_FITTED = 'The Probe’s reach ends here';   // the upgrade is fitted: there is nothing further to point at
export const WORD_NOT_ABOARD = 'This land is not on the Companion yet';
export const WORD_CROSS_STEEP = 'Cliff · too steep · no stairs this way';
export const WORD_SHORE = 'Wide water · no way across';
// Go in on a place no walk leads back from to the flag's place (the editor's line, bus 20814e5652).
export const WORD_NO_WAY_BACK = 'No way back to the flag · can’t go in here';
export const WORD_NEXT_DOOR = ['The Call lifted the land next door · ', 'no finds', ' find', ' finds'];
export const WORD_GOAL_FIND = 'Find a Loika · feed her';
// a rock or wood place of another land, where no Loika lives: the first rung says what may be met there
export const WORD_GOAL_CREATURE = 'Find a creature · keep still';
export const WORD_GOAL_CREATURE_NEAR = ' · keep still near her';
export const WORD_GOAL_FEED = ' · feed her';
export const WORD_GOAL_HOME = 'Bring it home';   // then MID and the side of the start
export const WORD_GOAL_HOME_AT = 'Home · ← menu, End expedition';   // in the start's own place: the pod goes in a crate by End expedition
// The goal band's last-seen line (the reference's WORDS.target.line, the editor's, bus 08:35 MX): "Sorrel · last seen west, in the meadow".
export const WORD_LAST_SEEN = 'last seen';
export const WORD_LAST_HERE = 'here';
export const WORD_HEARD = 'heard to the ';
export const WORD_PRINTS_LEAD = 'her prints lead ';
export const WORD_LAST_IN = 'in the ';
export const WORD_LAST_ON = 'on the ';   // the heath: never "in the heath" (editor, design 12-27)
// The last is the heath, a code only a saved row holds (LAND_HEATH): open ground in the Hills, written as such where it happened.
export const WORD_LAND_NAME =['meadow', 'pond edge', 'rock field', 'wood', 'ford', 'cliff', 'heath'];
export const WORD_LAND_HEATH = WORD_LAND_NAME[LAND_HEATH];   // (editor, design 12-27)
// The word of a land code that names a place (state/realm.mjs realm_land_written: the heath in the Hills, the wood in the Tallwood).
export function word_of_land(land) {
  return WORD_LAND_NAME[land];
}
export const WORD_TURN_FRUIT = ['Fruit is back on one bush.', 'Fruit is back on ', ' bushes.'];
// The turn's line of a herd: "The Loikas moved north." / "Unfamiliar creatures spread out." (the reference's realmTurn, :4119).
export const WORD_TURN_WHO = ['The ', 'Unfamiliar creatures'];
export const WORD_TURN_MOVED = [' moved ', '.'];
export const WORD_TURN_SPREAD = ' spread out.';
// The turn's lines of the storm and where they say it was (the reference's PLACE_PHRASE, in the order of its PLACE_KIND: the four lands,
// the river, the cliff): "A storm charged stones in the meadows." / "The storm reached stones near the cliff."
export const WORD_TURN_PLACE = ['in the meadows', 'by the ponds', 'in the rock fields',
  'in the woods', 'by the river', 'near the cliff', 'on the heath'];
export const WORD_TURN_STORM = ['A storm charged stones ', 'The storm reached stones ', '.'];
// "Young Loikas appeared in the woods." / "Young creatures appeared near the cliff." (a kind not known is not named)
export const WORD_TURN_YOUNG = ['Young ', 'creatures', ' appeared ', '.'];
export const WORD_NUM =['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const WORD_TURN_QUIET = 'A quiet turn. Little changed.';

// ---- the check button when nothing stands in front: the reference's FIRST_TEXT.face, SEND_TXT.way and the Wait's report (index.html
// idleAct, waitTick); none are new. ----
export const WORD_FACE_STILL = 'Keep still';
export const WORD_FACE_TURN = 'Turn ';
export const WORD_FACE_POD = 'Face the pod';
export const WORD_WAY_BACK_TO = 'Way back: ';
export const WORD_NOTHING_MOVING = 'Nothing is moving here · ← menu';
// "Face the beat" is read by ui/line-table.mjs. WORD_FACE_STONE and WORD_FACE_STRIKE are read by nothing: the line table takes the same
// words from data/pieces-words.mjs (WORD_CHECK_FACE_*). Unused, for the architect (review 3.2).
export const WORD_FACE_BEAT = 'Face the beat';
export const WORD_FACE_STONE = 'Face the stone';
export const WORD_FACE_STRIKE = 'Face the strike mark';
