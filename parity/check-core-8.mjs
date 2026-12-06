// Plays a step 8 replay (record-ref-8.mjs) on the rewrite's own core, started from the same old save through the converter and the loader (store, state, rules; no LVGL, no browser), and compares every
// press with the reference: the place, the tile, the facing, the reason, the light, the nights, the veil's rows, the explored flag, the bushes, what he carries, the cells the map shows and he has been in,
// and the counts of crossings and Calls. The start itself is compared too (the loader's own work): everything above, before any press.
// The wild Loikas: before each press the rewrite's are stood where the reference has them (her hearing, habits and visits are later steps'), and a press is compared for them only when every Loika is
// at ease on her routine before and after it, as step 5's check does; the rest are counted apart. With RELOAD=1 the game is written to bytes and read back into a new game before every press.
// usage: node parity/check-core-8.mjs <old save file> <replay.json>      exit code 1 on the first difference (ALL=1 lists every one)
import { readFileSync } from 'node:fs';
import { game_here } from '../src/state/game.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { save_new } from '../src/store/save/record.mjs';
import { codec_write, codec_read } from '../src/store/save/codec.mjs';
import { set_build, SET_OK } from '../src/store/set.mjs';
import { set_files } from './set-files.mjs';
import { game_new } from '../src/state/game.mjs';
import { restore_write } from '../src/state/restore.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { expedition_press } from '../src/rules/expedition.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL } from '../src/input/keys.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED, FEAT_BUSH } from '../src/data/walk.mjs';
import { PHASE_PLACE } from '../src/data/expedition.mjs';
import { MAT_E, MAT_D, MAT_S } from '../src/data/hold.mjs';
import { SAVE_OK } from '../src/data/save-limits.mjs';
import { game_cr_move, game_cr_face, game_cr_held } from '../src/state/creature-turn.mjs';

const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL };
const [save_file, replay_file] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const doc = json(replay_file);

const converted = save_convert(json(save_file), Date.UTC(2026, 11, 1));
if (converted.err !== SAVE_OK) { console.error('the save does not convert (code ' + converted.err + ')'); process.exit(2); }
const built = set_build(set_files(doc.seed));
if (built.err !== SET_OK) { console.error('the set is not whole (code ' + built.err + ' ' + built.what + ')'); process.exit(2); }
const w = built.world;

let rec = converted.record;
let g = game_new();
const opened = resume_open(rec, g, w);
if (opened !== SAVE_OK) { console.error('the record does not open (code ' + opened + ')'); process.exit(2); }

// The game written to bytes and read back into a new game: what a page reload does.
function reload() {
  restore_write(rec, g, w);
  const back = codec_read(codec_write(rec));
  if (back.err !== SAVE_OK) throw new Error('the written record does not read back (code ' + back.err + ')');
  rec = back.record;
  g = game_new();
  if (resume_open(rec, g, w) !== SAVE_OK) throw new Error('the written record does not open');
}

