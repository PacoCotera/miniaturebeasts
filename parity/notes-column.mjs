// The "notes" column of parity/check-core-12.mjs (rewrite-habit-note-2): what the rewrite's notes wrote, in the shape parity/record-ref-12.mjs records from the page (its notes_look): for each Loika of the
// recording her record of each habit as one number (night.hab_rec: got 1 coat, 2 face, 4 place, 8 a range noted, 16 the keepsake given, the reference's numbers too), her day's note keys (night.noted:
// the sleeper's three ranges, the plain sight's three, the sighting), and the satchel's samples as [her id, item] in the order they came.
import { night_rec } from '../src/state/night.mjs';
import { HAB_NONE, HAB_SHAKE, HAB_CALM, HAB_SLEEP } from '../src/data/habit.mjs';

const ORDER = [HAB_NONE, HAB_SHAKE, HAB_CALM, HAB_SLEEP];   // the recording's order: still, shake, calm, sleep
const ITEM_NAME = ['', 'tuft', 'whisker', 'claw'];

export function notes_rewrite(game, ids) {
  const rows = ids.map((id) => [id, ORDER.map((hab) => night_rec(game.night, id, hab)), game.night.noted[id]]);
  const samples = [];
  for (let i = 0; i < game.hold.sample_n; i++) samples.push([game.hold.sample_from[i], ITEM_NAME[game.hold.sample_item[i]]]);
  return { ids: rows, samples };
}

// The reference's column of a press, the rewrite's own ids being the same ones.
export function notes_ids(notes) {
  return notes.ids.map((row) => row[0]);
}
