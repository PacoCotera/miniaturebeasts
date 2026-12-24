// Plays a step 12 replay (record-ref-12.mjs) on the rewrite's own core, started from the same old save through the converter and the loader (store, state, rules, the words of ui/lines.mjs; no LVGL, no
// browser), and compares every press with the reference, field by field: the screen, the place, the tile, the facing, the reason, the light, the nights, the veil's rows, the explored flag, the bushes, what
// he carries, the hold, the cells the map shows and he has been in, the crossings and Calls, the pods lying in the place and carried, and the words: the check button's label, the bottom line's middle
// and the message box. The Loikas are stood where the reference has them before each press (hearing, habits and visits are later steps'), as step 8's check does.
// Every creature of the place, of any species, is compared after each press as a set (parity/creatures-set.mjs); it has its own columns and its own count, creature_wrong_presses, which tools/check-creatures.mjs holds to parity/baseline-creatures.json.
// Output: one JSON line a replay with, for each field, how many presses were compared and how many matched, and the first differences (the press number, the field, what each side said). Values of a game are
// written only into the line the caller keeps under .scratch/; the committed report holds counts, field names and words.
// usage: node parity/check-core-12.mjs <old save file> <replay.json> [<seeds root>]      exit code 1 when anything differs
import { readFileSync } from 'node:fs';
import { game_here, game_new } from '../src/state/game.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { set_build, SET_OK } from '../src/store/set.mjs';
import { set_files_at, cells_of_save, cells_needed } from './set-files-at.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { expedition_press, expedition_status } from '../src/rules/expedition.mjs';
import { ACT_REST, ACT_WAIT } from '../src/data/codes.mjs';
import { status_new } from '../src/rules/status.mjs';
import { lines_middle, lines_message, lines_check } from '../src/ui/lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_EDGE, WHY_RIM, WHY_BLOCKED, FEAT_BUSH } from '../src/data/walk.mjs';
import { PHASE_PLACE, MAP_W, MAP_CELLS } from '../src/data/expedition.mjs';
import { strike_skull_at } from '../src/state/strike.mjs';
import { weather_level, weather_band_gone, weather_bank_set, weather_band_set, weather_clear, weather_trip_set } from '../src/state/weather.mjs';
import { MAT_E, MAT_D, MAT_S } from '../src/data/hold.mjs';
import { dock_set_exp_shield, dock_known_add, dock_known_has } from '../src/state/dock.mjs';
import { SAVE_OK } from '../src/data/save-limits.mjs';
import { WORD_LAND_NAME } from '../src/data/words.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../src/data/pieces.mjs';
import { HAB_SLEEP } from '../src/data/habit.mjs';
import { mark_born } from '../src/state/pieces.mjs';
import { message_split, message_columns } from './teach-split.mjs';
import { creatures_reference, creatures_rewrite, creatures_column, CREATURE_COLUMNS } from './creatures-set.mjs';
import { game_cr_move, game_cr_face, game_cr_held } from '../src/state/creature-turn.mjs';
import { notes_rewrite, notes_ids } from './notes-column.mjs';
import { day_recorded } from './start.mjs';

const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const [save_file, replay_file, root] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const doc = json(replay_file);

