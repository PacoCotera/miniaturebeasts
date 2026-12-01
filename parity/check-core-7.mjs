// Plays a step 7 replay (record-ref-7.mjs) on the rewrite's own core (store, state, rules, the words of ui/; no LVGL, no browser) and compares it with the reference: that each walking press ends on the same
// screen and cell, then at the end: whether End works from where he stands (and, away from the start, the words it says), what End will do with the hold and the words of its preview, what the tally counts and
// how it counts up through the two seconds, and after the end the expedition's number, the report (days, places walked, the tier, the yield), the crate sealed into the Bay with what is in it, the hold left and the screen.
// usage: node parity/check-core-7.mjs <replay.json> [more replays]      exit code 1 on the first difference (ALL=1 lists every one)
import { readFileSync } from 'node:fs';
import { baked_place_load, baked_walk_load, BAKED_OK } from '../src/store/baked.mjs';
import { level_make } from '../src/store/level.mjs';
import { realm_load, REALM_OK } from '../src/store/realm.mjs';
import { world_new, world_add } from '../src/store/world.mjs';
import { game_new, game_set_cursor } from '../src/state/game.mjs';
import { hold_set_mat, hold_sample_put } from '../src/state/hold.mjs';
import { bay_seal } from '../src/state/bay.mjs';
import { expedition_start, expedition_press, expedition_status } from '../src/rules/expedition.mjs';
import { end_can_send, end_branch, end_seals, end_tally, end_tally_shown, end_far, end_run } from '../src/rules/end.mjs';
import { status_new } from '../src/rules/status.mjs';
import { lines_message } from '../src/ui/lines.mjs';
import { end_lines_preview, end_lines_outcome, end_lines_crate_has, end_lines_crate_name, end_lines_crate_when } from '../src/ui/end-lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { PHASE_MAP, PHASE_PLACE } from '../src/data/expedition.mjs';
import { PART_FROM } from '../src/data/day.mjs';
import { ITEM_TUFT, HOW_GROUND } from '../src/data/hold.mjs';
import { TALLY_N, PHASE_SEALED, END_NOTHING, END_EMPTY, END_FULL, END_NIGHT, END_SEAL, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY } from '../src/data/end.mjs';
import { WORD_GROUND } from '../src/data/hold-words.mjs';

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const BRANCH = { nothing: END_NOTHING, empty: END_EMPTY, full: END_FULL, night: END_NIGHT, seal: END_SEAL };
const PIN = PART_FROM[1] + 1;   // the recorder puts the day back to the start of the morning before each press
const ROOT = new URL('../baked/', import.meta.url).pathname;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const PLACE_OF = {};
for (const name of ['g7-35-52', 'g7-36-52', 'g7-37-52', 'g7-35-53']) PLACE_OF[json(ROOT + 'places/' + name + '.json').cell] = name;

function world_load(chain) {
  const realm = realm_load(json(ROOT + 'realm.json'));
  const walk = baked_walk_load(json(ROOT + 'walk.json'));
  if (realm.err !== REALM_OK || walk.err !== BAKED_OK) throw new Error('a baked file is not whole');
  const w = world_new(realm.realm);
  for (const cell of chain) {
    const placed = baked_place_load(json(ROOT + 'places/' + PLACE_OF[cell] + '.json'));
    if (placed.err !== BAKED_OK) throw new Error('place ' + cell + ' is not whole');
    world_add(w, cell, level_make(placed.place.grid, walk.blocked), placed.place.type);
  }
  return w;
}

// The crates the reference had sealed before this walk (1 to N, each k Energy and 1 Essence), in the rewrite's Bay.
function bay_fill(g, n) {
  const g2 = game_new();
  for (let k = 1; k <= n; k++) {
    hold_set_mat(g2.hold, 0, k);
    hold_set_mat(g2.hold, 1, 0);
    hold_set_mat(g2.hold, 2, 1);
    bay_seal(g.bay, g2.hold, k, 0, 0);
  }
  g.exp_n = n + 1;
}

// The crate of the Bay in the reference's record: its number, supplies, explored count, pods (ground, how, the day taken) and the kinds in the satchel.
function crate_of(g, at) {
  const b = g.bay;
  const pods = [];
  for (let i = 0; i < b.pod_n[at]; i++) pods.push({ g: WORD_GROUND[b.pod_ground[at * 3 + i]], how: b.pod_how[at * 3 + i] === HOW_GROUND ? 'ground' : 'slab' });
  return { n: b.num[at], e: b.mat[at * 3], d: b.mat[at * 3 + 1], s: b.mat[at * 3 + 2], explored: b.explored[at], of: b.of[at], turn: 0, pods, samples: b.sample_n[at] };
}

