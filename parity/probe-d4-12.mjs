// For each place the save has a live entry for: the creatures its tokens list (id, species) against the ones the rewrite holds after resume_open (id), and the flags of the save's tokens (hide, gone, st, face).
// Counts and ids only, no tile or other value of a save.
// usage: node parity/probe-d4-12.mjs <save file> [cell]
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/store/save/convert.mjs';
import { set_build } from '../src/store/set.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { game_new } from '../src/state/game.mjs';
import { resume_open } from '../src/rules/resume.mjs';

const old = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const only = process.argv[3];
const r = save_convert(old, Date.UTC(2026, 11, 1)).record;
const w = set_build(set_files_at(old.seed, undefined, cells_of_save(r))).world;
const g = game_new();
resume_open(r, g, w);
const live = old.exp && old.exp.live || {};
for (const key of Object.keys(live)) {
  if (only !== undefined && only !== key) continue;
  const toks = live[key].cr || [];
  const cell = +key;
  const pl = g.place[cell];
  const mine = [];
  for (let i = 0; i < pl.cr_n; i++) mine.push(pl.cr_id[i]);
  const save = toks.map((t) => `${t.id}/sp${t.sp}${t.hide ? '/hide' : ''}${t.gone ? '/gone' : ''}/${t.st}`);
  const loikas = toks.filter((t) => t.sp === 0).map((t) => t.id).sort((a, b) => a - b);
  const same = JSON.stringify(loikas) === JSON.stringify(mine.slice().sort((a, b) => a - b));
  console.log(`place ${key} into=${r.into[cell]} made=${pl.cr_made} save [${save.join(' ')}] rewrite [${mine.join(' ')}] ${same ? 'same loikas' : 'DIFFERENT'}`);
}
console.log('places entered:', r.into.reduce((a, b) => a + b, 0), 'live keys:', Object.keys(live).length);