const converted = save_convert(json(save_file), Date.UTC(2026, 11, 1));
if (converted.err !== SAVE_OK) { console.log(JSON.stringify({ replay: replay_file.split('/').pop(), error: 'convert ' + converted.err })); process.exit(2); }
day_recorded();   // the recording's day: its old save's light and visit times are that day's own
converted.record.day_spent /= 3;
for (let i = 0; i < converted.record.lc_visit_until.length; i++) converted.record.lc_visit_until[i] /= 3;
const built = set_build(set_files_at(doc.seed, root, cells_of_save(converted.record)));
if (built.err !== SET_OK) { console.log(JSON.stringify({ replay: replay_file.split('/').pop(), error: 'set ' + built.err + ' ' + built.what })); process.exit(2); }
const w = built.world;
const g = game_new();
const opened = resume_open(converted.record, g, w);
if (opened !== SAVE_OK) { console.log(JSON.stringify({ replay: replay_file.split('/').pop(), error: 'open ' + opened })); process.exit(2); }
const st = status_new();
st.wl.hud = 0;   // the recordings were made without the top bar's art (the reference's HUD.ok false): its bottom line says the hearing words then
if (!doc.start.wx) {   // a recording without the weather (WEATHER unset) has the reference's band switched off: the rewrite's is too, as before the weather was built
  weather_band_gone(g.weather);
  g.exp_n = converted.record.exp_own_n;   // and what it hashes with is the expedition's own number (ex.n: the creatures' places and their ready draw); an old save may carry another expN
}

if (doc.fog_here) weather_bank_set(g.weather, {
  x: (g.cell % MAP_W) + 0.5, y: ((g.cell / MAP_W) | 0) + 0.5, dx: 0, dy: 0, at: 0,
});   // the recording's head says the bank sits over him (FOG_HERE=1): the same bank, standing still
if (doc.storm_here) {   // the recording's head says the band stands over him (STORM_HERE=1): the same band, no bank, no hit yet
  const trip_was = g.weather.trip;
  weather_clear(g.weather);
  if (trip_was) weather_trip_set(g.weather);   // the save's trip flag stays
  g.exp_n = converted.record.exp_own_n;   // the reference hashes with the expedition's own number (ex.n); an old save may carry another expN
  weather_band_set(g.weather, (g.cell % MAP_W) - 2.4, 1, 0);
  if (g.strike) g.strike.hit_at = -99;
}
if (doc.one_plate) dock_set_exp_shield(g.dock, 1);
if (doc.no_plate) dock_set_exp_shield(g.dock, 0);   // NO_PLATE=1: none left at the start   // the recording's head says one plate was left at the start (ONE_PLATE=1)

if (doc.known === 1 && dock_known_has(g.dock, 0) === 0) dock_known_add(g.dock, 0);   // KNOWN=1: the Loika's kind is known to the Station at the start (no old save has it)
const routine = (c) => c.st === 'idle' && !c.ease && !c.hide && !c.gone && !c.hb && !c.visit && !c.visitor;
const why_code = (word) => (word === 'open' ? WHY_OPEN : word === 'edge' ? WHY_EDGE : word === 'rim' ? WHY_RIM : word.startsWith('blocked') ? WHY_BLOCKED : -1);
const fields = {};   // name -> { n, ok, first: [] }
const wrong_presses = new Set();
const state_wrong = new Set();
const teach_wrong = new Set();      // the presses whose standing teaching line differs (only on a recording made with TEACH=1): its own count, tools/check-teach.mjs holds it to parity/baseline-teach.json
const creature_wrong = new Set();   // the presses whose set of creatures differs: its own count, the state columns above do not move with it (the ratchet is parity/baseline-creatures.json)
const WORDS = new Set(['check label', 'bottom line', 'message', 'teach']);
function same(name, at, want, got) {
  const f = fields[name] || (fields[name] = { n: 0, ok: 0, first: [], pairs: {}, presses: [] });
  f.n += 1;
  if (JSON.stringify(want) === JSON.stringify(got)) { f.ok += 1; return; }
  if (name === 'creatures') creature_wrong.add(at);
  if (name === 'teach') teach_wrong.add(at);
  if (!name.startsWith('creature') && name !== 'teach') {   // the creature and teach columns have their own counts: the state and words counts do not move with them
    wrong_presses.add(at);
    if (!WORDS.has(name)) state_wrong.add(at);
  }
  if (f.first.length < 4) f.first.push({ press: at, reference: want, rewrite: got });
  if (f.presses.length < 40) f.presses.push(at);
  if (WORDS.has(name)) { const k = want + ' => ' + got; if (f.pairs[k] || Object.keys(f.pairs).length < 40) f.pairs[k] = (f.pairs[k] || 0) + 1; }   // the words are the game's, not the save's
}

