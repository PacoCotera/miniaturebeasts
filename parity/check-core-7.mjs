// Plays a step 7 replay (record-ref-7.mjs) on the rewrite's own core (store, state, rules, the words of ui/; no LVGL, no browser) and compares it with the reference: that each walking press ends on the same
// screen and cell, then at the end: whether End works from where he stands (and, away from the start, the words it says), what End will do with the hold and the words of its preview, what the tally counts and
// how it counts up through the two seconds, and after the end the expedition's number, the report (days, places walked, the tier, the yield), the crate sealed into the Bay with what is in it, the hold left and the screen.
// usage: node parity/check-core-7.mjs <replay.json> [more replays]      exit code 1 on the first difference (ALL=1 lists every one)
import { game_set_cursor } from '../src/state/game.mjs';
import { hold_set_mat, hold_sample_put } from '../src/state/hold.mjs';
import { hold_sample_id } from '../src/rules/hold.mjs';
import { expedition_start, expedition_press } from '../src/rules/expedition.mjs';
import { check_end, bay_fill } from './check-end.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../src/input/keys.mjs';
import { PHASE_MAP, PHASE_PLACE } from '../src/data/expedition.mjs';
import { PART_FROM } from '../src/data/day.mjs';
import { ITEM_WHISKER } from '../src/data/hold.mjs';
import { json, start_game, start_world } from './start.mjs';

const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const pin = () => PART_FROM[1] + 1;   // the recorder puts the day back to the start of the morning before each press
let failed = 0;
for (const path of process.argv.slice(2)) {
  const doc = json(path);
  const w = start_world(doc.chain);
  const g = start_game(doc);
  const tally = { ground: 0, home: 0, walk: 0, can: 0, far: 0, branch: 0, preview: 0, tally: 0, count_up: 0, expn: 0, report: 0, crate: 0, bay: 0, hold: 0, screen: 0, words: 0 };
  const total = { ground: 0, home: 0, walk: 0, can: 0, far: 0, branch: 0, preview: 0, tally: 0, count_up: 0, expn: 0, report: 0, crate: 0, bay: 0, hold: 0, screen: 0, words: 0 };
  const said = (what, want, got) => { if (failed === 0 || process.env.ALL) { failed = 1; console.error(`${path}: ${what}: reference ${JSON.stringify(want)}; rewrite ${JSON.stringify(got)}`); } };
  const check = (what, want, got) => { total[what] += 1; if (JSON.stringify(want) === JSON.stringify(got)) tally[what] += 1; else said(what, want, got); };
  expedition_start(g, w);
  bay_fill(g, doc.options.bay || 0);
  game_set_cursor(g, doc.start);
  g.spent = pin();
  expedition_press(g, w, keys_action(KEY_CONFIRM));
  doc.steps.forEach((s, i) => {
    g.spent = pin();
    expedition_press(g, w, keys_action(KEYS[s.key]));
    check('walk', [s.phase === 'map' ? PHASE_MAP : PHASE_PLACE, s.pos], [g.phase, g.cell]);
  });
  hold_set_mat(g.hold, 0, g.hold.mat[0] + doc.inject.e);
  hold_set_mat(g.hold, 1, g.hold.mat[1] + doc.inject.d);
  hold_set_mat(g.hold, 2, g.hold.mat[2] + doc.inject.s);
  for (let i = 0; i < doc.inject.samples; i++) hold_sample_put(g.hold, ITEM_WHISKER, 1, hold_sample_id(g.trip.seed, 1, ITEM_WHISKER));   // Loika 1's whisker, the calm habit's, as the recorder put it in the reference's hold
  check_end(doc.end, g, w, check);
  if (doc.end2) {   // a second expedition from the same start, in the same morning, ended at once: the crate says it was the day's second end
    expedition_start(g, w);
    game_set_cursor(g, doc.start);
    g.spent = pin();
    expedition_press(g, w, keys_action(KEY_CONFIRM));
    if (doc.end2.from === 'patch') expedition_press(g, w, keys_action(KEY_CONFIRM));   // the recorded end was made in the place: the walk went in (the reference's ex.entered is made new by the set-out)
    hold_set_mat(g.hold, 0, g.hold.mat[0] + doc.end2.inject.e);
    check_end(doc.end2, g, w, check);
  }
  const all = Object.keys(total).every((k) => tally[k] === total[k]);
  console.log(`${path}: ` + Object.keys(total).filter((k) => total[k] > 0).map((k) => `${k} ${tally[k]} of ${total[k]}`).join(', ') + (all ? '  ALL' : ''));
}
process.exit(failed);
