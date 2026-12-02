// Plays a step 6 replay (record-ref-6.mjs) on the rewrite's own core (store, state, rules; no LVGL, no browser) and compares every press with the reference: the pawn and the clock, the fruit in the hand, who is named
// and who is fed, the pod on the ground (whose, where, her bed) and in the case, who stands where, who sleeps, what the check button says in front of a Loika and her pod, and the message box where it is a line of this step's.
// Where the reference has a Loika playing a habit (the bedding-down before night, a later step's) she is stood where it has her, as step 5's check does; the reference's idle and habit lines are not made here and are counted, not compared.
// usage: node parity/check-core-6.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference (ALL=1 lists every one)
import { readFileSync } from 'node:fs';
import { game_here } from '../src/state/game.mjs';
import { baked_place_load, baked_walk_load, BAKED_OK } from '../src/store/baked.mjs';
import { level_make } from '../src/store/level.mjs';
import { creatures_load, CREATURES_OK } from '../src/store/creatures.mjs';
import { game_new, game_set_pos, game_set_facing, game_light_spend, game_cr_go, game_cr_move, game_cr_face, game_cr_held } from '../src/state/game.mjs';
import { walk_arrive } from '../src/rules/walk.mjs';
import { press_action } from '../src/rules/press.mjs';
import { creatures_enter } from '../src/rules/creatures.mjs';
import { feed_name_sight } from '../src/rules/feed.mjs';
import { night_asleep } from '../src/rules/night.mjs';
import { status_new, status_fill } from '../src/rules/status.mjs';
import { lines_message } from '../src/ui/lines.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';
import { HOW_NIGHT } from '../src/data/night.mjs';
import { CHECK_OFFER, CHECK_TAKE_HER, CHECK_ONE_SLEEPER } from '../src/data/codes.mjs';
import { TILE_KEY } from '../src/data/creatures.mjs';
import { realm_load } from '../src/store/realm.mjs';
import { world_new, world_add } from '../src/state/world.mjs';
import { game_set_out, game_set_cell, game_set_phase, game_set_entered } from '../src/state/game.mjs';
import { hold_set_mat } from '../src/state/hold.mjs';
import { trip_set_seed } from '../src/state/bay.mjs';
import { PHASE_PLACE } from '../src/data/expedition.mjs';
import { check_end, bay_fill } from './check-end.mjs';