function mine() {
  const lv = w.lv[g.slot];
  const bare = [];
  for (let f = 0; f < lv.feat_n; f++) if (lv.feat_kind[f] === FEAT_BUSH) bare.push(game_here(g).bare[f] === 1);
  const cells = (list) => Array.from(list).map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  const pods = [];
  for (let i = 0; i < game_here(g).pod.count; i++) pods.push([game_here(g).pod.x[i], game_here(g).pod.y[i]]);
  const fr = [];
  const f = game_here(g).fruit;
  for (let i = 0; i < f.count; i++) fr.push([f.x[i], f.y[i], f.put[i]]);
  return { place: String(g.cell), x: g.x, y: g.y, dir: g.facing, spent: g.spent, days: g.days, rows: Array.from(game_here(g).seen.subarray(0, lv.grid.height)), walked: game_here(g).walked === 1, carry: g.carry ? 'fruit' : '',
    cargo: [g.hold.mat[MAT_E], g.hold.mat[MAT_D], g.hold.mat[MAT_S]], bare, revCells: cells(g.rev), been: cells(g.been), pods, held: g.hold.pod_n, fr };
}

// the reference's middle leads with the day ("dawn · night in 544 · meadow · ..."): the day part is step 2's and compared from the place's word on. A middle with no place word (a strike mark's
// "morning · night in 441 · strike mark · +2 Data") has only the day's two parts cut off.
function strip_day(mid, land) {
  const at = mid.indexOf(land);
  return at < 0 ? mid.replace(/^[a-z]+ · [a-z]+ in \d+ · /, '') : mid.slice(at);
}

function compare(at, s, base, key) {
  const m = mine();
  same('screen', at, 'patch', g.phase === PHASE_PLACE ? 'patch' : 'other');
  same('place', at, s.place, m.place);
  same('tile', at, [s.x, s.y], [m.x, m.y]);
  same('facing', at, DIRS[s.dir], m.dir);
  same('light', at, s.spent, m.spent);
  same('nights', at, s.days, m.days);
  same('veil rows', at, s.rows.slice(0, m.rows.length).concat(Array(Math.max(0, m.rows.length - s.rows.length)).fill(0)), m.rows);
  same('explored flag', at, s.walked, m.walked);
  same('carry', at, s.carry, m.carry);
  same('hold', at, s.cargo, m.cargo);
  same('bushes', at, s.bare, m.bare);
  same('map cells', at, s.revCells, m.revCells);
  same('been', at, s.been, m.been);
  same('crossings', at, s.crossings - base.crossings, g.crossings);
  same('calls', at, s.calls - base.calls, g.calls);
  same('pods on the ground', at, s.pods, m.pods);
  same('pods carried', at, s.held, m.held);
  const want_cr = creatures_reference(s.all), got_cr = creatures_rewrite(game_here(g));   // every creature of the place, not only the Loikas stood below
  same('creatures', at, want_cr, got_cr);
  for (const name of Object.keys(CREATURE_COLUMNS)) same(name, at, creatures_column(want_cr, name), creatures_column(got_cr, name));
  if (s.cr.some((c) => c.hab !== undefined)) compare_habits(at, s);   // recorded with HABIT=1 (rewrite-her-sleep-tell-1)
  if (s.wx) compare_wx(at, s);
  if (s.sk && g.strike) compare_sk(at, s);   // recorded with WEATHER=1 since rewrite-weather-strikes-2
  if (s.pcs) compare_pieces(at, s);   // recorded with PIECES=1 (rewrite-pieces-2)
  if (s.notes) same('notes', at, s.notes, notes_rewrite(g, notes_ids(s.notes)));   // recorded with NOTE=<range> or NOTES=1 (rewrite-habit-note-2)
  if (s.fr) same('fruit on the ground', at, s.fr, m.fr);   // recorded since rewrite-fruit-ground-1: each fruit's tile and whether he put it down
  // the words
  expedition_status(st, g, w);
  const land = WORD_LAND_NAME[w.realm.land[g.cell]];
  same('check label', at, s.ok, lines_check(st));
  same('bottom line', at, (s.sk && s.sk.dark ? 'Probe dark · ' : '') + strip_day(s.mid, land), lines_middle(st, land)[0]);   // a dark Probe's middle starts "Probe dark" (:6211); the recording holds the line before it
  // the message column is the press's own note; the standing teaching line is the `teach` column, on a recording made with TEACH=1 (parity/teach-split.mjs)
  for (const [name, want, got] of message_columns(s.msg, s.teach, message_split(st, (q) => lines_message(q, land)))) same(name, at, want, got);
}

