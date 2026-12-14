// Where a wild Loika's pod falls on the two bars of "Her young may land": src/data/young.mjs, a character for each start seed and Loika
// id, baked from the Station's own genome engine (the Companion never holds it; rules/wild-coat.mjs says the same of the saddle).
// A character is 6 bits: the pod's tint step (bits 0 to 2) and its eyes step (bits 3 to 5), each 0 to 6 of the seven steps of the
// Station's scale (scaleSteps over the Loika frame's blend range): the step nearest the value the built young shows (a young whose
// copies are two steps apart can show the value between them: the engine's rounded value decides). The pod is the one the game makes
// for her: its genome seed is rules/pods.mjs pods_gs for a Loika's pod (hash(seed, 'gs', her id, her species): no turn), read as the
// Station reads a crate's pod (podGenome with dv POD_DV).
// usage: node tools/bake-young.mjs           writes src/data/young.mjs (about 5 minutes: 49,152 pods)
//        node tools/bake-young.mjs --check   writes nothing; exit 1 if the file on disk is not what it would write
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { CR_MAX } from '../src/data/save-limits.mjs';
import { IDK_NIGHT, POD_DV } from '../src/data/hold.mjs';
import { pods_gs } from '../src/rules/pods.mjs';
import { LOCI, scaleSteps } from '../station/species/framework/catalogue.mjs';
import { blendRange } from '../station/species/framework/cross.mjs';
import { podGenome, buildIndividual } from '../station/station/src/genome.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
export const YOUNG_ROW = CR_MAX;
const PER_LINE = 128;
export const YOUNG_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOIKA_SP = 0;
export const TINT = 'appearance.body-hue';
export const EYES = 'growth.exterior-eye-size-ratio';

export function loika_frame() {
  return JSON.parse(readFileSync(ROOT + 'station/species/frames/language/species-S01.json', 'utf8'));
}

// The seven steps of a locus on this frame, as the Station draws its scale.
export function steps_of(frame, id) {
  return scaleSteps(LOCI.get(id), blendRange(frame, frame.loci.find((locus) => locus.id === id)));
}

// The step nearest a value.
export function step_near(steps, value) {
  let best = 0;
  for (let i = 1; i < steps.length; i++) if (Math.abs(steps[i] - value) < Math.abs(steps[best] - value)) best = i;
  return best;
}

// What the young shows, read from the young the Station builds from the genome (as the engine rounds it): tint and eyes.
export function shown_of(frame, genome) {
  const values = buildIndividual(frame, genome).resolved.values;
  return { tint: values['appearance.body-hue'], eyes: values['eye.radiusOverHeadMinYZ'] };
}

// The byte for Loika `id` of start seed `seed`.
export function young_byte(frame, steps, seed, id) {
  const gs = pods_gs(seed, 0, { sp: LOIKA_SP, idk: IDK_NIGHT, ida: id, idb: 0 }, id);
  const shown = shown_of(frame, podGenome(frame, gs, POD_DV));
  return step_near(steps.tint, shown.tint) | (step_near(steps.eyes, shown.eyes) << 3);
}

export function frame_steps(frame) {
  return { tint: steps_of(frame, TINT), eyes: steps_of(frame, EYES) };
}

function row_of(seed) {
  const frame = loika_frame(), steps = frame_steps(frame), row = new Uint8Array(YOUNG_ROW);
  for (let id = 0; id < YOUNG_ROW; id++) row[id] = young_byte(frame, steps, seed, id);
  return row;
}

// A byte (0 to 63) is one character of the alphabet, so the table is a text of one character for each Loika and seed.
function module_text(rows) {
  const lines = [];
  for (const row of rows) {
    const text = Array.from(row, (byte) => YOUNG_ALPHABET[byte]).join('');
    for (let from = 0; from < text.length; from += PER_LINE) lines.push("  '" + text.slice(from, from + PER_LINE) + "',");
  }
  return [
    '// Where a wild Loika\'s pod falls on the bars of "Her young may land": one character for each Loika (0 to ' + (YOUNG_ROW - 1) + ')',
    '// of each start seed of data/sets.mjs SET_SEEDS, in the seeds\' order. A character is a number 0 to 63 by its place in the',
    '// alphabet: her pod\'s tint step (bits 0 to 2) and eyes step (bits 3 to 5), each 0 to 6. Written by tools/bake-young.mjs from the',
    '// Station\'s genome engine; never edited by hand.',
    'export const YOUNG_ROW = ' + YOUNG_ROW + ';',
    "export const YOUNG_ALPHABET = '" + YOUNG_ALPHABET + "';",
    'export const YOUNG_TABLE = [',
    ...lines,
    "].join('');",
    '',
  ].join('\n');
}

function bake_rows() {
  const threads = Math.max(1, Math.min(availableParallelism() - 1, SET_SEEDS.length));
  const rows = new Array(SET_SEEDS.length);
  let next = 0, done = 0;
  return new Promise((resolve, reject) => {
    const feed = (worker) => {
      if (next >= SET_SEEDS.length) { worker.terminate(); return; }
      const at = next++;
      worker.postMessage({ at, seed: SET_SEEDS[at] });
    };
    for (let i = 0; i < threads; i++) {
      const worker = new Worker(new URL(import.meta.url), { workerData: { worker: true } });
      worker.on('message', ({ at, row }) => {
        rows[at] = Uint8Array.from(row);
        done++;
        console.log('seed ' + SET_SEEDS[at] + ' baked (' + done + ' of ' + SET_SEEDS.length + ')');
        if (done === SET_SEEDS.length) resolve(rows); else feed(worker);
      });
      worker.on('error', reject);
      feed(worker);
    }
  });
}

async function main() {
  const check = process.argv.includes('--check');
  const text = module_text(await bake_rows());
  const file = ROOT + 'src/data/young.mjs';
  if (check) {
    const same = readFileSync(file, 'utf8') === text;
    console.log(same ? 'young.mjs is what the engine makes' : 'young.mjs differs from what the engine makes');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, text);
  console.log('wrote ' + file + ': ' + SET_SEEDS.length + ' seeds x ' + YOUNG_ROW + ' bytes');
}

if (!isMainThread && workerData && workerData.worker) {
  parentPort.on('message', ({ at, seed }) => parentPort.postMessage({ at, row: Array.from(row_of(seed)) }));
} else if (process.argv[1] === new URL(import.meta.url).pathname) {
  main();
}
