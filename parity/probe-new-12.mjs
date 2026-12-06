// Plays a full-loop recording on the rewrite up to a press (the Loikas stood as the checker stands them) and prints what the bush of the place and the left scan say there: for finding the cause of a difference.
// usage: node parity/probe-new-12.mjs <label> <save file> <after press n>
import { readFileSync } from 'node:fs';
import { game_here, game_new } from '../src/state/game.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { set_build } from '../src/store/set.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { expedition_press } from '../src/rules/expedition.mjs';
import { left_fill } from '../src/rules/left.mjs';
import { finds_fruit_in_sight, finds_reachable_near } from '../src/rules/finds.mjs';
import { seen_is_seen } from '../src/rules/seen.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { FEAT_BUSH } from '../src/data/walk.mjs';
import { game_cr_move, game_cr_face, game_cr_held } from '../src/state/creature-turn.mjs';

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const [label, save, n] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(new URL('../.scratch/parity12/' + label + '.json', import.meta.url).pathname, 'utf8'));
const w = set_build(set_files_at(doc.seed, undefined, cells_of_save(save_convert(JSON.parse(readFileSync(save, 'utf8')), Date.UTC(2026, 11, 1)).record))).world;
const g = game_new();
resume_open(save_convert(JSON.parse(readFileSync(save, 'utf8')), Date.UTC(2026, 11, 1)).record, g, w);
const idx = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
let prev = doc.start;
for (let i = 0; i < Number(n); i++) {
  const s = doc.steps[i];
  for (const c of prev.cr.filter((q) => q.sp === 0)) { const j = idx(c.id); if (j >= 0) { game_cr_move(g, j, c.x, c.y, 0); game_cr_face(g, j, c.face); game_cr_held(g, j, c.held); } }
  expedition_press(g, w, keys_action(KEYS[s.key]));
  prev = s;
}
const lv = w.lv[g.slot];
const out = [];
for (let f = 0; f < lv.feat_n; f++) if (lv.feat_kind[f] === FEAT_BUSH) out.push({ bare: game_here(g).bare[f], seen: seen_is_seen(g, lv, lv.feat_x[f], lv.feat_y[f]), reach: finds_reachable_near(lv, lv.feat_x[f], lv.feat_y[f]), inSight: finds_fruit_in_sight(g, lv, f), dist: Math.max(Math.abs(lv.feat_x[f] - g.x), Math.abs(lv.feat_y[f] - g.y)) });
const at = []; for (let f = 0; f < lv.feat_n; f++) at.push([lv.feat_kind[f], lv.feat_x[f], lv.feat_y[f]]);
console.log(JSON.stringify({ cell: g.cell, me: [g.x, g.y], feats: at, bushes: out }));
