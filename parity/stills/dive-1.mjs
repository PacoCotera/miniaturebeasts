// The pair of a Tuikis diving into a hole (rewrite-species-dive-1): a save of the reference with the pawn in seed 7's place 88 and a Tuikis standing
// three tiles from the place's hole at (11, 27). He Calls: it shows "!", and the game goes on one turn at a time with the confirm key (the
// reference's "Keep still", the rewrite's turn), so the Tuikis dives, hides, and comes out. The save is made by hand from a fresh reference
// game (runs/rewrite-species-dive-1/final.md says how); both sides open the same bytes. The rewrite's Call is a tap of the key `c` (pair.mjs's
// `call` is the space bar, which is the rewrite's confirm), so it is sent here.
const SAVE = new URL('../../runs/rewrite-species-dive-1/dive.save', import.meta.url).pathname;
const CALL = ['ref:call', 'rw:eval:window.dispatchEvent(new KeyboardEvent("keydown", { key: "c" })); window.dispatchEvent(new KeyboardEvent("keyup", { key: "c" }))', 'wait:400'];

export default [
  { id: 'dive', save: SAVE, keys: [
    'shot:1-before', ...CALL, 'shot:2-call', 'confirm', 'wait:400', 'shot:3', 'confirm', 'wait:400', 'shot:4', 'confirm', 'wait:400', 'shot:5',
    'confirm', 'wait:400', 'shot:6', 'confirm', 'wait:400', 'shot:7', 'confirm', 'wait:400', 'shot:8',
  ] },
];
