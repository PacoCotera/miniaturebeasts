// The words of the stone family: the check button's labels, the lines the presses say, and what is left to take of each kind. Copied letter
// for letter from the reference (prototypes/exploration at f901589: src/data/words.mjs WORDS.takeDew, WORDS.refuse, WORDS.press,
// WORDS.strike, WORDS.stoneKeeps, WORDS.pressNoRoom, WORDS.pressLost; src/data/field-lines.mjs JUICE and FIRST_TEXT.face; index.html's
// labels in patchAction and LEFT_WORDS). None is new. A line with a number in it is its halves, the number between them; the 20 is the
// hold's cap (data/hold.mjs CAP), as the reference's words say it.

// The first walk's teaching lines for what is on the screen (the reference's FIRST_TEXT.teach.stone and WORDS.strike.tile).
export const WORD_TEACH_STONE = 'A charged stone · ✓ takes its Energy';
// The same line for a stone that is warm and holds no storm charge.
export const WORD_TEACH_WARM = 'A warm stone · its Energy builds things at home';
// The teaching line for a place he entered on his last expedition whose stones all lie cold: the editor's words (energy-words-1).
export const WORD_TEACH_COLD = 'The stones here are cold today';
// Its second half, said only while a warm stone can still come in his reach (cold_reach).
export const WORD_TEACH_COLD_WHERE = ' · warm ones lie where you did not go last time';
export const WORD_TEACH_STRIKE = 'Strike mark · Data';

// The check button.
export const WORD_CHECK_TAKE_CHARGE = 'Take the charge';
export const WORD_CHECK_TAKE_ENERGY = 'Take its Energy';   // a stone that is only warm
export const WORD_CHECK_TAKE_DEW = 'Take the dew';
export const WORD_CHECK_READ_MARK = 'Read the strike mark';
export const WORD_CHECK_TAKE_TUFT = 'Pick up the tuft';
export const WORD_CHECK_PRESS_STONE = 'Press fruit on the stone';
export const WORD_CHECK_PRESS_TREE = 'Press fruit on the tree';
export const WORD_CHECK_FACE_STONE = 'Face the stone';
export const WORD_CHECK_FACE_MARK = 'Face the strike mark';

// What a read of a strike mark would add, said with the label when there is room (the long form), else shorter: "strike
// mark · +3 Data", "+3 Data".
export const WORD_MARK_CTX = ['strike mark · +', ' Data'];
export const WORD_MARK_CTX_SHORT = ['+', ' Data'];

// Facing an unread mark with the hold full of Data: no Read is offered (the label and the line are the same words).
export const WORD_MARK_FULL = 'Data full · mark stays';

// A full hold takes nothing: the thing stays and no turn passes.
export const WORD_REFUSE_DEW = 'Your Essence is full (20 of 20) · the cup keeps its dew';
export const WORD_REFUSE_CHARGE = 'Your Energy is full (20 of 20) · the stone keeps its charge';
export const WORD_REFUSE_TUFT = 'Your Essence is full (20 of 20) · the tuft stays where it is';

// What a take says (the reference's JUICE lines).
export const WORD_TOOK_CHARGE = ['+', ' Energy · it goes home in the crate'];
export const WORD_TOOK_ESSENCE = ['+', ' Essence · it feeds the Station'];
export const WORD_READ_MARK = ['+', ' Data'];

// Pressing fruit on a stone or tree: refused at the cap, and a press with room for one fills to the cap.
export const WORD_PRESS_NO_ROOM = ['Essence ', ' of 20 · no room to press the fruit'];
export const WORD_PRESS_LOST = 'Essence full (20 of 20) · the rest is lost';

// A plate lost (index.html :1861-1862, and the 'shield' sign's line of src/data/field-lines.mjs): the first on an expedition says the
// sign's own line, a later one the second.
export const WORD_PLATE_LOST_FIRST = 'Plate lost · lose them all and the Probe breaks';
export const WORD_STRUCK_AGAIN = 'Struck again · a plate lost';

// A take that did not fit whole, from a stone: the supply (data/hold-words.mjs WORD_MATS) between the halves.
export const WORD_STONE_KEEPS = ['Your ', ' is full (20 of 20) · the stone keeps the rest'];

// What is left to take in sight, by kind (the reference's LEFT_WORDS): one, then many. data/hold-words.mjs puts
// them in the order of LEFT_*.
export const WORD_LEFT_CHARGE = ['a charged stone', 'charged stones'];
export const WORD_LEFT_WARM = ['a warm stone', 'warm stones'];
export const WORD_LEFT_DEW = ['a full cup', 'full cups'];
export const WORD_LEFT_TUFT = ['a tuft', 'tufts'];
export const WORD_LEFT_STRIKE = ['a strike mark', 'strike marks'];

// The signs' lines (the reference's SIGN_LINE, field-lines.mjs).
export const WORD_SIGN_WARN = 'Lightning strikes here next';
export const WORD_SIGN_SHELTER = 'Overhangs and caves, not trees';
export const WORD_SIGN_FOG = 'Fog · creatures calm, sight short';
export const WORD_SIGN_MUFFLED = 'The fog muffles your Call';
export const WORD_SIGN_RING = 'The ring · a wild one inside it hears your steps.';
export const WORD_RAIN_LULL = 'The rain eases for a moment';
