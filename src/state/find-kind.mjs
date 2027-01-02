// Find a kind (data-1): what the game knows of where a kind he knows stands today in the land in play, read live off the land's list of
// creatures (state/roster.mjs), so a night moves it and nothing about where the kind stands is saved; only the kind picked is (the
// expedition's, game.find_kind). A creature in its cave is in no place. The price and the pick are rules/probe.mjs find_pick.
import { MENU_ROWS_MAX } from '../data/end.mjs';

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

// The kind the Map marks (FIND_NONE for none): the expedition's.
export function find_set(game, kind) {
  game.find_kind = kind;
}
