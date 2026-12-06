// The world turn's stream, the reference's own regionTurn beside the rewrite's turn, for each of the 83 saves (rewrite-turn-stream-1). The reference's page loads the save as it is, the Probe's partner is taken
// off (none is along in the rewrite: a cliff edge, a wade and an earth bank are not crossed), then regionTurn runs for three nights, t, t + 1 and t + 2. The first night has a set of marked cells laid in
// both (MARKS cells: some of the save's places, some far ones; the first two of the list are the day's kept cells, the rest the expedition's, in the order turnPending gives). The rewrite opens the same save
// and runs turn_stream_run for the same nights. Compared after each night: the realm's creatures cell by cell and cave flag by cave flag (the first n the save lists: the young and a missing kind's herd come at
// the end of the reference's list and are not built here, so they move none of these draws); and after the first night the charge of each stone of each marked place the game holds. Later nights have no marks:
// the young of the first night add draws ahead of the storm's, which the rewrite does not make (docs/differences.md).
// usage: node parity/check-turn.mjs [<label> ...]     labels: bug-NN, loop-NN, owner-NN (parity/rerun-all-12.sh's); none: all. Prints one JSON line a save and a total.
import { readFileSync, readdirSync } from 'node:fs';
import { page_from_save } from './ref-from-save.mjs';
import { save_convert } from '../src/convert/convert.mjs';
import { set_build, SET_OK } from '../src/store/set.mjs';
import { set_files_at, cells_of_save } from './set-files-at.mjs';
import { resume_open } from '../src/rules/resume.mjs';
import { game_new, game_place, game_notes_reset } from '../src/state/game.mjs';
import { weather_mark, weather_marks_clear } from '../src/state/weather.mjs';
import { stone_charge } from '../src/state/pieces.mjs';
import { world_add } from '../src/state/world.mjs';
import { far_hold_cells } from '../src/rules/far-hold.mjs';
import { level_make } from '../src/store/level.mjs';
import { turn_stream_run } from '../src/rules/turn-stream.mjs';
import { news_new, news_notes } from '../src/rules/turn-news.mjs';
import { MSG_COMPOSE } from '../src/ui/line-table.mjs';
import { status_new } from '../src/rules/status.mjs';
import { MSG_TURN_MOVED, MSG_TURN_STORM, MSG_TURN_YOUNG } from '../src/data/codes.mjs';
import { SAVE_OK } from '../src/data/save-limits.mjs';
import { FEAT_STONE } from '../src/data/pieces.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const lines = (name) => readFileSync(ROOT + '.scratch/' + name, 'utf8').split('\n').filter((l) => l.length > 0);
const LISTS = { bug: lines('bugsaves.txt'), loop: lines('loopsaves.txt'), owner: lines('owner-saves.txt') };
const NIGHTS = 3;
const KEPT = 2;
const TOLD_KINDS = [MSG_TURN_MOVED, MSG_TURN_STORM, MSG_TURN_YOUNG];
const TOLD_WORDS = /moved|spread out|A storm charged|The storm reached|^Young .* appeared/;
const TOLD_FRUIT = /^Fruit is back/;

function labels_all() {
  return readdirSync(ROOT + '.scratch/parity12').filter((f) => /^(bug|loop|owner)-[0-9]+\.json$/.test(f)).map((f) => f.replace(/\.json$/, '')).sort();
}

function save_of(label) {
  const family = label.slice(0, label.lastIndexOf('-'));
  const n = parseInt(label.slice(label.lastIndexOf('-') + 1), 10);
  return LISTS[family][n - 1];
}

// The marked cells: land that can be stood on, some of the save's own places and some far ones; the order is the one turnPending gives with the first KEPT kept (in a set order), the rest rising.
function marked_cells(realm, held, known) {
  const land = (c) => realm.pass[c] === 1 && realm.water[c] === 0 && known.has(c);   // a scratch seed has baked only the places of its saves: the others would be marked in the reference and unknown here
  const own = [...held].filter(land).sort((a, b) => a - b).slice(0, 8);
  const far = [];
  for (let c = 7; c < MAP_CELLS && far.length < 6; c += 53) if (land(c) && !own.includes(c)) far.push(c);
  const all = [...own, ...far];
  const kept = [all[all.length - 1], all[1]].filter((c) => c !== undefined);
  const rest = all.filter((c) => !kept.includes(c)).sort((a, b) => a - b);
  return { kept, order: [...kept, ...rest], all };
}

