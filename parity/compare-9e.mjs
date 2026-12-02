// The comparison of step 9e (section 6 of the step-9 brief): the reference's recording (parity/record-ref-9e.mjs) against what the rewrite's page left (parity/play-9e.mjs gathers it). One line of the walkthrough
// is one or more comparisons; each is { line, what, ok, ref, rew }. The Station's part is compared after the dock and after the crates open, with real times and the ids left out (parity/dock-facts.mjs).
import { crate_of_reference, crate_of_rewrite } from './crate-whole.mjs';
import { cargo_of_game, companion_of_game, scrub, diff } from './dock-facts.mjs';
import { loika_name } from '../src/data/loika-names.mjs';
import { REP_SEALED } from '../src/data/end.mjs';
import { MSG_STATION_HAS } from '../src/data/codes.mjs';
import { MAP_CELLS } from '../src/data/expedition.mjs';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const names = (ids) => ids.map((id) => loika_name(id));

function entered_of(g) {
  let n = 0;
  for (let c = 0; c < MAP_CELLS; c++) if (g.place[c].entered) n += 1;
  return n;
}

// the Station's fields line 7 and 8 name, from a part of the save
const pick7 = (st) => ({ dockN: st.dockN, probe: st.probe, bayHeld: st.bayHeld });
const pick8 = (st) => ({ accepted: st.accepted, tray: st.tray, samples: st.samples, metIds: st.metIds, e: st.e, d: st.d, s: st.s, turn: st.turn });

export function compare_lines(doc, facts) {
  const out = [];
  const add = (line, what, ref, rew) => out.push({ line, what, ok: same(ref, rew), ref, rew });
  const L = doc.lines, F = facts;
  if (F[1]?.game) add(1, 'the pod in the hold: id, ground, how, gs, cell, day', L[1].cargo, cargo_of_game(F[1].game));
  if (F[2]) { add(2, 'fed today: who', L[2].fed, F[2].look.fed.map(String)); add(2, 'fed: no Data for it', L[2].data, F[2].look.hold[1]); }
  if (F[3]?.game) add(3, 'her pod in the case with her id, name and bed', L[3].cargo, cargo_of_game(F[3].game));
  if (F[4]) add(4, 'her page: named, fed today, in the case', { named: L[4].named, fed: L[4].fed, in_case: L[4].in_case }, { named: F[4].look.named.map(String), fed: F[4].look.fed.map(String).includes(String(doc.loika)), in_case: names(F[4].look.case_hers) });
  if (F[5]?.game && F[6]?.game) {
    const crate = crate_of_rewrite(F[6].game, 0);
    add(5, 'the reach: places walked, explored and reach counts (the counts are the crate\'s)', { entered: L[5].entered, found: L[5].found, total: L[5].total }, { entered: entered_of(F[5].game), found: crate.explored, total: crate.of });
  }
  if (F[6]?.game) {
    add(6, 'the crate in the Bay, whole (every field of table 2.1)', crate_of_reference(L[6].bay_whole[0]), crate_of_rewrite(F[6].game, 0));
    add(6, 'the expedition\'s number moves on', L[6].exp_n, F[6].look.exp_n);
    add(6, 'the report says sealed', true, F[6].look.report === REP_SEALED && F[6].look.bay === L[6].bay_whole.length);
  }
  if (F[7]?.station) {
    const ids = [L[7].st.wid, F[7].station.st.wid];
    add(7, 'the Companion docked, the Bay emptied, the Station\'s count taken', { docked: true, bay: L[7].bay_left, dock_seen: L[7].dock_seen }, { docked: F[7].look.seated === 1, bay: F[7].look.bay, dock_seen: F[7].look.dock_seen });
    add(7, 'the Station\'s part after the dock: dockN, probe, bayHeld', scrub(pick7(L[7].st), ids), scrub(pick7(F[7].station.st), ids));
    add(7, 'the whole of the Station\'s part after the dock', scrub(L[7].st, ids), scrub(F[7].station.st, ids));
  }
  if (F[8]?.station) {
    const ids = [L[8].st.wid, F[8].station.st.wid];
    add(8, 'the Station\'s part after opening: accepted, tray, samples, metIds, supplies, turn', scrub(pick8(L[8].st), ids), scrub(pick8(F[8].station.st), ids));
    add(8, 'the whole of the Station\'s part after opening', scrub(L[8].st, ids), scrub(F[8].station.st, ids));
    add(8, 'the Companion\'s Bay is empty and its line is "The Station has them"', { bay: 0, has: true }, { bay: F[8].look.bay, has: F[8].look.msg === MSG_STATION_HAS });
  }
  for (const n of [10, 11]) if (F[n]?.game) hatch_lines(out, n, L[n], F[n], F.hatch_made, L[10].made);
  if (F[9]) add(9, 'lifted, Expedition 2, the Probe as the Station mended it', { docked: false, exp_n: 2, shield: L[9].shield }, { docked: F[9].look.seated === 1, exp_n: F[9].look.exp_n, shield: F[9].look.exp_shield });
  return out;
}

// The second replay: after the Station hatched the slab pod and asked to take her along (line 10), and after the Companion was lifted and docked again (line 11). The Station names the mibi itself (its own draw),
// so the name is compared with the Station's own on each side; everything else crosses and is compared between the two: who, the kind, the birth, who is with him and the numbers taken.
function hatch_lines(out, n, ref, rew, rew_made, ref_made) {
  const rc = companion_of_game(rew.game), qc = ref.companion;
  const without_name = (c) => ({ mibis: c.mibis.map((m) => ({ id: m.id, sp: m.sp, born: m.born })), carried: c.carried, dock_seen: c.dock_seen, carry_seen: c.carry_seen });
  const rowed = (c, made) => ({ one: c.mibis.length === 1, named: c.mibis.length === 1 && c.mibis[0].name === made.name, with_her: c.carried.length === 1 && c.carried[0] === made.id });
  const add = (what, a, b) => out.push({ line: n, what, ok: same(a, b), ref: a, rew: b });
  add('the mibi arrived once, is in the Companion\'s record with the Station\'s name, and she is with him (each side against its own Station)', rowed(qc, ref_made), rowed(rc, rew_made));
  add('the mibi\'s id, kind, birth, who is with him, the counts of the dock and of the requests taken', without_name(qc), without_name(rc));
  if (n === 11) add('the second dock: the Station\'s count', ref.station_dock_n, rew.station.st.dockN);
}

// every path where the two whole Station parts differ, for the report (a line's `ok` false)
export function whole_diffs(result) {
  return diff(result.ref, result.rew);
}
