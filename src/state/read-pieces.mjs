// Read-only queries of what a place keeps of its stones, cups, marks and tufts (state/pieces.mjs), joined with what the level says each was made as (state/level.mjs). The screens and the rules read these and
// write nothing; the reference's own reads are named beside each (index.html, commit f901589).
import { TURN_NONE, STRIKE_FADE } from '../data/pieces.mjs';

// The storm charge a stone has left (the reference's stormCharge): what the place kept, else what it was made with. Place `s` of the level's list.
export function stone_charge(lv, p, s) {
  return p.ch[s] >= 0 ? p.ch[s] : lv.feat_ch[s];
}

// Is the cup full (the reference's cupFull): what the place kept, else what it was made as.
export function cup_full(lv, p, s) {
  return p.full[s] >= 0 ? p.full[s] === 1 : lv.feat_full[s] === 1;
}

// The world turn a strike mark came: a baked one is minus its age, a fresh one the turn the place kept (the reference's `born`).
export function mark_born(lv, p, s) {
  return lv.feat_fresh[s] > 0 ? p.fresh_born[lv.feat_fresh[s] - 1] : -lv.feat_age[s];
}

// Has the mark been read whole (the reference's strikeIsRead: `read` is not null)?
export function mark_read(p, s) {
  return p.read[s] !== TURN_NONE;
}

// Is the stone with number `id` among the stones warm this turn in the place (the reference's ex.warm)?
export function stone_warm_listed(p, id) {
  for (let i = 0; i < p.warm_n; i++) if (p.warm_id[i] === id) return 1;
  return 0;
}

// Has the mark faded (the reference's strikeFaded): STRIKE_FADE world turns after the strike, `turn` the world turn now.
export function mark_faded(lv, p, s, turn) {
  return turn - mark_born(lv, p, s) >= STRIKE_FADE ? 1 : 0;
}

// Is the stone warm this turn (the reference's stoneWarm): not in a cave, no storm charge, not drawn this turn, and warmed by the sun this turn or listed warm. `id` is the stone's number, `turn` the world turn now.
export function stone_warm(lv, p, s, id, turn, cave) {
  if (cave || stone_charge(lv, p, s) > 0 || p.wt[s] === turn) return 0;
  return p.ws[s] === turn || stone_warm_listed(p, id) ? 1 : 0;
}

// What a stone gives when drawn (the reference's stoneCharge): its storm charge, else 1 when it is warm, else 0.
export function stone_pull(lv, p, s, id, turn, cave) {
  const ch = stone_charge(lv, p, s);
  return ch > 0 ? ch : stone_warm(lv, p, s, id, turn, cave);
}

// The tuft on tile (x, y) as its place in the place's list, or -1.
export function tuft_at(p, x, y) {
  for (let i = 0; i < p.tuft_n; i++) if (p.tuft_x[i] === x && p.tuft_y[i] === y) return i;
  return -1;
}
