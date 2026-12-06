// The first walk, which lasts until a pod is home (the reference's firstWalk :853 is "not firstHome" :848).
// One rule with two readers: the check button's "Turn <way>" toward the nearest hidden pod (rules/idle.mjs)
// and the fruit teaching line (rules/teach.mjs). Reads the game; writes nothing.
// The reference's firstHome reads the play page's word podHome first, then the Companion's mibis,
// then the Station's tray, waiting list, bud and mibis.
// The game holds the mibis (g.dock.mibi_n, the Companion's and the Station's rows alike), the pods the Station
// gave back (a Station that gave one back had it in its tray) and the crates sealed in the Bay (their pods go
// to the Station's tray): all three are read, and the replays agree with the reference more with the crates read.
// It cannot read the tray, the waiting list, the bud or podHome themselves: the Station's part of an old
// save is not carried (convert/dropped.mjs `st`) and the page's word does not reach the game.
// So a Station that holds a pod and no mibi, with no crate in the Bay, still reads as a first walk here.

// 1 while no pod is home.
export function first_walk(game) {
  return game.dock.mibi_n === 0 && game.dock.ret_seen === 0 && game.dock.pend_n === 0 && game.bay.count === 0 ? 1 : 0;
}