const RT = { dawn: 0, morning: 1, midday: 2, afternoon: 3, dusk: 4, dusk2: 5, night: 6 };
const DIRS = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const LABELS = { 'Offer fruit': CHECK_OFFER, 'Take her up': CHECK_TAKE_HER, 'One sleeper only': CHECK_ONE_SLEEPER };
const OURS = [CHECK_OFFER, CHECK_TAKE_HER, CHECK_ONE_SLEEPER];
// The reference's lines this step makes: a ref line that matches one of them must be ours too; any other (a habit, an idle act, a young creature that appeared) is not made here.
const MODELLED = /^(Dusk\. .* ate from your hand|Night\. |.* takes the fruit from your hand|.* woke where her pod lay|.*'s pod · it goes home|The Case holds one sleeper|Night passed|Fruit is back|A quiet turn)/;

const [file, ...replays] = process.argv.slice(2);
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const here = (rel) => new URL(rel, import.meta.url).pathname;
const loaded = baked_place_load(json(file));
const walk = baked_walk_load(json(here('../baked/walk.json')));
const tiles = json(here('../baked/tiles/ninja-test.json'));
const made = loaded.err === BAKED_OK ? creatures_load(loaded.place, tiles.sprites, json(here('../baked/creatures.json'))) : { err: 1 };
if (loaded.err !== BAKED_OK || walk.err !== BAKED_OK || made.err !== CREATURES_OK) { console.error('a baked file is not whole: ' + file); process.exit(2); }
const cw = made.cw;
const everyone = Array.from(cw.loika_id.slice(0, cw.loika_n));

let failed = 0;
for (const path of replays) {
  const doc = json(path);
  const lv = level_make(loaded.place.grid, walk.blocked);
  lv.cw = cw;
  cw.field_n = 0;
  cw.field.length = 0;
  cw.loika_n = 0;   // the replay's place holds only the Loikas it names (the reference put the others out of the place)
  for (const id of everyone) if (doc.loikas.includes(id)) { cw.loika_id[cw.loika_n] = id; cw.loika_n += 1; }
  const g = game_new();
  trip_set_seed(g.trip, doc.seed);   // the genome seed of a pod taken in the walk is made from the realm's seed
  if (doc.end) g.exp_n = doc.end.pre_bay + 1;   // the walk is the expedition after the crates already sealed: a pod says on which one it was taken
  if (doc.end) game_set_cell(g, doc.cell, doc.cell);   // the end replays hold their pods in the place it is set out from
  const st = status_new();
  game_set_pos(g, doc.start.x, doc.start.y);
  game_set_facing(g, DIRS[doc.start.dir]);
  game_light_spend(g, doc.start.spent);
  walk_arrive(g, lv);
  creatures_enter(g, lv);
  feed_name_sight(g);
  const say = (what, i, key, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`press ${i + 1} (${key}) ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  const index = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
  const named = () => { const out = []; for (let id = 0; id < g.night.named.length; id++) if (g.night.named[id]) out.push(String(id)); return out; };
  const fed = () => { const out = []; for (let k = 0; k < g.night.fed_n; k++) out.push(String(g.night.fed_id[k])); return out.sort((a, b) => a - b); };
  const ground = () => { const out = []; for (let i = 0; i < game_here(g).pod.n; i++) out.push({ x: game_here(g).pod.x[i], y: game_here(g).pod.y[i], how: game_here(g).pod.how[i] === HOW_NIGHT ? 'night' : 'other', loika: game_here(g).pod.loika[i], bx: game_here(g).pod.loika[i] >= 0 ? game_here(g).pod.bx[i] : -1, by: game_here(g).pod.loika[i] >= 0 ? game_here(g).pod.by[i] : -1 }); return out; };
  const cargo = () => { const out = []; for (let i = 0; i < g.hold.pod_n; i++) out.push({ how: g.hold.pod_how[i] === HOW_NIGHT ? 'night' : 'other', loika: g.hold.pod_loika[i], bx: g.hold.pod_loika[i] >= 0 ? g.hold.pod_bx[i] : -1, by: g.hold.pod_loika[i] >= 0 ? g.hold.pod_by[i] : -1 }); return out; };
  const tally = { tile: 0, light: 0, days: 0, carry: 0, named: 0, fed: 0, pods: 0, cargo: 0, check: 0, who: 0, slept: 0, where: 0, where_all: 0, message: 0, message_n: 0, skipped: 0, busy: 0, closed: 0, woke: 0, took: 0, feeds: 0 };
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!eq(named(), doc.start.named)) say('named at the start', -1, 'start', doc.start.named, named());
  doc.steps.forEach((s, n) => {
    const before_pods = ground().length;
    const before_cargo = cargo().length;
    const before_fed = g.night.fed_n;
    press_action(g, lv, keys_action(KEYS[s.key]));
    const why = s.why === 'open' ? WHY_OPEN : s.why.startsWith('blocked') ? WHY_BLOCKED : s.why === 'rim' ? WHY_RIM : -1;
    if (g.x === s.x && g.y === s.y && g.last_why === why) tally.tile += 1; else say('tile', n, s.key, [s.x, s.y, s.why], [g.x, g.y, g.last_why]);
    if (g.spent === s.spent) tally.light += 1; else say('light spent', n, s.key, s.spent, g.spent);
    if (g.days === s.days) tally.days += 1; else say('days passed', n, s.key, s.days, g.days);
    if (g.carry === (s.carry === 'fruit' ? 1 : 0)) tally.carry += 1; else say('fruit in the hand', n, s.key, s.carry, g.carry);
    if (eq(named(), s.named)) tally.named += 1; else say('who is named', n, s.key, s.named, named());
    if (eq(fed(), s.fed)) tally.fed += 1; else say('who is fed today', n, s.key, s.fed, fed());
    if (eq(ground(), s.pods.map((q) => ({ x: q.x, y: q.y, how: q.how === 'night' ? 'night' : 'other', loika: q.loika, bx: q.bx, by: q.by })))) tally.pods += 1; else say('pods on the ground', n, s.key, s.pods, ground());
    if (eq(cargo(), s.cargo.map((q) => ({ how: q.how === 'night' ? 'night' : 'other', loika: q.loika, bx: q.bx, by: q.by })))) tally.cargo += 1; else say('pods in the case', n, s.key, s.cargo, cargo());
    status_fill(st, g, lv);
    // what the check button says: ours only where the reference's label is one of this step's, and the reverse
    const want = LABELS[s.label];
    const ours = OURS.includes(st.check) ? st.check : undefined;
    if (want === ours) tally.check += 1; else say('check button', n, s.key, s.label, st.check);
    // the Loikas in the place: who is there, and who sleeps
    const ids = s.cr.filter((c) => c.id < 1000000).map((c) => c.id);   // a creature that arrived at the turn (an id from a million) is a later step's
    const mine = []; for (let i = 0; i < game_here(g).cr_n; i++) mine.push(game_here(g).cr_id[i]);
    if (eq(ids.slice().sort((a, b) => a - b), mine.slice().sort((a, b) => a - b))) tally.who += 1; else say('who stands in the place', n, s.key, ids, mine);
    const asleep = doc.loikas.filter((id) => night_asleep(g, id)).sort((a, b) => a - b);
    if (eq(s.slept.slice().sort((a, b) => a - b), asleep)) tally.slept += 1; else say('who sleeps', n, s.key, s.slept, asleep);
    // the message box
    const msg = lines_message(st, loaded.place.type);
    if (MODELLED.test(s.msg)) { tally.message_n += 1; if (msg === s.msg) tally.message += 1; else say('message', n, s.key, s.msg, msg); }
    else if (msg !== '' && !MODELLED.test(msg)) { tally.message_n += 1; if (msg === s.msg) tally.message += 1; else if (s.msg === '') tally.skipped += 0; else tally.skipped += 1; }
    else if (msg !== '') say('message the reference does not say', n, s.key, s.msg, msg);
    else if (s.msg !== '') tally.skipped += 1;
    // who stands where: the reference's Loikas are at ease on their routine or playing a habit; a habit is a later step's and she is stood where the reference has her
    let busy = 0;
    for (const c of s.cr) {
      const i = index(c.id);
      if (i < 0) continue;
      if (c.hb || c.st === 'hab') busy = 1;
      tally.where_all += 1;
      if (game_here(g).cr_x[i] === c.x && game_here(g).cr_y[i] === c.y) tally.where += 1; else if (!c.hb && c.st !== 'hab') say('where ' + c.id + ' stands', n, s.key, [c.x, c.y, c.st], [game_here(g).cr_x[i], game_here(g).cr_y[i]]);
      game_cr_move(g, i, c.x, c.y, 0);
      game_cr_face(g, i, c.face);
      game_cr_held(g, i, 0);
      if (c.hb || c.st === 'hab') game_cr_go(g, i, c.go && c.go.t ? RT[c.go.part] : -1, c.go && c.go.t ? c.go.t[1] * TILE_KEY + c.go.t[0] : -1);
    }
    tally.busy += busy;
    if (ground().length > before_pods && g.night.fed_n === before_fed && s.pods.length) tally.closed += 1;
    if (cargo().length > before_cargo) tally.took += 1;
    if (g.night.fed_n > before_fed) tally.feeds += 1;
    if (ground().length < before_pods && cargo().length === before_cargo) tally.woke += 1;
  });
  if (doc.end) {   // step 7: the walk ends where it began, by the page's own menu: the hold as the reference had it, then what End does with it
    const w = world_new(realm_load(json(here('../baked/realm.json'))).realm);
    world_add(w, doc.cell, lv, loaded.place.type);
    game_set_out(g, doc.cell);
    game_set_cell(g, doc.cell, doc.cell);
    game_set_phase(g, PHASE_PLACE);
    game_set_entered(g, doc.cell);
    bay_fill(g, doc.end.pre_bay);
    for (let k = 0; k < 3; k++) hold_set_mat(g.hold, k, g.hold.mat[k] + [doc.end.inject.e, doc.end.inject.d, doc.end.inject.s][k]);
    const counts = { ok: 0, all: 0 };
    check_end(doc.end, g, w, (what, want, got) => { counts.all += 1; if (eq(want, got)) counts.ok += 1; else say('the end: ' + what, -1, 'end', want, got); });
    console.log(`${path}: the end of the walk: ${counts.ok} of ${counts.all} compared with the reference`);
  }
  const n = doc.steps.length;
  const ok = tally.tile === n && tally.light === n && tally.days === n && tally.carry === n && tally.named === n && tally.fed === n && tally.pods === n && tally.cargo === n && tally.check === n && tally.who === n && tally.slept === n && failed === 0;
  console.log(`${path}: ${doc.presses} presses: pawn tile ${tally.tile}, light ${tally.light}, days ${tally.days}, fruit in the hand ${tally.carry}, named ${tally.named}, fed ${tally.fed}, pods on the ground ${tally.pods}, in the case ${tally.cargo}, check button ${tally.check}, who is in the place ${tally.who}, who sleeps ${tally.slept} of ${n}; `
    + `where each stands ${tally.where} of ${tally.where_all} (${tally.busy} presses with a habit playing, a later step's); this step's lines ${tally.message} of ${tally.message_n}, the reference's other lines not made here ${tally.skipped}; fed ${tally.feeds}, pods closed ${tally.closed}, taken up ${tally.took}, opened ${tally.woke}${ok ? '  ALL' : ''}`);
}
process.exit(failed);