// The stone family's own fields (a recording made with PIECES=1 holds them as s.pcs, s.tf and s.warm): what the place keeps of each stone, cup and strike mark, the tufts lying there and the stones warm this turn,
// the reference's S.cells[key][id] against state/pieces.mjs. A piece is named by its kind and number (a fresh mark by the turn it came); an unset field is null on the reference's side and its start value on ours.
// Each is its own field below, so the counts of the fields above do not move with the file's other recordings.
const num = (v) => (v == null ? -1 : Number(v));
const sorted = (o) => Object.fromEntries(Object.entries(o).sort());
const ref_name = (e) => (e[0].startsWith('sf') ? 'm.f' + e[0].slice(2) : (e[1] === 'q' || e[1] === 'm' ? 'm' : e[1]) + '.' + e[0].replace(/\D/g, ''));
function mine_pieces() {
  const lv = w.lv[g.slot];
  const p = game_here(g).piece;
  const out = { stones: {}, cups: {}, marks: {} };
  for (let s = 0; s < lv.feat_n; s++) {
    const k = lv.feat_kind[s];
    if (k === FEAT_STONE) out.stones['k.' + lv.feat_id[s]] = [p.ch[s], p.wt[s], p.ws[s], p.wseen[s]];
    else if (k === FEAT_CUP) out.cups['u.' + lv.feat_id[s]] = [p.full[s], p.at[s]];
    else if (k === FEAT_MARK) out.marks[lv.feat_fresh[s] > 0 ? 'm.f' + mark_born(lv, p, s) : 'm.' + lv.feat_id[s]] = [p.took[s], p.read[s]];
  }
  const tufts = [];
  for (let i = 0; i < p.tuft_n; i++) tufts.push([p.tuft_x[i], p.tuft_y[i]]);
  const warm = [];
  for (let i = 0; i < p.warm_n; i++) warm.push(p.warm_id[i]);
  return { ...out, tufts, warm };
}
function compare_pieces(at, s) {
  const m = mine_pieces();
  const want = { stones: {}, cups: {}, marks: {} };
  for (const e of s.pcs) {
    if (e[1] === 'k') want.stones[ref_name(e)] = e.slice(2).map(num);
    else if (e[1] === 'u') want.cups[ref_name(e)] = e.slice(2).map(num);
    else want.marks[ref_name(e)] = [Math.max(0, num(e[2])), num(e[3])];   // an unset took is 0 here
  }
  same('stones', at, sorted(want.stones), sorted(m.stones));
  same('cups', at, sorted(want.cups), sorted(m.cups));
  same('strike marks', at, sorted(want.marks), sorted(m.marks));
  same('tufts', at, s.tf.slice().sort(), m.tufts.sort());
  same('warm stones', at, s.warm.map((id) => Number(id.replace(/\D/g, ''))).sort((a, b) => a - b), m.warm.sort((a, b) => a - b));
}

