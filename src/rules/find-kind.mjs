// Find a kind (data-1): for FIND_PRICE Data the Map marks, for this expedition, every place of the land that holds a kind he knows. The
// places are read live off the land's list of creatures (state/roster.mjs), so a night moves the marks and nothing about where the kind
// stands is saved; only the kind picked is (the expedition's, game.find_kind). A creature in its cave is in no place.
import { MAT_D } from '../data/hold.mjs';
import { MENU_ROWS_MAX } from '../data/end.mjs';
import { FIND_PRICE, FIND_NONE, FIND_DONE, FIND_EMPTY, FIND_SHORT } from '../data/find.mjs';
import { hold_set_mat } from '../state/hold.mjs';

// Does the land's list hold a creature of `kind` out of its cave in the place at `cell`?
export function find_in_cell(game, kind, cell) {
  const roster = game.roster;
  for (let i = 0; i < roster.count; i++) {
    if (roster.sp[i] === kind && roster.cell[i] === cell && roster.cv[i] === 0) return 1;
  }
  return 0;
}

// Does the land's list hold a creature of `kind` out of its cave in any place?
export function find_in_land(game, kind) {
  const roster = game.roster;
  for (let i = 0; i < roster.count; i++) {
    if (roster.sp[i] === kind && roster.cv[i] === 0) return 1;
  }
  return 0;
}

// The kinds he knows, each once: those of the Station's mibis, then those it knows (the field guide's list, rules/probe.mjs). Fills
// out.kind and out.count, at most one menu's rows.
export function find_kinds(out, game) {
  const dock = game.dock;
  out.count = 0;
  const add = (kind) => {
    for (let k = 0; k < out.count; k++) if (out.kind[k] === kind) return;
    if (out.count < MENU_ROWS_MAX) { out.kind[out.count] = kind; out.count += 1; }
  };
  for (let i = 0; i < dock.mibi_n; i++) add(dock.mibi_sp[i]);
  for (let i = 0; i < dock.known_n; i++) add(dock.known[i]);
}

export function find_out_new() {
  return { count: 0, kind: new Uint8Array(MENU_ROWS_MAX) };
}

// Picks `kind` for this expedition. Returns FIND_*; a refusal takes nothing. A second pick replaces the first and takes the price again.
export function find_pick(game, kind) {
  if (find_in_land(game, kind) === 0) return FIND_EMPTY;
  if (game.hold.mat[MAT_D] < FIND_PRICE) return FIND_SHORT;
  hold_set_mat(game.hold, MAT_D, game.hold.mat[MAT_D] - FIND_PRICE);
  game.find_kind = kind;
  return FIND_DONE;
}

// The pick ends with the expedition.
export function find_clear(game) {
  game.find_kind = FIND_NONE;
}
