// Checks that the sound table of src/data/effects.mjs is the reference's, note for note (rewrite-assets-12, row 27): each of the 11 sounds
// the game plays against its [Hz, ms] notes in the reference's src/sound/blips.mjs, and the tally's tick against the reference's tallyTick.
// The reference has two sounds more (`prints`, `note`) that no event of the rewrite plays.
// usage: REF_TREE=<unpacked reference> node parity/check-sound.mjs      exit code 1 on a difference
// Where the reference is not here it prints SKIPPED and exits 0.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  SND_FRUIT, SND_POD, SND_SLAB, SND_FEED, SND_TALLY_POD, SND_TALLY_SETTLE, SND_STONE, SND_CUP, SND_TUFT, SND_PRESS, SND_STRIKE,
  SND_FIRST, SND_LEN, SND_ROWS, TICK_HZ, TICK_ROW, TICK_COUNT, TICK_MS,
} from '../src/data/effects.mjs';

// The code of each sound of the table and the key it has in the reference's SOUNDS.
const SOUND_KEY = [
  [SND_FRUIT, 'fruit'], [SND_POD, 'pod'], [SND_SLAB, 'slab'], [SND_FEED, 'feed'],
  [SND_TALLY_POD, 'tallyPod'], [SND_TALLY_SETTLE, 'tallySettle'],
  [SND_STONE, 'stone'], [SND_CUP, 'cup'], [SND_TUFT, 'tuft'], [SND_PRESS, 'press'], [SND_STRIKE, 'strike'],
];

const row_of = (code, i) => SND_ROWS[SND_FIRST[code] + i];
const notes_of = (code) => Array.from({ length: SND_LEN[code] }, (_, i) => [row_of(code, i)[1], row_of(code, i)[4]]);

// The sounds that differ, as lines of words; each is the reference's notes against the table's.
export function sound_differences(reference_sounds, reference_tick) {
  const lines = [];
  for (const [code, key] of SOUND_KEY) {
    const want = JSON.stringify(reference_sounds[key]);
    const got = JSON.stringify(notes_of(code));
    if (want !== got) lines.push(key + ': reference ' + want + '; table ' + got);
  }
  for (const [row, n] of [[0, 0], [1, 3], [2, 7]]) {
    const want = JSON.stringify(reference_tick(row, n));
    const got = JSON.stringify([[TICK_HZ + row * TICK_ROW + n * TICK_COUNT, TICK_MS]]);
    if (want !== got) lines.push('tally tick ' + row + ',' + n + ': reference ' + want + '; table ' + got);
  }
  return lines;
}

async function main() {
  const ref = process.env.REF_TREE || new URL('../.scratch/refx', import.meta.url).pathname;
  const file = join(ref, 'prototypes/exploration/src/sound/blips.mjs');
  if (!existsSync(file)) {
    console.log('SKIPPED: the reference is not here (set REF_TREE): ' + file);
    return 0;
  }
  const blips = await import(pathToFileURL(file).href);
  const lines = sound_differences(blips.SOUNDS, blips.tallyTick);
  for (const line of lines) console.error(line);
  const same = 'sound: all ' + SOUND_KEY.length + ' sounds and the tally tick are the reference\'s';
  console.log(lines.length === 0 ? same : lines.length + ' differ');
  return lines.length === 0 ? 0 : 1;
}

if (process.argv[1] === new URL(import.meta.url).pathname) process.exit(await main());
