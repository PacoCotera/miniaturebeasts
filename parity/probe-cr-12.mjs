// At one press of a full-loop replay: the creatures the reference recorded before it and the Loikas the rewrite holds there (id, species, tile relative to him, state), to see why a step onto a creature differs.
// usage: node parity/probe-cr-12.mjs <label> <save file> <press n>
import { readFileSync } from 'node:fs';
import { game_here, game_new } from '../src/state/game.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { set_build } from '../src/store/set.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { expedition_press } from '../src/rules/expedition.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { game_cr_move, game_cr_face, game_cr_held } from '../src/state/creature-turn.mjs';

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const [label, save, n] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(new URL('../.scratch/parity12/' + label + '.json', import.meta.url).pathname, 'utf8'));
const rec = save_convert(JSON.parse(readFileSync(save, 'utf8')), Date.UTC(2026, 11, 1)).record;
const w = set_build(set_files_at(doc.seed, undefined, cells_of_save(rec))).world;
const g = game_new();
resume_open(rec, g, w);
const idx = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
let prev = doc.start;
for (let i = 0; i < Number(n) - 1; i++) {
  const s = doc.steps[i];
  for (const c of prev.cr.filter((q) => q.sp === 0)) { const j = idx(c.id); if (j >= 0) { game_cr_move(g, j, c.x, c.y, 0); game_cr_face(g, j, c.face); game_cr_held(g, j, c.held); } }
  expedition_press(g, w, keys_action(KEYS[s.key]));
  prev = s;
}
const s = doc.steps[Number(n) - 1];
const ref = prev.cr.map((c) => ({ id: c.id, sp: c.sp, dx: c.x - prev.x, dy: c.y - prev.y, st: c.st, hide: c.hide, gone: c.gone, hb: c.hb, visit: c.visit, visitor: c.visitor }));
console.log('press key', s.key, 'reference creatures before it (relative to him):', JSON.stringify(ref.filter((c) => Math.abs(c.dx) <= 2 && Math.abs(c.dy) <= 2)));
const pl = game_here(g);
const mine = [];
for (let i = 0; i < pl.cr_n; i++) mine.push({ id: pl.cr_id[i], dx: pl.cr_x[i] - g.x, dy: pl.cr_y[i] - g.y });
console.log('rewrite creatures near him:', JSON.stringify(mine.filter((c) => Math.abs(c.dx) <= 2 && Math.abs(c.dy) <= 2)), 'of', pl.cr_n, 'held; the reference has', prev.cr.length);
