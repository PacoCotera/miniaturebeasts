// The words of a baked place and the codes the format gives them (docs/place-format-3.md): a piece's kind letter, a ground's name, a slab's
// `under`, a spawn area's species. Pure functions of one word; the writer (land/place-pack.mjs) is the only caller, and the one place where
// a baked word becomes a code.
import { FEAT_BUSH } from '../data/walk.mjs';
import {
  FEAT_SLAB, UNDER_NONE, UNDER_POD, UNDER_MAT, UNDER_FIND, GROUND_MEADOW, GROUND_POND, GROUND_ROCK, GROUND_WOOD, GROUND_CAVE,
} from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, FEAT_BURROW, FEAT_CRACK, FEAT_HOLE } from '../data/pieces.mjs';
import { LIFE_KIND_NAMES } from './life-k.mjs';

// The kind of a baked piece's letter: b a bush, s a slab, k a stone, u a dew cup, g a burrow, d a crack, n a hole.
// 0 for a letter nobody knows.
export function kind_of(letter) {
  switch (letter) {
    case 'b': return FEAT_BUSH;
    case 's': return FEAT_SLAB;
    case 'k': return FEAT_STONE;
    case 'u': return FEAT_CUP;
    case 'g': return FEAT_BURROW;
    case 'd': return FEAT_CRACK;
    case 'n': return FEAT_HOLE;
    default: return 0;
  }
}

// The ground a pod's shell has: the code of grid.name when it is pond, rock, wood or cave, and meadow for any other word (meadow itself, an
// empty name, a landmark's name such as "Reed Bank"). That is the rule store/level.mjs applies today (its GROUND_OF), copied as it stands.
export function ground_of(name) {
  switch (name) {
    case 'pond': return GROUND_POND;
    case 'rock': return GROUND_ROCK;
    case 'wood': return GROUND_WOOD;
    case 'cave': return GROUND_CAVE;
    default: return GROUND_MEADOW;
  }
}

// The under of a slab: none for a slab with no `under`, else the code of its word; -1 for a word with no code.
export function under_of(word) {
  if (word === undefined) return UNDER_NONE;
  if (word === 'pod') return UNDER_POD;
  if (word === 'mat') return UNDER_MAT;
  return word === 'find' ? UNDER_FIND : -1;
}

// The number of a spawn area's species word (the game's SP_ORDER); -1 for a word that is not a species.
export function species_of(word) {
  return LIFE_KIND_NAMES.indexOf(word);
}

// The kind each key of a baked piece belongs to; 0 is every kind. A key that is not here has no field in the format.
const KEY_OWNER = {
  id: 0, kind: 0, x: 0, y: 0, under: FEAT_SLAB, ch: FEAT_STONE, full: FEAT_CUP, hollow: FEAT_CUP, age: FEAT_MARK, glass: FEAT_MARK,
};

// The first key of the piece the format has no field for, or '' when there is none. A bush with a `tree`, say, is refused here.
export function key_unknown(kind, piece) {
  for (const key in piece) if (KEY_OWNER[key] !== 0 && KEY_OWNER[key] !== kind) return key;
  return '';
}
