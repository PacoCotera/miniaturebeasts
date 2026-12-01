// The world turn at the day's end (the reference's nightPasses and worldTurn, as far as the places held here reach): the light is spent, the night passes, a new day starts at dawn where the explorer stands.
// Every picked bush bears again; nobody is fed in the new day; a pod of a Loika's on the ground opens (rules/night.mjs) and her day goes on; "Night passed" and the turn's line are the notes of the press.
// Writes only through state/. Not here: the creatures roaming between places, a bloom, young arriving, the storm's marks and the herd lines they make: nothing outside the places held exists to roam in (see DECISIONS.md).
import { PART_DAWN, NOTE_PRI_DAY, NOTE_PRI_NEW_DAY } from '../data/day.mjs';
import { EV_DAY_TURNED, MSG_NEW_DAY, MSG_TURN_FRUIT, MSG_TURN_QUIET } from '../data/codes.mjs';
import { game_day_turn, game_set_bare, game_note_add, game_emit } from '../state/game.mjs';
import { night_fed_clear } from '../state/night.mjs';
import { night_wake } from './night.mjs';

// The night passes. The order of the notes is the reference's: her waking where her pod lay, "Night passed. A new day", then the turn's line.
export function turn_pass(g, lv) {
  let borne = 0;
  for (let s = 0; s < lv.feat_n; s++) {
    borne += g.bare[s];
    game_set_bare(g, s, 0);
  }
  game_day_turn(g);
  night_fed_clear(g.night);
  night_wake(g, lv);
  game_note_add(g, MSG_NEW_DAY, PART_DAWN, 0, NOTE_PRI_NEW_DAY, 0);
  if (borne > 0) game_note_add(g, MSG_TURN_FRUIT, borne, 0, NOTE_PRI_DAY, 0);   // the turn's line: the world turn says what changed, or that nothing did
  else game_note_add(g, MSG_TURN_QUIET, 0, 0, NOTE_PRI_DAY, 0);
  game_emit(g, EV_DAY_TURNED, g.days, 0);
}
