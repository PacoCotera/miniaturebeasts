// The note's tables against the reference's own module: note_gives with givesAt over 3 ranges x clear air or not x by day or not (12), and
// note_sleeper with sleeperGives over 3 ranges x dusk or night x stirred or not (12). Run `bash parity/ref-unpack.sh` first.
// usage: node parity/check-note-gives.mjs
import { note_range, note_gives, note_sleeper } from '../src/rules/note.mjs';
import { RANGE_FAR, RANGE_MID, RANGE_NEAR, GOT_COAT, GOT_FACE, GOT_PLACE, NOTE_KEEPSAKE } from '../src/data/habit.mjs';
import { PART_DUSK, PART_NIGHT } from '../src/data/day.mjs';

const ref = await import(new URL('../.scratch/refx/prototypes/exploration/src/logic/habits.mjs', import.meta.url));
const RANGES = [[RANGE_FAR, 'far'], [RANGE_MID, 'mid'], [RANGE_NEAR, 'near']];
const GOT = { coat: GOT_COAT, face: GOT_FACE, place: GOT_PLACE };
const mask = (names) => names.reduce((m, n) => m | GOT[n], 0);

let ok = 0;
let bad = 0;
function same(label, mine, theirs) {
  if (mine === theirs) ok += 1;
  else { bad += 1; console.log('DIFFERS ' + label + ': rewrite ' + mine + ', reference ' + theirs); }
}

for (const [range, name] of RANGES) {
  for (const clear of [0, 1]) {
    for (const by_day of [0, 1]) same('gives ' + name + ' clear ' + clear + ' by_day ' + by_day, note_gives(range, clear, by_day), mask(ref.givesAt(name, clear === 1, by_day === 1)));
  }
  for (const [part, pname] of [[PART_DUSK, 'dusk'], [PART_NIGHT, 'night']]) {
    for (const stirred of [0, 1]) {
      const theirs = ref.sleeperGives(name, pname, stirred === 1);
      same('sleeper ' + name + ' ' + pname + ' stirred ' + stirred, note_sleeper(range, part, stirred), mask(theirs.gives) | (theirs.keepsake ? NOTE_KEEPSAKE : 0));
    }
  }
}
for (let d = 0; d <= 12; d++) same('range of ' + d, note_range(d), RANGES.find((r) => r[1] === ref.rangeOf(d))[0]);
console.log('note tables: ' + ok + ' of ' + (ok + bad) + ' equal (24 answers and 13 distances)');
process.exit(bad === 0 ? 0 : 1);