// The weather's own fields (a recording made with WEATHER=1 holds them as s.wx): kept apart from the fields above, so the weather-off counts do not move. For each, the first press it differs at.
const wx_first = {};
const wx_n = {};
function same_wx(name, at, want, got) {
  wx_n[name] = (wx_n[name] || 0) + 1;
  if (JSON.stringify(want) !== JSON.stringify(got) && wx_first[name] === undefined) wx_first[name] = { press: at, reference: want, rewrite: got };
}
function compare_wx(at, s) {
  const wk = g.weather;
  same_wx('band', at, s.wx.band, wk.band_on ? [wk.values[0], wk.band_dir, wk.band_t] : null);
  same_wx('level', at, s.wx.lvl, weather_level(wk, g.cell % MAP_W));
  same_wx('bank', at, s.wx.bank, wk.bank_on ? [wk.values[1], wk.values[2], wk.bank_at] : null);
  same_wx('marks', at, s.wx.marks, Array.from(wk.marks).map((v, i) => (v ? i : -1)).filter((i) => i >= 0));
  same_wx('trip', at, s.wx.trip, wk.trip);
}

// Each Loika's sleep habit after the press: the actions of it gone by (null when none; the calm and shake habits are not built, so they read as none here), and her facing when
// either side has one in play (the first beat turns her round). Counted in habit_n.
const habit_n = { starts: 0, ids: new Set() };
function compare_habits(at, s) {
  for (const c of s.cr) {
    const i = index(c.id);
    if (i < 0) continue;
    const pl = game_here(g);
    const want = c.hab && c.hab[0] === 'sleep' ? c.hab[1] : null;
    const got = pl.cr_hab[i] === HAB_SLEEP ? pl.cr_hab_n[i] : null;
    if (want !== null) { habit_n.ids.add(c.id); if (want === 0) habit_n.starts += 1; }
    same('habit count', at, want, got);
    if (want !== null || got !== null) same('habit facing', at, c.face, pl.cr_face[i]);
  }
}

// The strikes' fields (recorded with the weather's): the plates, the stray, the map's warned strike, the place's, the pass's flag, the last hit and the hits.
function compare_sk(at, s) {
  const k = g.strike;
  if (at <= Number(process.env.SK_TRACE || 0)) console.error(JSON.stringify({ at, ref: s.sk, ref_marks: s.wx && s.wx.marks, ref_lvl: s.wx && s.wx.lvl, acts: s.actions, mine: [k.stray_on, k.ms_on, k.ps_on[g.cell], k.ps_x[g.cell], k.ps_y[g.cell], k.ps_at[g.cell], k.pass_warned, k.hit_at, k.hits, g.dock.exp_shield, g.acts, g.cell], mine_marks: Array.from(g.weather.marks).map((v, i) => (v ? i : -1)).filter((i) => i >= 0), band: [g.weather.values[0], g.weather.band_t, g.trip.seed, g.exp_n] }));   // SK_TRACE=<n>: the first n presses of both sides on stderr
  same_wx('sk plates', at, Math.max(s.sk.plates, 0), g.dock.exp_shield);
  same_wx('sk stray', at, s.sk.stray, k.stray_on ? [k.stray_at, k.stray_scope === 0 ? 'map' : 'patch', k.stray_cell, k.stray_x, k.stray_y] : null);
  same_wx('sk map strike', at, s.sk.ms, k.ms_on ? [k.ms_cell, k.ms_at] : null);
  same_wx('sk place strike', at, s.sk.ps, k.ps_on[g.cell] ? [k.ps_x[g.cell], k.ps_y[g.cell], k.ps_at[g.cell], k.ps_peak[g.cell]] : null);
  same_wx('sk pass warned', at, s.sk.pass, k.pass_warned);
  same_wx('sk last hit', at, s.sk.hitAt, k.hit_at);
  same_wx('sk hits', at, s.sk.hits, k.hits);
  if (s.sk.dark === undefined) return;   // recorded since rewrite-weather-dark-2
  const MAT_WORD = [' Energy', ' Data', ' Essence'];
  same_wx('sk dark', at, s.sk.dark, k.dark);
  same_wx('sk cost', at, s.sk.rep, k.dark ? [k.dark_pods, [0, 1, 2].filter((i) => k.dark_mat[i] > 0).map((i) => k.dark_mat[i] + MAT_WORD[i])] : null);
  same_wx('sk skulls', at, s.sk.skulls, Array.from({ length: MAP_CELLS }, (_, i) => (strike_skull_at(k, i) ? i : -1)).filter((i) => i >= 0));
}