const routine = (c) => c.st === 'idle' && !c.ease && !c.hide && !c.gone && !c.hb && !c.visit && !c.visitor;
const why_code = (word) => (word === 'open' ? WHY_OPEN : word === 'edge' ? WHY_EDGE : word === 'rim' ? WHY_RIM : word.startsWith('blocked') ? WHY_BLOCKED : -1);
let failed = 0;
const tally = { fields: 0, wrong: 0, creatures: 0, creatures_ok: 0, busy: 0, quiet: 0, crossed: 0 };
const say = (what, at, want, got) => { tally.wrong += 1; if (failed === 0 || process.env.ALL) { failed = 1; console.error(`${at}: ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
const same = (what, at, want, got) => { tally.fields += 1; if (JSON.stringify(want) !== JSON.stringify(got)) say(what, at, want, got); };

// the rewrite's view of what a replay line records
function mine() {
  const lv = w.lv[g.slot];
  const bare = [];
  for (let f = 0; f < lv.feat_n; f++) if (lv.feat_kind[f] === FEAT_BUSH) bare.push(game_here(g).bare[f] === 1);
  const cells = (list) => Array.from(list).map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  return { place: String(g.cell), x: g.x, y: g.y, dir: g.facing, spent: g.spent, days: g.days, rows: Array.from(game_here(g).seen.subarray(0, lv.grid.height)), walked: game_here(g).walked === 1, carry: g.carry ? 'fruit' : '',
    cargo: [g.hold.mat[MAT_E], g.hold.mat[MAT_D], g.hold.mat[MAT_S]], bare, revCells: cells(g.rev), been: cells(g.been), actions: g.acts };
}

function compare(at, s, base) {
  const m = mine();
  same('the screen', at, 'patch', g.phase === PHASE_PLACE ? 'patch' : 'other');
  same('the place', at, s.place, m.place);
  same('the tile', at, [s.x, s.y], [m.x, m.y]);
  same('the facing', at, DIRS[s.dir], m.dir);
  same('the light spent', at, s.spent, m.spent);
  same('the nights', at, s.days, m.days);
  same('the veil rows', at, s.rows.slice(0, m.rows.length).concat(Array(Math.max(0, m.rows.length - s.rows.length)).fill(0)), m.rows);
  same('the explored flag', at, s.walked, m.walked);
  same('what he carries', at, s.carry, m.carry);
  same('the hold', at, s.cargo, m.cargo);
  same('the bushes', at, s.bare, m.bare);
  same('the cells the map shows', at, s.revCells, m.revCells);
  same('the cells he has been in', at, s.been, m.been);
  same('the crossings', at, s.crossings - base.crossings, g.crossings);
  same('the Calls', at, s.calls - base.calls, g.calls);
}

const index = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
// the Loikas of the place stood where the reference has them (id, tile, facing, waiting)
function stand(list) {
  for (const c of list) {
    const i = index(c.id);
    if (i < 0) continue;
    game_cr_move(g, i, c.x, c.y, 0);
    game_cr_face(g, i, c.face);
    game_cr_held(g, i, c.held);
  }
}

const loikas = (list) => list.filter((c) => c.sp === 0);   // the rewrite holds the wild Loika only (species 0); the other kinds of wild creature are later steps'
const start = { ...doc.start, cr: loikas(doc.start.cr) };
const base = { crossings: start.crossings, calls: start.calls };
compare('start', start, base);
for (const c of start.cr) { tally.creatures += 1; const i = index(c.id); if (i >= 0 && game_here(g).cr_x[i] === c.x && game_here(g).cr_y[i] === c.y) tally.creatures_ok += 1; }
let prev = start;
let crossings0 = 0;
doc.steps.forEach((s0, n) => {
  const s = { ...s0, cr: loikas(s0.cr) };
  const at = 'press ' + (n + 1) + ' (' + s.key + ')';
  if (process.env.RELOAD) reload();
  stand(prev.cr);
  const before_cell = g.cell;
  expedition_press(g, w, keys_action(KEYS[s.key]));
  if (g.cell !== before_cell) tally.crossed += 1;
  if (s.phase !== 'patch') return;
  if (s.key !== 'call') same('the reason', at, why_code(s.why), g.last_why);   // a Call has no reason of its own: the page's last reason stays
  compare(at, s, base);
  const busy = s.cr.some((c) => { const b = prev.cr.find((q) => q.id === c.id); return !routine(c) || !b || !routine(b); });
  if (busy) tally.busy += 1; else tally.quiet += 1;
  if (!busy && s.place === prev.place) for (const c of s.cr) { tally.creatures += 1; const i = index(c.id); if (i >= 0 && game_here(g).cr_x[i] === c.x && game_here(g).cr_y[i] === c.y) tally.creatures_ok += 1; }
  prev = s;
});
const n = doc.steps.length;
console.log(`${replay_file.split('/').pop()}: ${n} presses, ${tally.fields} fields compared (start included), ${tally.wrong} differ; Loikas where the reference has them: ${tally.creatures_ok} of ${tally.creatures} (${tally.quiet} quiet presses, ${tally.busy} with hearing or a habit, not compared); crossed into another place ${tally.crossed} times${process.env.RELOAD ? '; reloaded before every press' : ''}${failed ? '  DIFFERENT' : '  ALL EQUAL'}`);
process.exit(failed);
