// The cassettes the Companion hands the Station at a dock, as the rows of the shared save's `cassettes` (platform/station-old-out.mjs): every
// cassette in the satchel and every one that already went home, each with whose bed it was, what it carries (the words and the Station's own
// genes) and the realm it is of. A row is written again at every dock, so the Station may read it any number of times and keeps each once
// (station/station/src/state.mjs keepCassettes). Not C-shaped and never ported (the device has a link driver in its place).
import { CASSETTE_CARRIED, CASSETTE_HOME, CASSETTE_LOOKS_MAX } from '../data/cassette.mjs';
import { loika_name } from '../data/loika-names.mjs';

export function cassettes_dock_rows(game) {
  const cassettes = game.cassette;
  const rows = [];
  for (let k = 0; k < cassettes.count; k++) {
    if (cassettes.state[k] !== CASSETTE_CARRIED && cassettes.state[k] !== CASSETTE_HOME) continue;
    const words = [];
    for (let i = 0; i < cassettes.look_n[k]; i++) words.push(cassettes.look_words[k * CASSETTE_LOOKS_MAX + i]);
    rows.push({
      k, seed: game.trip.seed, owner: cassettes.owner[k], name: loika_name(game.night.name_no, cassettes.owner[k]), words, cassette: cassettes.made[k],
    });
  }
  return rows;
}
