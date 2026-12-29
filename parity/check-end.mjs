// What the end of an expedition leaves, compared with the reference's recording (record_end of ref-end.mjs): whether End works from where he stands (and, away from the start, the words it says), what End will do
// with the hold and the words of its preview, what the tally counts and how it counts up through the two seconds, and after the end the expedition's number, the report, the crate sealed into the Bay with what is
// in it (and whose pod), the hold left, the pod set down when the Bay is full, who went home, and the words of the sealed screen. Used by check-core-7.mjs (a walk) and check-core-6.mjs (a night).
import { end_far, end_run } from '../src/rules/end.mjs';
import { expedition_status } from '../src/rules/expedition.mjs';
import { status_new } from '../src/rules/status.mjs';
import { game_new } from '../src/state/game.mjs';
import { hold_set_mat, end_sleeper, end_can_send, end_branch, end_seals, end_tally, end_tally_shown } from '../src/state/hold.mjs';
import { bay_seal } from '../src/state/bay.mjs';
import { crate_of_reference, crate_of_rewrite } from './crate-whole.mjs';
import { lines_message } from '../src/ui/lines.mjs';
import { end_lines_preview, end_lines_outcome, end_lines_crate_has, end_lines_crate_name, end_lines_crate_when } from '../src/ui/end-lines.mjs';
import { HOW_GROUND } from '../src/data/hold.mjs';
import { HOW_NIGHT, NO_LOIKA, ID_MAX } from '../src/data/night.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';
import { TALLY_N, PHASE_SEALED, END_NOTHING, END_EMPTY, END_FULL, END_NIGHT, END_SEAL, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY } from '../src/data/end.mjs';
import { loika_name } from '../src/data/loika-names.mjs';
import { WORD_GROUND } from '../src/data/hold-words.mjs';

// The crates the reference had sealed before this walk (1 to N, each k Energy and 1 Essence), in the rewrite's Bay.
export function bay_fill(g, n) {
  const g2 = game_new();
  for (let k = 1; k <= n; k++) {
    hold_set_mat(g2.hold, 0, k);
    hold_set_mat(g2.hold, 1, 0);
    hold_set_mat(g2.hold, 2, 1);
    bay_seal(g.bay, g2.hold, g2.trip, { num: k, day_end: 0, explored: 0, of: 0 });
  }
  g.exp_n = n + 1;
}


const BRANCH = { nothing: END_NOTHING, empty: END_EMPTY, full: END_FULL, night: END_NIGHT, seal: END_SEAL };

// A pod as the reference's record has it: the ground's word, how it came, and whose it is (a Loika's id as a string, and her name).
function pod_of(ground, how, loika) {
  return { g: WORD_GROUND[ground], how: how === HOW_GROUND ? 'ground' : how === HOW_NIGHT ? 'night' : 'slab', loika: loika === NO_LOIKA ? null : String(loika)};
}

// e: the reference's record (doc.end); g, w: the rewrite's game and world, with the hold as it was when the reference's end began; check(what, want, got): counts one comparison.
export function check_end(e, g, w, check) {
  const st = status_new();
  check('can', e.can, end_can_send(g) === 1);
  if (!e.can) {
    end_far(g);
    expedition_status(st, g, w);
    check('far', e.far, lines_message(st, ''));
  } else {
    const lines = [];
    check('branch', [BRANCH[e.branch], e.seals === 1 || e.seals === true], [end_branch(g), end_seals(g) === 1]);
    end_lines_preview(end_branch(g), { pods: g.hold.pod_n }, g.bay.count, end_sleeper(g.hold) >= 0 ? loika_name(g.night.name_no, g.hold.pod_loika[end_sleeper(g.hold)]) : '', lines);
    check('preview', e.preview, lines);
    const tot = new Int16Array(TALLY_N);
    end_tally(g, tot);
    // her page when she is named and her bed seen (the habit's pageBed, rewrite-finish-resid-1) are modelled; the parts of day she was noted at are the prints': the tally's pages are compared as the reference's count of the met and bed entries
    const modelled_pages = e.pages ? e.pages.filter((k) => k.endsWith(':met') || k.endsWith(':bed')).length : e.tally[2];
    check('tally', [e.tally[0], e.tally[1], modelled_pages], Array.from(tot));
    const shown = new Int16Array(TALLY_N);
    const ref_tot = Int16Array.from(e.tally);
    for (const [ms, want] of e.shown) { end_tally_shown(ref_tot, ms, shown); check('count_up', want, Array.from(shown)); }   // the count-up on the reference's own totals
    end_run(g, w);
    check('screen', e.after_phase === 'sealed', g.phase === PHASE_SEALED);
    check('expn', e.exp_n, g.exp_n);
    const r = e.report;
    const kind = r.waited ? REP_WAITED : r.kept ? REP_KEPT : r.empty ? REP_EMPTY : REP_SEALED;
    check('report', { kind, n: r.n, days: r.days, places: r.places, yield: r.yield ? [r.yield.tier, kind === REP_SEALED ? e.bay_whole[e.bay_whole.length - 1].d : e.hold.d, r.yield.moments] : null },   // the old tally's Data left out the crate's own (loop-fix-datatally-1); the card says what the crate carries
      { kind: g.report.kind, n: g.report.number, days: g.report.days, places: g.report.places, yield: g.report.places > 0 && g.report.kind !== REP_WAITED ? [g.report.tier, g.report.data, g.report.acts] : null });
    check('bay', e.bay.length, g.bay.count);
    for (let at = 0; at < e.bay.length; at++) check('crate', crate_of_reference(e.bay_whole[at]), crate_of_rewrite(g, at));   // the whole crate: every field the Station reads (parity/crate-whole.mjs)
    const held = Array.from({ length: g.hold.pod_n }, (_, i) => { const q = pod_of(g.hold.pod_ground[i], g.hold.pod_how[i], g.hold.pod_loika[i]); return { g: q.g, how: q.how, loika: q.loika }; });
    check('hold', { ...e.hold, pods: e.hold.pods.map((q) => ({ g: q.g, how: q.how, loika: q.loika })) }, { e: g.hold.mat[0], d: g.hold.mat[1], s: g.hold.mat[2], pods: held, samples: g.hold.sample_n });
    if (e.ground) {   // the sleeper set down when the Bay is full, and who went home in a crate
      const lying = [];
      for (let s = 0; s < MAP_CELLS; s++) for (let i = 0; i < g.place[s].pod.count; i++) if (g.place[s].pod.loika[i] !== NO_LOIKA) lying.push(String(g.place[s].pod.loika[i]));
      check('ground', e.ground.map((q) => q.loika), lying);
      const home = [];
      for (let id = 0; id < ID_MAX; id++) if (g.night.home[id]) home.push(String(id));
      check('home', e.home, home);
    }
    const out = { head: '', gave: '', lines: [] };
    end_lines_outcome(g.report, g.report.pods, out, g.strike);
    check('words', true, out.head !== '' && out.gave !== '');
    for (let at = 0; at < g.bay.count; at++) {   // the Case's words for a crate: named and dated by its number, what it holds from the pods first
      check('words', ['Crate ' + e.bay[at].n, 'sealed · day ' + e.bay[at].n], [end_lines_crate_name(g.bay, at), end_lines_crate_when(g.bay, at)]);
      end_lines_crate_has(g.bay, at);
    }
  }
}
