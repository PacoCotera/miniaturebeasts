// The species table, one row for each kind; the index is the kind's number (the game's sp). Written by parity/bake-species.mjs
// from the reference's species.mjs and world.mjs (commit f901589); never edited by hand. A column lands with the rule that reads it.
// How many kinds there are.
export const SP_N = 20;
// The kinds the draw tells apart by number: the Loika, the only one with a curled picture, and the Tuikis, whose calm poses
// stop its idle bob in the place; and the Untuva and the Azkon, whose game frames the draw reads as the Loika's idle and walk.
export const SP_LOIKA = 0;
export const SP_TUIKIS = 1;
export const SP_UNTUVA = 2;
export const SP_AZKON = 6;
export const SP_RUPAR = 7;
export const SP_PEPLOS = 11;
export const SP_WICKLE = 16;
export const SP_TULIKO = 19;
// The land kinds the kind lives on: one bit for each land code of the reference's L (0 meadow .. 3 wood), from SPECIES[sp].hab.
export const SP_HAB = Uint8Array.from([3, 12, 11, 8, 9, 9, 4, 1, 8, 2, 8, 1, 6, 2, 1, 4, 3, 5, 2, 8]);
// The bits of SP_FLAGS: the kind takes the fruit (SPECIES[sp].eats).
export const SPF_EATS = 1;
// The kind drinks dew (SPECIES[sp].drinks).
export const SPF_DRINKS = 2;
// The kind keeps the nest, the one that goes into the cave at the gate (world.mjs ROSTER[sp].nest).
export const SPF_NEST = 4;
// The kind keeps individuals with haunts, a bed and a routine (walk-data.mjs routineBase(sp)): the Loika alone today.
export const SPF_ROUTINE = 8;
// The kind dives into a free hole near by when it is startled out of a cave (hideOrFlee, index.html f901589 :3607): the Tuikis.
export const SPF_DIVES = 16;
// The kind's creatures are named one by one at first sight (a Log row, a label over her).
export const SPF_NAMED = 32;
// The kind keeps a round by the part of day (rules/round.mjs): the Untuva and the Tuikis.
export const SPF_ROUND = 64;
// The day of a kind that keeps places is its own places by the part of day, not fruit bushes (rules/round.mjs): the Tuikis, the Rupar.
export const SPF_PLACES = 128;
// The kind digs its own hole where it stands when startled on open ground and goes down it (rules/dig.mjs): the Rupar.
export const SPF_DIGS = 256;
// The kind lies in the sun at midday and tips its slats to it, a habit of its own (rules/sun.mjs): the Rupar.
export const SPF_SUNS = 512;
// The flag bits of each kind.
export const SP_FLAGS = Uint16Array.from([41, 246, 97, 1, 1, 1, 225, 929, 1, 1, 1, 226, 1, 1, 1, 1, 226, 1, 1, 225]);
// Where a quiet settle can happen (SPECIES[sp].settle): never, by a burrow, anywhere, in fog only.
export const SETTLE_NONE = 0;
export const SETTLE_BURROW = 1;
export const SETTLE_ANY = 2;
export const SETTLE_FOG = 3;
// The settle of each kind.
export const SP_SETTLE = Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 2, 0, 0, 0]);
// Tiles an action it walks toward its haunt (routineBase(sp).pace); 0 for a kind without a routine.
export const SP_PACE = Uint8Array.from([2, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1]);
// Tiles at which the kind notices his creeping step and his walking step (SPECIES[sp].notice).
export const SP_NOTICE_CREEP = Uint8Array.from([2, 2, 1, 2, 2, 2, 2, 1, 2, 2, 2, 3, 2, 2, 2, 2, 1, 2, 2, 1]);
export const SP_NOTICE_WALK = Uint8Array.from([5, 4, 3, 5, 5, 4, 4, 3, 4, 4, 4, 6, 4, 4, 4, 4, 3, 4, 4, 4]);
// Tiles of flight before it stops (SPECIES[sp].flee); a run covers one more.
export const SP_FLEE = Uint8Array.from([2, 2, 1, 2, 3, 2, 2, 1, 2, 2, 2, 3, 2, 2, 2, 2, 1, 2, 2, 1]);
// The chance of a random step in an action when nothing else has it (SPECIES[sp].wander), as the first draw that fails it: ceil(p * 2^32).
export const SP_WANDER_BELOW = Uint32Array.from([
  1717986919, 1717986919, 1073741824, 1073741824, 2362232013,
  1717986919, 1717986919, 2147483648, 1717986919, 1717986919,
  1717986919, 2147483648, 1717986919, 1717986919, 1717986919,
  1717986919, 858993460, 1717986919, 1717986919, 2147483648,
]);
// The moment a kind sheds a pod at (SPECIES[sp].shed): never, a shake dry, a long calm, a meal, a grab, a warm stone.
export const MOMENT_NONE = 0;
export const MOMENT_SHAKE = 1;
export const MOMENT_CALM = 2;
export const MOMENT_MEAL = 3;
export const MOMENT_GRAB = 4;
export const MOMENT_WARM = 5;
// The moment of each kind.
export const SP_MOMENT = Uint8Array.from([1, 2, 3, 4, 5, 0, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0]);
// A kind whose moment is a meal naps after it, where it stopped, and leaves its own pod (rules/moment.mjs).
export const sp_naps = (sp) => (SP_MOMENT[sp] === MOMENT_MEAL ? 1 : 0);
// What a wet one does (creatureTick :3697-3711): dries at once, shakes dry in shelter and after the rain, curls up
// in shelter, airs after the rain.
export const WET_DRIES = 0;
export const WET_SHAKES = 1;
export const WET_CURLS = 2;
export const WET_AIRS = 3;
export const SP_WET = Uint8Array.from([1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]);
// The chance that a creature made in a place is ready to shed (SPECIES[sp].shedP), as the first draw that fails it: ceil(p * 2^32).
export const SP_SHED_BELOW = Uint32Array.from([
  429496730, 429496730, 429496730, 429496730, 429496730,
  429496730, 429496730, 429496730, 429496730, 429496730,
  429496730, 429496730, 429496730, 429496730, 429496730,
  429496730, 429496730, 429496730, 429496730, 429496730,
]);

// May a creature of kind `sp` drink from a cup `dx` tiles east and `dy` south of her, beside it: any kind may, but a Wickle only from a
// cup on the tile east or west of her (her frames are drawn from the side, she leans toward it).
export function cup_drinkable(sp, dx, dy) {
  if (sp !== SP_WICKLE) return 1;
  return dy === 0 && Math.abs(dx) === 1 ? 1 : 0;
}
