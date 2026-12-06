// Whether a named wild Loika shows the saddle (the reference's wildSaddled, index.html f901589 :2287): her coat has been read on one of her
// habits, and her marking is the saddle. The marking is a thing of the realm's seed and her id, drawn once and then kept on her page
// (looks), so the first answer stands as the reference's memo does. The draw is the Station's genome engine, which the game never holds:
// tools/bake-coat.mjs baked its answer for every start seed (data/coat.mjs). The caller asks only for a named Loika of kind 0.
// Writes only through state/.
import { HAB_N, GOT_COAT } from '../data/habit.mjs';
import { LOOKS_UNKNOWN, LOOKS_PLAIN, LOOKS_SADDLE } from '../data/her.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { COAT_ROW, COAT_SADDLE } from '../data/coat.mjs';
import { night_rec } from '../state/night.mjs';
import { her_looks_put } from '../state/her.mjs';

// Has a note given her coat on any of her habits (the reference's coatRead: a mid note, or a nearer one, gives it)?
export function coat_read(game, id) {
  for (let hab = 0; hab < HAB_N; hab++) if ((night_rec(game.night, id, hab) & GOT_COAT) !== 0) return 1;
  return 0;
}

// Does the realm's seed give Loika `id` the saddle? A seed outside the start seeds has no baked row and gives none.
function saddle_baked(seed, id) {
  const row = SET_SEEDS.indexOf(seed);
  return row < 0 ? 0 : (COAT_SADDLE[row * COAT_ROW + (id >> 3)] >> (id & 7)) & 1;
}

// Does she show the saddle, whether or not her coat is read: the kept answer, else the baked one, which is kept from now on.
export function wild_marked(game, id) {
  if (game.her.looks[id] === LOOKS_UNKNOWN) {
    her_looks_put(game.her, id, saddle_baked(game.world.realm.seed, id) === 1 ? LOOKS_SADDLE : LOOKS_PLAIN);
  }
  return game.her.looks[id] === LOOKS_SADDLE ? 1 : 0;
}

// Is she drawn in the saddled coat: her coat is read and she shows the saddle (the token is plain until her coat is read).
export function wild_saddled(game, id) {
  return coat_read(game, id) === 1 && wild_marked(game, id) === 1 ? 1 : 0;
}