const index = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
function stand(list) {
  for (const c of list) {
    const i = index(c.id);
    if (i < 0) continue;
    game_cr_move(g, i, c.x, c.y, 0);
    game_cr_face(g, i, c.face);
    game_cr_held(g, i, c.held);
  }
}

const loikas = (list) => list.filter((c) => c.sp === 0);
const start = { ...doc.start, cr: loikas(doc.start.cr), all: doc.start.cr };
const base = { crossings: start.crossings, calls: start.calls };
compare(0, start, base, 'start');
let prev = start;
let busy = 0;
doc.steps.forEach((s0, n) => {
  const s = { ...s0, cr: loikas(s0.cr), all: s0.cr };
  const at = n + 1;
  stand(prev.cr);
  expedition_press(g, w, s.key === 'wait' ? ACT_WAIT : keys_action(KEYS[s.key]));   // 'wait': the menu's Wait row (WAIT=1)
  while (g.rest.on === 1) expedition_press(g, w, ACT_REST);   // a hold at camp: the rest's other slices, as the page runs them in its timers (REST=1)
  if (s.phase !== 'patch') { same('screen', at, s.phase, g.phase === PHASE_PLACE ? 'patch' : 'other'); return; }
  if (s.key !== 'call' && s.key !== 'confirm') same('reason', at, why_code(s.why), g.last_why);
  compare(at, s, base, s.key);
  if (s.cr.some((c) => { const b = prev.cr.find((q) => q.id === c.id); return !routine(c) || !b || !routine(b); })) busy += 1;
  prev = s;
});
const keys = {};
for (const s of doc.steps) keys[s.key] = (keys[s.key] || 0) + 1;
const summary = { replay: replay_file.split('/').pop(), presses: doc.steps.length, keys, presses_with_a_loika_busy: busy, creature_wrong_presses: creature_wrong.size, teach_wrong_presses: teach_wrong.size, state_wrong_presses: state_wrong.size, first_state_press: state_wrong.size ? Math.min(...state_wrong) : -1, wrong_presses: wrong_presses.size,
  sleep_habits: habit_n.ids.size, sleep_habit_starts: habit_n.starts,   // with HABIT=1: the Loikas that played a sleep habit in the recording, and the starts
  places_needed: cells_needed(converted.record).size, places_held: w.count, left_out_checks: doc.left_out_checks || {}, pods_laid: doc.steps.reduce((n, s) => n + s.pods.length, 0),
  fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, { n: v.n, ok: v.ok, first: v.first, pairs: v.pairs, presses: v.presses }])) };
if (Object.keys(wx_n).length > 0) {   // judged up to the first press where the tile or the light differs: the weather's fields must be equal before it
  const cut = Math.min(...[(fields.tile || { presses: [] }).presses[0], (fields.light || { presses: [] }).presses[0]].filter((v) => v !== undefined), Infinity);
  summary.weather = { compared: wx_n, first_tile_or_light_press: cut === Infinity ? -1 : cut, first_differing: wx_first,
    equal_up_to_it: Object.values(wx_first).every((d) => d.press >= cut), live_band_at_start: doc.start.wx && doc.start.wx.band ? 1 : 0, live_bank_at_start: doc.start.wx && doc.start.wx.bank ? 1 : 0 };
}
console.log(JSON.stringify(summary));
process.exit(wrong_presses.size ? 1 : 0);