let failed = 0;
for (const path of process.argv.slice(2)) {
  const doc = json(path);
  const w = world_load(doc.chain);
  const g = game_new();
  const st = status_new();
  const tally = { walk: 0, can: 0, far: 0, branch: 0, preview: 0, tally: 0, count_up: 0, expn: 0, report: 0, crate: 0, bay: 0, hold: 0, screen: 0, words: 0 };
  const total = { walk: 0, can: 0, far: 0, branch: 0, preview: 0, tally: 0, count_up: 0, expn: 0, report: 0, crate: 0, bay: 0, hold: 0, screen: 0, words: 0 };
  const said = (what, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`${path}: ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  const check = (what, want, got) => { total[what] += 1; if (JSON.stringify(want) === JSON.stringify(got)) tally[what] += 1; else said(what, want, got); };
  expedition_start(g, w);
  bay_fill(g, doc.options.bay || 0);
  game_set_cursor(g, doc.start);
  g.spent = PIN;
  expedition_press(g, w, keys_action(KEY_CONFIRM));
  const walk = doc.steps.slice(0, doc.steps.length - 1);   // the last press is the menu's own
  walk.forEach((s, i) => {
    g.spent = PIN;
    expedition_press(g, w, keys_action(KEYS[s.key]));
    check('walk', [s.phase === 'map' ? PHASE_MAP : PHASE_PLACE, s.pos], [g.phase, g.cell]);
  });
  hold_set_mat(g.hold, 0, g.hold.mat[0] + doc.inject.e);
  hold_set_mat(g.hold, 1, g.hold.mat[1] + doc.inject.d);
  hold_set_mat(g.hold, 2, g.hold.mat[2] + doc.inject.s);
  for (let i = 0; i < doc.inject.samples; i++) hold_sample_put(g.hold, ITEM_TUFT, 0);
  const e = doc.end;
  check('can', e.can, end_can_send(g) === 1);
  if (!e.can) {
    end_far(g);
    expedition_status(st, g, w);
    check('far', e.far, lines_message(st, ''));
  } else {
    const lines = [];
    check('branch', [BRANCH[e.branch], e.seals === 1 || e.seals === true], [end_branch(g), end_seals(g) === 1]);
    end_lines_preview(end_branch(g), g.hold.pod_n, g.bay.n, lines);
    check('preview', e.preview, lines);
    const tot = new Int16Array(TALLY_N);
    end_tally(g, tot);
    check('tally', e.tally, Array.from(tot));
    const shown = new Int16Array(TALLY_N);
    for (const [ms, want] of e.shown) { end_tally_shown(tot, ms, shown); check('count_up', want, Array.from(shown)); }
    end_run(g, w);
    check('screen', e.after_phase === 'sealed', g.phase === PHASE_SEALED);
    check('expn', e.exp_n, g.exp_n);
    const r = e.report;
    const kind = r.waited ? REP_WAITED : r.kept ? REP_KEPT : r.empty ? REP_EMPTY : REP_SEALED;
    check('report', { kind, n: r.n, days: r.days, places: r.places, habits: r.habits, yield: r.yield ? [r.yield.tier, r.yield.data, r.yield.moments] : null },
      { kind: g.report.kind, n: g.report.n, days: g.report.days, places: g.report.places, habits: g.report.habits, yield: g.report.places > 0 && g.report.kind !== REP_WAITED ? [g.report.tier, g.report.data, g.report.acts] : null });
    check('bay', e.bay.length, g.bay.n);
    for (let at = 0; at < e.bay.length; at++) {
      const want = e.bay[at];
      const got = crate_of(g, at);
      check('crate', { ...want, pods: want.pods.map((q) => ({ g: q.g, how: q.how })), samples: want.samples.length }, got);
    }
    check('hold', e.hold, { e: g.hold.mat[0], d: g.hold.mat[1], s: g.hold.mat[2], pods: Array.from({ length: g.hold.pod_n }, (_, i) => ({ g: WORD_GROUND[g.hold.pod_ground[i]], how: g.hold.pod_how[i] === HOW_GROUND ? 'ground' : 'slab' })), samples: g.hold.sample_n });
    const out = { head: '', gave: '', lines: [] };
    end_lines_outcome(g.report, g.report.sealed >= 0 ? g.bay.pod_n[g.report.sealed] : 0, out);
    total.words += 1;
    if (out.head !== '' && out.gave !== '') tally.words += 1; else said('words', 'a headline and what the days gave', out);
    for (let at = 0; at < g.bay.n; at++) {   // the Case's words for a crate: named and dated by its number, what it holds from the pods first
      total.words += 1;
      if (end_lines_crate_name(g.bay, at) === 'Crate ' + e.bay[at].n && end_lines_crate_when(g.bay, at) === 'sealed · day ' + e.bay[at].n && end_lines_crate_has(g.bay, at) !== undefined) tally.words += 1;
      else said('crate words', e.bay[at].n, [end_lines_crate_name(g.bay, at), end_lines_crate_when(g.bay, at)]);
    }
  }
  const all = Object.keys(total).every((k) => tally[k] === total[k]);
  console.log(`${path}: ` + Object.keys(total).filter((k) => total[k] > 0).map((k) => `${k} ${tally[k]} of ${total[k]}`).join(', ') + (all ? '  ALL' : ''));
}
process.exit(failed);
