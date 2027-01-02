// Plays a step 6 replay (record-ref-6.mjs) on the rewrite's own core (store, state, rules; no LVGL, no browser) and compares every press with the reference: the pawn and the clock, the fruit in the hand, who is named
// and who is fed, the pod on the ground (whose, where, her bed) and in the case, who stands where, who sleeps, what the check button says in front of a Loika and her pod, and the message box where it is a line of this step's.
// Where the reference has a Loika playing a habit (the bedding-down before night, a later step's) she is stood where it has her, as step 5's check does; the reference's idle and habit lines are not made here and are counted, not compared.
// usage: node parity/check-core-6.mjs <baked place json> <replay.json> [more replays]      exit code 1 on the first difference (ALL=1 lists every one)
import { game_here } from '../src/state/game.mjs';
import { level_make } from '../src/store/level.mjs';
import { spawn_enter } from '../src/rules/spawn.mjs';
import { feed_name_sight } from '../src/rules/feed.mjs';
import { night_asleep } from '../src/rules/night.mjs';
import { night_fed_of, night_is_routine } from '../src/state/night.mjs';
import { RT_AFTERNOON, RT_DUSK } from '../src/data/creatures.mjs';
import { creatures_rt_part } from '../src/rules/night.mjs';
import { status_new, status_fill } from '../src/rules/status.mjs';
import { lines_message } from '../src/ui/lines.mjs';
import { WORD_DUSK_FED_ONE, WORD_DUSK_FED_MANY } from '../src/data/night-words.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { HOW_NIGHT } from '../src/data/night.mjs';
import { CHECK_OFFER, CHECK_TAKE_HER } from '../src/data/codes.mjs';
import { TILE_KEY, ST_IDLE, NO_FLIGHT } from '../src/data/creatures.mjs';
import { realm_load } from '../src/store/realm.mjs';
import { named_fill_start } from '../src/state/named.mjs';
import { realm_json_bytes } from '../tools/seed-pack.mjs';
import { world_new, world_add } from '../src/state/world.mjs';
import { game_set_out, game_set_cell, game_set_phase, game_set_entered, game_set_exp_in } from '../src/state/game.mjs';
import { hold_set_mat } from '../src/state/hold.mjs';
import { PHASE_PLACE } from '../src/data/expedition.mjs';
import { WHY_OPEN, WHY_RIM, WHY_BLOCKED } from '../src/data/walk.mjs';
import { check_end, bay_fill } from './check-end.mjs';
import { json, start_place, start_creatures, start_game, press_named, START_NAMES, START_LAND, start_walk } from './start.mjs';
import {
  game_cr_go, game_cr_move, game_cr_face, game_cr_held, game_cr_state, game_cr_goes, game_cr_flight,
} from '../src/state/creature-turn.mjs';
import { game_cr_ease_set } from '../src/state/creature-routine.mjs';

