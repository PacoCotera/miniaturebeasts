// The names of the wild Loikas of the places the rewrite holds, by the realm's id (seed 1): the name each takes at first sight (the reference's freeName: the realm's seeded order, counted by her rank
// among the realm's Loikas). Made by parity/bake-names.mjs from the reference; a place baked later adds its Loikas by running it again.
export const LOIKA_NAME_ID = [8, 9, 10, 11, 91, 92, 93, 94, 95, 96];
export const LOIKA_NAME = ["Heron", "Poppy", "Reed", "Sedge", "Clover", "Gale", "Kestrel", "Mallow", "Drizzle", "Sorrel"];

// The name of the Loika with this id, or 'a Loika' when none is baked.
export function loika_name(id) {
  for (let i = 0; i < LOIKA_NAME_ID.length; i++) if (LOIKA_NAME_ID[i] === id) return LOIKA_NAME[i];
  return 'a Loika';
}
