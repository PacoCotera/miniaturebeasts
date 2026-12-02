// Surveys a folder of old saves for the full-loop parity pass (rewrite-parity-1): for each save, its seed, the phase it stands in, whether a baked set exists for its seed, and whether the converter and
// the loader take it. Prints counts and field names only, never a save's values (positions, names, counts of a game of his).
// usage: node parity/survey-saves.mjs <list file: one save path per line>      prints one line per save: index, seed, phase, set, convert, open
import { readFileSync, existsSync } from 'node:fs';
import { save_convert } from '../src/store/save/convert.mjs';
import { set_build, SET_OK } from '../src/store/set.mjs';
import { game_new } from '../src/state/game.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { SAVE_OK } from '../src/data/save-limits.mjs';
import { set_files } from './set-files.mjs';
import { cells_of_save } from './set-files-at.mjs';

const BAKED = new URL('../baked/', import.meta.url).pathname;
const paths = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l);
const tally = {};
paths.forEach((path, i) => {
  const old = JSON.parse(readFileSync(path, 'utf8'));
  const seed = old.seed;
  const has_set = seed === 1 || existsSync(BAKED + 'seeds/' + seed + '/index.json');
  const phase = old.phase || (old.exp && old.exp.patch ? 'patch' : old.exp ? 'map' : 'setup');
  let conv = 'not tried', open = 'not tried';
  const c = save_convert(old, Date.UTC(2026, 11, 1));
  conv = c.err === SAVE_OK ? 'ok' : 'err' + c.err;
  if (has_set && c.err === SAVE_OK) {
    const built = set_build(set_files(seed));
    if (built.err === SET_OK) { const g = game_new(); const r = resume_open(c.record, g, built.world); open = r === SAVE_OK ? 'ok' : 'err' + r; } else open = 'set' + built.err;
  }
  const key = `seed ${seed} / ${phase} / set ${has_set ? 'yes' : 'no'} / convert ${conv} / open ${open}`;
  tally[key] = (tally[key] || 0) + 1;
  console.log(`${i}\t${seed}\t${phase}\t${has_set ? 'set' : 'noset'}\t${conv}\t${open}\t${(c.dropped || []).length}\t${c.record ? cells_of_save(c.record).size : -1}`);
});
console.log('--');
for (const [k, v] of Object.entries(tally).sort()) console.log(v + 'x ' + k);
