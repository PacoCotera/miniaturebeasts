// Has he been told this kind on screen: the Station knows it, or the walk's record of kinds met has it (the record the Log's kind row is
// written from, rules/feed.mjs). Only for the WORD a line calls her by ("the creature" or "the Rupar"); what play or the Station's work
// decides on keeps asking dock_known_has.
import { dock_known_has } from '../state/dock.mjs';
import { trip_met_has } from '../state/bay.mjs';

export function kind_told(game, sp) {
  return dock_known_has(game.dock, sp) === 1 || trip_met_has(game.trip, sp) === 1 ? 1 : 0;
}
