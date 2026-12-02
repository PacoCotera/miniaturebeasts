// What the converter and the loader make of a save's own tile and place: the record's cell, x, y and facing, and the game's after resume_open; for finding why the rewrite starts elsewhere than the reference.
// usage: node parity/probe-start-12.mjs <save file>
import { readFileSync } from 'node:fs';
import { save_convert } from '../src/store/save/convert.mjs';
import { set_build } from '../src/store/set.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { game_new } from '../src/state/game.mjs';
import { resume_open } from '../src/rules/resume.mjs';

const old = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const c = save_convert(old, Date.UTC(2026, 11, 1));
const r = c.record;
const keys = Object.keys(r).filter((k) => /^(exp_cell|lc_cell|pos_|patch|x$|y$|facing|afoot)/.test(k));
console.log('record', JSON.stringify(Object.fromEntries(keys.map((k) => [k, r[k]]))));
console.log('old patch', JSON.stringify({ key: old.exp.patch.key, x: old.exp.patch.x, y: old.exp.patch.y, dir: old.exp.patch.dir }));
const w = set_build(set_files_at(old.seed, undefined, cells_of_save(r))).world;
const g = game_new();
const code = resume_open(r, g, w);
console.log('resume', code, JSON.stringify({ cell: g.cell, x: g.x, y: g.y, facing: g.facing }));
