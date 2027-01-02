// The words of feeding, the night pod and first light, as the editor wrote them in the reference (prototypes/exploration/src/data/words.mjs
// DAY_TEXT, WORDS.pod, WORDS.habit.fed and data/field-lines.mjs, commit f901589). None is new. A line with a name in it is its halves, the
// name between them; the name is the Loika's (data/loika-names.mjs), looked up by her id.

// The check button.
export const WORD_CHECK_OFFER = 'Offer fruit';
export const WORD_CHECK_TAKE_HER = 'Take her up';
// A pod in front and no free cradle (editorial 12-24): the button, and the line, reason first. The count sits between the parts.
export const WORD_CHECK_CASE_FULL = 'Case full';
export const WORD_CASE_FULL = ['Your Case is full (', ' of ', ')'];   // the count is the cradles, all taken
export const WORD_CASE_FULL_HER = ' sleeps on in her pod';
export const WORD_CASE_FULL_PLAIN = 'the pod stays where it is';

// She takes the fruit from his hand (the name starts the line).
export const WORD_FED = ' takes the fruit from your hand. Tonight she sleeps in her pod, if she is left in peace.';

// The same when she has a bed (internal issue 202; the editor's final copy, 12-05): the line tells him where she sleeps, the kind of haunt
// it is (by the haunt hint's code, data/diet.mjs, none for plain land) and which way it lies from him: "in the tall grass to the south".
// The goal line says the same, after her name.
export const WORD_BED_TONIGHT = 'Tonight she sleeps';
// The fed Loika's top line says when, not only where (the editor's final copy, bus e1bf4f):
// "Mallow · Be at her bed by dusk · north".
export const WORD_BED_BY_DUSK = 'Be at her bed by dusk';
// From dusk's start until she sleeps (the editor, e1-tell-fits-1): "Mallow · At her bed now · north".
export const WORD_BED_NOW = 'At her bed now';
// Near her bed no side is said (it flips as he steps; "near" holds over about five tiles; the editor, bus 8b6b20):
// "Mallow · Her bed is near · wait for dusk", and from dusk's start "Mallow · Her bed is near · keep still" (the tell's own ask).
export const WORD_BED_HERE = 'Her bed is near';
export const WORD_BED_WAIT = 'wait for dusk';
export const WORD_BED_KEEP = 'keep still';
// A fed Loika's line while a stone that gives lies on the way with light to spare: "Warm stone north · then her bed"
// (the first words by the stone's LEFT_* code: 1 charged, 2 warm).
export const WORD_STONE_LINE = ['', 'Charged stone ', 'Warm stone '];
export const WORD_STONE_THEN = 'then her bed';
export const WORD_FED_BED = [' takes the fruit from your hand. ' + WORD_BED_TONIGHT + ' ', ' to the ', '.'];
export const WORD_BED_AT = [
  'on open ground', 'in the reed bank', 'at the water’s edge', 'in the tall grass', 'in the grove', 'on the outcrop',
];
export const WORD_BED_SIDE = ['north', 'south', 'west', 'east'];

// Her pod before morning (the name starts the line): her pod opens at the start of morning, so the line says until morning.
export const WORD_POD_SHUT = [' sleeps. Her pod stays shut until morning.'];

// Dusk on a fed day: one Loika, or the first and how many more (a count n, the line says "n other Loika" and an "s" from two).
export const WORD_DUSK_FED_ONE = ['Dusk. ', ' ate from your hand. Tonight she sleeps in her pod. Walk to it and take her up before dawn.'];
// Dusk when the first bonded today is a named Tuikis: she settled for him (words for the editor to confirm).
export const WORD_DUSK_SETTLED = ['Dusk. ', ' settled for you. Tonight she sleeps in her pod. Walk to it and take her up before dawn.'];
export const WORD_DUSK_FED_MANY = [
  'Dusk. ', ' and ', ' other Loika', 's', ' ate from your hand. Tonight they sleep in their pods. Take them up before dawn.'
];
// The same when the day's bonded ones are of more than one kind (the editor, design 12-22), or all of one kind that is not the Loika:
// the first and how many others (an "s" from two).
export const WORD_DUSK_KINDS = [
  'Dusk. ', ' and ', ' other', 's', ' took to you today. Tonight they sleep in their pods. Take them up before dawn.'
];
// The same for one such creature alone (the Tuliko: she aired her scales while he stayed).
export const WORD_DUSK_KIND_ONE = ['Dusk. ', ' took to you today. Tonight she sleeps in her pod. Walk to it and take her up before dawn.'];

// Night on a fed day: her pod closed, or she was woken.
export const WORD_NIGHT_FED = ['Night. ', ' sleeps in her pod'];
export const WORD_NIGHT_FED_MANY = ['Night. ', ' and ', ' other Loika', 's', ' sleep in their pods'];
export const WORD_NIGHT_KINDS = ['Night. ', ' and ', ' other', 's', ' sleep in their pods'];
export const WORD_NIGHT_WOKEN = ['Night. ', ' was woken · no pod tonight'];

// The Case's line for her pod in place of "picked up" (the reference's WORDS.pod.asleepPage).
export const WORD_ASLEEP_IN_POD = 'asleep in her pod';

// A set-out in the night's light: the night passes first and the expedition starts at dawn (the reference's DAY_TEXT.newDay).
export const WORD_NEW_DAY_SET_OUT = 'A new day · you set out at dawn';
// The morning find (a working word; editorial's table, release-b-words-morning-find): the day's first line, when prints lie round the camp.
export const WORD_MORNING_FIND = 'Morning · something has been round the camp';

// First light, and her pod taken up.
export const WORD_WOKE_SET = ' woke where her pod lay';
// Her pod opened at morning on its own bed while he stood in that place (the editor's, bus 37b3d27111): the name first; with others, the
// count of the others between the halves.
export const WORD_POD_OPENED = ' woke · her pod opened';
export const WORD_PODS_OPENED = [' and ', ' more woke · their pods opened'];
// The confirm of taking her up (the reference's WORDS.pod.head and .leave): the name between the halves, then what ← does.
export const WORD_TAKE_ASK = ['Take ', ' up?'];
export const WORD_TAKE_LEAVE = '← Leave her asleep';
// A sleeper's pod in front and the Case full (the editor's, bus b773b9a571): the foot's word, the question over the rows (one for each pod
// of the Case: 'Put down <Name>'s pod', a plain one 'Put down the pod'), the way out, the foot's back word while the question is open,
// and the line after (her taken up, the other put down).
export const WORD_CHECK_SWAP = 'Swap';
export const WORD_SWAP_ASK = ['Take ', ' up? Your Case is full.'];
export const WORD_SWAP_ROW = ['Put down ', "'s pod"];
export const WORD_SWAP_LEAVE = 'Leave her asleep';
// The foot on a pod's row: ✓ Swap · ←leave her; on the way out's row it is WORD_SWAP_LEAVE alone.
export const WORD_SWAP_BACK = 'leave her';
export const WORD_SWAPPED = ['Took ', ' up · put down '];
export const WORD_SWAPPED_PLAIN = 'the pod';
export const WORD_TOOK_HER = ["'s pod · it goes home in the crate"];