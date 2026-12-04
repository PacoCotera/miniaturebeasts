// The check button's lead after a Call, kept until it is reached (the reference's RT.leadPin; not saved: a loaded game works it out
// again): the place, the Calls made, the pods lying and carried it was made for, and its way. Its fields sit flat in the game record
// (game_new spreads lead_new).
export function lead_new() {
  return {
    lead_cell: -1,                // writer: game_set_lead
    lead_calls: 0,                // writer: game_set_lead
    lead_pods: 0,                 // writer: game_set_lead
    lead_held: 0,                 // writer: game_set_lead
    lead_way: 0,                  // writer: game_set_lead. A WAY_ code, 0 for none pinned.
  };
}

// The lead pinned for the place `cell` after `calls` Calls, with `pods` lying in all places and `held` in the Case; way 0 lets go of it.
export function game_set_lead(game, cell, calls, pods, held, way) {
  game.lead_cell = cell;
  game.lead_calls = calls;
  game.lead_pods = pods;
  game.lead_held = held;
  game.lead_way = way;
}