// What the reference's creatures and stones are after each night.
const ref_run = (storm) => `JSON.stringify((() => {
  const R = regionById(S, S.here), n0 = S.cr.length, t0 = S.turn, out = [], said = [], storm = ${JSON.stringify(storm)};
  if (S.exp) S.exp.pt = null;
  const walked = S.exp && S.exp.trail ? S.exp.trail : [];   // the expedition's trail stays after a night; the day's pending one is spent by the first
  let stones = [], marks = [];
  for (let k = 0; k < ${NIGHTS}; k++) {
    const trail = k === 0 ? [...new Set([...S.day.pend.trail, ...walked])] : walked, last = { trail, entered: S.lastEntered || [] };
    const pending = { trail, storm: k === 0 ? storm : [] }, turned = regionTurn(R, t0 + k, pending, c => awayFromLast(c, last));
    said.push(realmTurn(turned, pending).lines);
    out.push(S.cr.map(w => [w.id, w.c, w.cv ? 1 : 0, w.sp, Math.round(w.b * 100), w.young ? 1 : 0]));
    if (k === 0) marks = storm.map(c => { const key = String(c), cell = S.cells[key] || {}; return [c, placeHave(key) ? Object.keys(cell).filter(id => cell[id].fresh && cell[id].born === t0).map(id => [cell[id].x, cell[id].y]) : null]; });
    if (k === 0) stones = storm.map(c => { const key = String(c); return [c, placeHave(key) ? layout(key).feats.filter(f => f.kind === 'k').map(f => [Number(f.id.slice(1)), stormCharge(key, f)]) : null]; });
  }
  return { t0, n0, seed: S.seed, rseed: R.seed, out, stones, marks, said };
})())`;

function creatures_wrong(r, ref, k, res) {
  const kept = ref.out[k];
  for (let i = 0; i < kept.length || i < r.count; i++) {
    const want = kept[i];
    const got = i < r.count ? [r.id[i], r.cell[i], r.cv[i], r.sp[i], r.bold[i], r.young[i]] : null;
    if (want !== undefined && got !== null && got.every((v, j) => v === want[j])) continue;
    res.wrong++;
    if (res.first_wrong === null) res.first_wrong = { night: k, i, rewrite: got, ref: want, ref_n: kept.length, rewrite_n: r.count };
  }
}

// The stones of the marked places the game holds: the rewrite's charge of each against the reference's.
function stones_wrong(g, w, ref, res) {
  for (const [cell, list] of ref.stones) {
    const lv = w.lv[cell];
    if (list === null || lv === null) continue;
    const p = game_place(g, cell).piece;
    const mine = new Map();
    for (let s = 0; s < lv.feat_n; s++) if (lv.feat_kind[s] === FEAT_STONE) mine.set(lv.feat_id[s], stone_charge(lv, p, s));
    res.held_marked += 1;
    for (const [id, ch] of list) {
      res.stones += 1;
      if (ch > 0) res.stones_charged += 1;
      if (mine.get(id) !== ch) {
        res.stones_wrong += 1;
        if (res.first_stone === null) res.first_stone = { cell, id, rewrite: mine.has(id) ? mine.get(id) : 'no stone', ref: ch };
      }
    }
    if (mine.size !== list.length) res.stones_count_differs += 1;
  }
}

// The strike marks of the first night: the tile of the mark each marked place the reference has took, against the rewrite's. A place the game
// does not hold keeps the draw; it is held here from the set's own record, as it would be when he first comes to it, and then compared.
function marks_wrong(g, built, ref, res) {
  for (const [cell, tiles] of ref.marks) {
    if (tiles === null || built.places[cell] === null) continue;
    let lv = built.world.lv[cell];
    if (lv === null) {
      lv = level_make(built.places[cell], built.blocked);
      world_add(built.world, cell, lv);
      far_hold_cells(g, built.world, [cell]);
      res.marks_far += 1;
    }
    const p = game_place(g, cell).piece;
    const mine = [];
    for (let i = 0; i < p.fresh_n; i++) if (p.fresh_born[i] === ref.t0) mine.push([p.fresh_x[i], p.fresh_y[i]]);
    res.marks += tiles.length;
    if (JSON.stringify(mine) === JSON.stringify(tiles)) continue;
    res.marks_wrong += 1;
    if (res.first_mark === null) res.first_mark = { cell, rewrite: mine, ref: tiles };
  }
}