const RT = { dawn: 0, morning: 1, midday: 2, afternoon: 3, dusk: 4, dusk2: 5, night: 6 };
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const LABELS = { 'Offer fruit': CHECK_OFFER, 'Take her up': CHECK_TAKE_HER };
const OURS = [CHECK_OFFER, CHECK_TAKE_HER];
// The reference's lines this step makes: a ref line that matches one of them must be ours too; any other (a habit, an idle act, a young creature that appeared) is not made here.
// Presses (1 based) where the dusk line after a feeding is the rewrite's own, not the reference's (dusk-fed-words-2; docs/differences.md, "The dusk line after a feeding").
// Only the message field, only these presses of these replays, and only that line's tail: the name and the count are still the reference's, and any other field, press or text still fails.
const DUSK_FED = {
  'end-night-s1-c196-full.json': [60], 'end-night-s1-c196-left.json': [60], 'end-night-s1-c196-second.json': [60],
  'end-night-s1-c196-takeup-supplies.json': [60], 'end-night-s1-c196-takeup.json': [60], 'end-night-s1-c29-takeup.json': [101],
  'night-s1-c196-leave.json': [60], 'night-s1-c196-takeup.json': [60], 'night-s1-c29-takeup.json': [101], 'night-s1-c196-two.json': [120],
};
const REF_DUSK_ONE = /^Dusk\. (.+) ate from your hand today\. She will sleep in her pod if you do not wake her\.$/;
const REF_DUSK_MANY = /^Dusk\. (.+) and (\d+) other Loikas? ate from your hand today\. They will sleep in their pods if you do not wake them\.$/;
function dusk_own(ref, press, path) {
  const one = REF_DUSK_ONE.exec(ref);
  if (one) return WORD_DUSK_FED_ONE[0] + one[1] + WORD_DUSK_FED_ONE[1];
  const many = REF_DUSK_MANY.exec(ref);
  if (many) return WORD_DUSK_FED_MANY[0] + many[1] + WORD_DUSK_FED_MANY[1] + many[2] + WORD_DUSK_FED_MANY[2] + (many[2] > 1 ? WORD_DUSK_FED_MANY[3] : '') + WORD_DUSK_FED_MANY[4];
  throw new Error(`DUSK_FED press ${press} of ${path}: the reference says ${JSON.stringify(ref)}, not its dusk line after a feeding`);
}
const MODELLED = /^(Dusk\. .* ate from your hand|Night\. |.* takes the fruit from your hand|.* woke where her pod lay|.*'s pod · it goes home|Night passed|Fruit is back|A quiet turn)/;

const [file, ...replays] = process.argv.slice(2);
const here = (rel) => new URL(rel, import.meta.url).pathname;
const { place, walk } = start_place(file);
const { cw, everyone } = start_creatures(place, file);

let failed = 0;
for (const path of replays) {
  const doc = json(path);
  const lv = level_make(place, walk.blocked);
  lv.cw = cw;
  cw.field_n = 0;
  cw.field.length = 0;
  cw.loika_n = 0;   // the replay's place holds only the Loikas it names (the reference put the others out of the place)
  for (const id of everyone) if (doc.loikas.includes(id)) { cw.loika_id[cw.loika_n] = id; cw.loika_n += 1; }
  const g = start_game(doc);
  if (doc.end) g.exp_n = doc.end.pre_bay + 1;   // the walk is the expedition after the crates already sealed: a pod says on which one it was taken
  if (doc.end) game_set_cell(g, doc.cell, doc.cell);   // the end replays hold their pods in the place it is set out from
  const st = status_new();
  start_walk(g, doc, lv);
  spawn_enter(g, lv);
  feed_name_sight(g, START_NAMES);
  const say = (what, i, key, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`press ${i + 1} (${key}) ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  const index = (id) => { for (let i = 0; i < game_here(g).cr_n; i++) if (game_here(g).cr_id[i] === id) return i; return -1; };
  const named = () => {
    const out = [];
    for (let id = 0; id < g.night.named.length; id++) if (night_is_routine(g.night, id)) out.push(String(id));
    return out;
  };
  const fed = () => { const out = []; for (let k = 0; k < g.night.fed_n; k++) out.push(String(g.night.fed_id[k])); return out.sort((a, b) => a - b); };
  const ground = () => { const out = []; for (let i = 0; i < game_here(g).pod.count; i++) out.push({ x: game_here(g).pod.x[i], y: game_here(g).pod.y[i], how: game_here(g).pod.how[i] === HOW_NIGHT ? 'night' : 'other', loika: game_here(g).pod.loika[i], bx: game_here(g).pod.loika[i] >= 0 ? game_here(g).pod.bx[i] : -1, by: game_here(g).pod.loika[i] >= 0 ? game_here(g).pod.by[i] : -1 }); return out; };
  const cargo = () => { const out = []; for (let i = 0; i < g.hold.pod_n; i++) out.push({ how: g.hold.pod_how[i] === HOW_NIGHT ? 'night' : 'other', loika: g.hold.pod_loika[i], bx: g.hold.pod_loika[i] >= 0 ? g.hold.pod_bx[i] : -1, by: g.hold.pod_loika[i] >= 0 ? g.hold.pod_by[i] : -1 }); return out; };
  const tally = { tile: 0, light: 0, days: 0, carry: 0, named: 0, fed: 0, pods: 0, cargo: 0, check: 0, who: 0, slept: 0, where: 0, where_all: 0, message: 0, message_n: 0, skipped: 0, busy: 0, closed: 0, woke: 0, took: 0, feeds: 0 };
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (!eq(named(), doc.start.named)) say('named at the start', -1, 'start', doc.start.named, named());
  let played = 0;
  let days = 0;
  doc.steps.some((s, n) => {
    // issue 202: a pod of hers opens at the start of morning, the reference's at first light, so after the press that turns the day with
    // her pod on the ground the two games part: the reference's replay goes on with her awake and walking
    if (s.days > days && ground().some((pod) => pod.how === 'night')) {
      console.log(`${path}: stopped at press ${n + 1}, the turn: her pod opens at the start of morning (docs/differences.md, issue 202)`);
      return true;
    }
    days = s.days;
    played += 1;
    const before_pods = ground().length;
    const before_cargo = cargo().length;
    const before_fed = g.night.fed_n;
    press_named(g, lv, keys_action(KEYS[s.key]));   // the sleep habit plays on its own (rules/habit.mjs): it holds her still while it lasts, and the close comes after the creatures' turn (rewrite-night-order-1)
    // issue 202 (docs/differences.md): feeding tells her bed and her pod lies there; the reference has no bed, her pod lies where she stands
    g.her.keep_k.fill(0);
    const why =s.why === 'open' ? WHY_OPEN : s.why.startsWith('blocked') ? WHY_BLOCKED : s.why === 'rim' ? WHY_RIM : -1;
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
    // the fed line names her bed (issue 202); the reference's says her pod
    const msg = lines_message(st, START_LAND).replace(/Tonight she sleeps (?:on|in|at) (?!her pod)[^.]*\./, 'Tonight she sleeps in her pod, if she is left in peace.');
    const dusk = (DUSK_FED[path.split('/').pop()] || []).includes(n + 1);   // the dusk line after a feeding at this press (DUSK_FED)
    const want_msg = dusk ? dusk_own(s.msg, n + 1, path) : s.msg;
    if (MODELLED.test(s.msg)) { tally.message_n += 1; if (msg === want_msg) tally.message += 1; else say('message', n, s.key, want_msg, msg); }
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
      // (the recording has its trees and tufts taken out of the place, so a step the rewrite's place makes heard may not be heard there: a Loika that took a state here is stood as the reference has her)
      const took = game_here(g).cr_st[i] !== ST_IDLE || game_here(g).cr_ease[i] !== 0;
      // a Loika he fed keeps her bed from the afternoon (docs/differences.md), the reference walks her routine: she is stood as it has her
      const rt_part = creatures_rt_part(g.spent, 1);   // the dusk's last light is RT_DUSK2: there the two games have the same routine
      const bedded = night_fed_of(g.night, c.id) === 1 && (rt_part === RT_AFTERNOON || rt_part === RT_DUSK);
      if (game_here(g).cr_x[i] === c.x && game_here(g).cr_y[i] === c.y) tally.where += 1; else if (!c.hb && c.st !== 'hab' && !took && !bedded) say('where ' + c.id + ' stands', n, s.key, [c.x, c.y, c.st], [game_here(g).cr_x[i], game_here(g).cr_y[i]]);
      game_cr_move(g, i, c.x, c.y, 0);
      game_cr_face(g, i, c.face);
      game_cr_held(g, i, 0);
      if (c.st === 'idle') {   // she is idle on the reference: so is the rewrite's, whatever she heard
        game_cr_state(g, i, ST_IDLE, 0);
        game_cr_goes(g, i, 0);
        game_cr_flight(g, i, NO_FLIGHT);
        game_cr_ease_set(g, i, c.ease, 0);
      }
    }
    tally.busy += busy;
    if (ground().length > before_pods && g.night.fed_n === before_fed && s.pods.length) tally.closed += 1;
    if (cargo().length > before_cargo) tally.took += 1;
    if (g.night.fed_n > before_fed) tally.feeds += 1;
    if (ground().length < before_pods && cargo().length === before_cargo) tally.woke += 1;
  });
  if (doc.end) {   // step 7: the walk ends where it began, by the page's own menu: the hold as the reference had it, then what End does with it
    const w = world_new(realm_load(realm_json_bytes(json(here('../baked/realm.json')))).realm);
    world_add(w, doc.cell, lv);
    game_set_out(g, doc.cell, 2);   // the first tier's range
    named_fill_start(g, w.realm);   // the set-out's reach, which the end counts
    game_set_cell(g, doc.cell, doc.cell);
    game_set_phase(g, PHASE_PLACE);
    game_set_entered(g, doc.cell);
    game_set_exp_in(g, doc.cell);   // the recorded walk had entered the place (the reference's ex.entered)
    bay_fill(g, doc.end.pre_bay);
    for (let k = 0; k < 3; k++) hold_set_mat(g.hold, k, g.hold.mat[k] + [doc.end.inject.e, doc.end.inject.d, doc.end.inject.s][k]);
    const counts = { ok: 0, all: 0 };
    check_end(doc.end, g, w, (what, want, got) => { counts.all += 1; if (eq(want, got)) counts.ok += 1; else say('the end: ' + what, -1, 'end', want, got); });
    console.log(`${path}: the end of the walk: ${counts.ok} of ${counts.all} compared with the reference`);
  }
  const n = played;
  const ok = tally.tile === n && tally.light === n && tally.days === n && tally.carry === n && tally.named === n && tally.fed === n && tally.pods === n && tally.cargo === n && tally.check === n && tally.who === n && tally.slept === n && failed === 0;
  console.log(`${path}: ${doc.presses} presses: pawn tile ${tally.tile}, light ${tally.light}, days ${tally.days}, fruit in the hand ${tally.carry}, named ${tally.named}, fed ${tally.fed}, pods on the ground ${tally.pods}, in the case ${tally.cargo}, check button ${tally.check}, who is in the place ${tally.who}, who sleeps ${tally.slept} of ${n}; `
    + `where each stands ${tally.where} of ${tally.where_all} (${tally.busy} presses with a habit playing, a later step's); this step's lines ${tally.message} of ${tally.message_n}, the reference's other lines not made here ${tally.skipped}; fed ${tally.feeds}, pods closed ${tally.closed}, taken up ${tally.took}, opened ${tally.woke}${ok ? '  ALL' : ''}`);
}
process.exit(failed);