// The lines of the herd, the storm and the young that night k told, against the reference's (its lines of other kinds are not compared).
function told_wrong(g, news, want, k, res) {
  game_notes_reset(g);
  news_notes(g, news, want.some((line) => TOLD_FRUIT.test(line)) ? 1 : 0);   // the bushes the reference counted decide whether its fruit line took a place
  const got = [];
  for (let at = 0; at < g.note_n; at++) {
    if (TOLD_KINDS.includes(g.note_kind[at])) got.push(MSG_COMPOSE[g.note_kind[at]]({ ...status_new(), msg_a: g.note_a[at], msg_b: g.note_b[at] }));
  }
  const wanted = want.filter((line) => TOLD_WORDS.test(line));
  res.told += got.length;
  if (JSON.stringify(got) === JSON.stringify(wanted)) return;
  res.told_wrong += 1;
  if (res.first_told === null) res.first_told = { night: k, rewrite: got, ref: wanted };
}

function one(label) {
  const file = save_of(label);
  const converted = save_convert(json(file), Date.UTC(2026, 11, 1));
  if (converted.err !== SAVE_OK) return { label, error: 'convert ' + converted.err };
  const files = set_files_at(converted.record.seed, null, cells_of_save(converted.record));
  const built = set_build(files);
  if (built.err !== SET_OK) return { label, error: 'set ' + built.err + ' ' + built.what };
  const w = built.world;
  const known = new Set(Array.from(built.has.keys()).filter((cell) => built.has[cell] === 1));
  const cells = marked_cells(w.realm, cells_of_save(converted.record), known);
  const ref = JSON.parse(page_from_save(file).run(ref_run(cells.order)));
  const g = game_new();
  const opened = resume_open(converted.record, g, w);
  if (opened !== SAVE_OK) return { label, error: 'open ' + opened };
  weather_marks_clear(g.weather);
  for (const c of cells.all) weather_mark(g.weather, c);
  g.weather.kept.set(cells.kept);
  g.weather.kept_n = cells.kept.length;
  const r = g.roster;
  const res = {
    label, seed: converted.record.seed, creatures: r.count, ref_creatures: ref.n0, seed_same: ref.seed === ref.rseed, turn_same: g.trip.turn === ref.t0, moved: 0, wrong: 0, first_wrong: null,
    marked: cells.all.length, held_marked: 0, stones: 0, stones_charged: 0, stones_wrong: 0, stones_count_differs: 0, first_stone: null, marks: 0, marks_far: 0, marks_wrong: 0, first_mark: null, told: 0, told_wrong: 0, first_told: null,
  };
  const start = Array.from(r.cell.slice(0, r.count));
  for (let k = 0; k < NIGHTS; k++) {
    g.trip.turn = ref.t0 + k;
    const news = news_new();
    turn_stream_run(g, news);
    if (k === 0) { stones_wrong(g, w, ref, res); marks_wrong(g, built, ref, res); weather_marks_clear(g.weather); }
    creatures_wrong(r, ref, k, res);
    told_wrong(g, news, ref.said[k], k, res);
  }
  for (let i = 0; i < start.length; i++) if (r.cell[i] !== start[i]) res.moved++;
  res.young = r.count - res.creatures;   // the young of the three nights, the reference's number beside it
  res.ref_young = ref.out[NIGHTS - 1].length - ref.n0;
  return res;
}

const want = process.argv.length > 2 ? process.argv.slice(2) : labels_all();
let bad = 0;
let told_differ = 0;
let told = 0;
let moving = 0;
let charging = 0;
let held_charged = 0;
for (const label of want) {
  const res = one(label);
  if (res.error || res.wrong > 0 || res.stones_wrong > 0 || res.marks_wrong > 0 || res.creatures !== res.ref_creatures || !res.seed_same || !res.turn_same) bad++;
  if (res.told_wrong > 0) told_differ++;
  told += res.told || 0;
  if (res.moved > 0) moving++;
  if (res.stones_charged > 0) { charging++; held_charged += res.stones_charged; }
  console.log(JSON.stringify(res));
}
console.log(JSON.stringify({ saves: want.length, differ: bad, lines_told: told, saves_whose_lines_differ: told_differ, saves_with_a_creature_that_moves: moving, saves_with_a_held_stone_that_charges: charging, held_stones_charged: held_charged }));
