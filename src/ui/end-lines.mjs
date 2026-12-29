// The words of the end of an expedition, composed from the numbers the rules leave: what End will do (the Case's panel), the way back to
// the start, what the sealed screen says of the walk, what a crate holds. Pure: strings in, strings out, no LVGL call, so the parity check
// reads the same words the screens show. The forms are the reference's (sealPreview, sealedWords, drawSealed, caseThing, SEND_TXT.hint);
// the words are data/end-words.mjs's.
import {
  END_NOTHING, END_EMPTY, END_FULL, END_BREAK, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY, REP_BREAK, REP_BREAK_WAITED
} from '../data/end.mjs';
import { BAY } from '../data/cargo.mjs';
import { MAT_E, MAT_D, MAT_S } from '../data/hold.mjs';
import {
  WORD_FAR, WORD_START, WORD_ABOUT, WORD_CELL_ONE, WORD_CELL_MANY, WORD_WAYS, WORD_WAITS, WORD_FULL_BAY, WORD_SEALS, WORD_SEALS_TAIL,
  WORD_MENDS_SHIELD, WORD_SLEEP_SEALS, WORD_SLEEP_TAIL, WORD_SLEEP_BAY_FULL, WORD_THE_SUPPLIES, WORD_PLUS, WORD_AND, WORD_SUPPLIES,
  WORD_POD_ONE, WORD_POD_MANY, WORD_NUM_SMALL, WORD_TALLY_ONE, WORD_TALLY_MANY, WORD_ENDED, WORD_DAYS, WORD_PLACES, WORD_SEALED,
  WORD_EXPEDITION, WORD_DAYS_UNKNOWN, WORD_HOME_AGAIN, WORD_AT_STATION,
  WORD_NOTHING_EXPLORED, WORD_WORLD_WAITS, WORD_BAY_FULL, WORD_EMPTY_CRATE, WORD_BROKE, WORD_BROKE_PODS, WORD_BROKE_EMPTY, WORD_BROKE_LOST,
  WORD_BROKE_MENDS, WORD_YIELD, WORD_TIER, WORD_CRATES_SEALED, WORD_STATION_TAKES, WORD_CRATE_NAME, WORD_CRATE_WHEN, WORD_CRATE_HAS,
  WORD_CASSETTES, WORD_SATCHEL,
  WORD_MEANWHILE, WORD_WORLD_TURN,
} from '../data/end-words.mjs';

// "Start · north" in a place, "Start · about 3 cells" on the reach view (way 0): where the flag lies.
export function end_lines_hint(way, cells) {
  if (way > 0) return WORD_START + ' · ' + WORD_WAYS[way];
  return WORD_START + WORD_ABOUT + cells + (cells === 1 ? WORD_CELL_ONE : WORD_CELL_MANY);
}

// The message box when End is pressed away from the start.
export function end_lines_far(st) {
  return WORD_FAR + end_lines_hint(st.msg_a, st.msg_b);
}

// What a hold seals, in words: "two pods + supplies", or `alone` when no pod is in it. Every crate carries the walk's Data, so
// the pods-only form is never shown.
export function end_lines_hold(pods, join, alone) {
  if (pods === 0) return alone;
  return WORD_NUM_SMALL[pods] + (pods === 1 ? WORD_POD_ONE : WORD_POD_MANY) + join + WORD_SUPPLIES;
}

// "1 cassette", "3 cassettes": the cassettes a crate holds.
export function end_lines_cassettes(count) {
  return plural(count, WORD_CASSETTES);
}

// What a crate seals, in words: the pods and supplies, then the cassettes that ride with them ("one pod + the supplies + 2 cassettes",
// "2 cassettes" when nothing else rides). supplies: 1 when any of the hold's three supplies rides; a crate of pods always carries the
// walk's Data, so its supplies are named whatever the count.
function end_lines_seals_what(pods, cass, supplies, supplies_word) {
  let text = '';
  if (pods > 0) text = end_lines_hold(pods, WORD_PLUS, supplies_word);
  else if (supplies > 0 || cass === 0) text = supplies_word;
  if (cass > 0) text += (text === '' ? '' : WORD_PLUS) + end_lines_cassettes(cass);
  return text;
}

// What End will do, in the Case's panel (the reference's sealPreview): up to two lines. hold: { pods: the pods in the case, cass: the
// cassettes in the satchel, supplies: 1 when any supply is in the case }, bay_n: the crates in the Bay, sleeper: the name of the Loika
// asleep in the case ('' when none).
export function end_lines_preview(branch, hold, bay_n, sleeper, out) {
  const { pods, cass = 0, supplies = 0 } = hold;
  out.length = 0;
  if (branch === END_NOTHING) { out.push(WORD_WAITS[0], WORD_WAITS[1]); return; }
  if (branch === END_FULL) {
    if (sleeper !== '') out.push(WORD_SLEEP_BAY_FULL[0] + sleeper + WORD_SLEEP_BAY_FULL[1]);
    else out.push(WORD_FULL_BAY[0], WORD_FULL_BAY[1]);
    return;
  }
  if (branch === END_EMPTY || branch === END_BREAK) return;
  const crate = WORD_SEALS[1] + (bay_n + 1) + WORD_SEALS[2] + BAY;
  if (sleeper !== '') {
    const rest = end_lines_seals_what(pods - 1, cass, 1, WORD_SUPPLIES);
    out.push(WORD_SLEEP_SEALS[0] + sleeper + WORD_SLEEP_SEALS[1] + rest + crate, WORD_SLEEP_TAIL);
  } else out.push(WORD_SEALS[0] + end_lines_seals_what(pods, cass, supplies, WORD_THE_SUPPLIES) + crate, WORD_SEALS_TAIL);
}

// The preview's line when the expedition has lost a plate, after the lines of what End does (the reference's
// sealPreview, last line; an End that waits says nothing of it).
export function end_lines_mend(branch, out) {
  if (branch !== END_NOTHING) out.push(WORD_MENDS_SHIELD);
}

// The tally's word for a count: one pod, two pods.
export function end_lines_tally_word(i, count) {
  return count === 1 ? WORD_TALLY_ONE[i] : WORD_TALLY_MANY[i];
}

// The sealed screen's top bar: "Expedition 1 ended".
export function end_lines_title(number) {
  return WORD_ENDED[0] + number + WORD_ENDED[1];
}

function plural(count, words) {
  return count + (count === 1 ? words[0] : words[1]);
}

// "2 days · 3 places walked": what the days gave (a part that is none is left out).
export function end_lines_gave(rep) {
  let text = '';
  text = rep.days > 0 ? plural(rep.days, WORD_DAYS) : WORD_DAYS_UNKNOWN;
  if (rep.places > 0) text += (text === '' ? '' : ' · ') + plural(rep.places, WORD_PLACES);
  return text;
}

// "+0 Data · starter place · 0 creature acts".
function end_lines_yield(rep) {
  return WORD_YIELD[0] + rep.data + WORD_YIELD[1] + WORD_TIER[rep.tier] + WORD_YIELD[2] + rep.acts + WORD_YIELD[3] +
    (rep.acts === 1 ? '' : 's');
}

// "3 cassettes ride in the satchel.": the cassettes that come home outside a crate, named so the card never says nothing came.
function end_lines_satchel(count) {
  return end_lines_cassettes(count) + WORD_SATCHEL[count === 1 ? 0 : 1];
}

// The break's card (:7375-7378): "The Probe broke", how many pods lie where it broke or that the hold was empty, what was lost
// ("Lost: 3 Energy, 2 Essence", or "Lost: nothing"), and that docking mends it. `strike` is the strike
// record, which still holds what going dark cost. out.lines gets the three lines.
function end_lines_break(strike, out, satchel) {
  out.head = WORD_BROKE;
  const pod_count = strike.dark_pods;
  if (pod_count > 0) {
    const num = WORD_NUM_SMALL[pod_count];
    out.lines.push(num.charAt(0).toUpperCase() + num.slice(1) + (pod_count === 1 ? WORD_BROKE_PODS[0] : WORD_BROKE_PODS[1]));
    if (satchel > 0) out.lines.push(end_lines_satchel(satchel));
  } else out.lines.push(satchel > 0 ? end_lines_satchel(satchel) : WORD_BROKE_EMPTY);
  let lost = '';
  for (let k = 0; k < 3; k++) {
    if (strike.dark_mat[k] > 0) lost += (lost === '' ? '' : WORD_BROKE_LOST[1]) + strike.dark_mat[k] + WORD_CRATE_HAS[2 + k];
  }
  out.lines.push(WORD_BROKE_LOST[0] + (lost === '' ? WORD_BROKE_LOST[2] : lost), WORD_BROKE_MENDS);
}

// What the sealed crate held, as the card says it, on up to two lines: the pods and supplies, and on a line of their own the cassettes that
// ride with them (a crate of cassettes alone says only them). supplies: 1 when any of the crate's three supplies is in it.
function end_lines_sealed_has(rep, pods, supplies) {
  const cass = rep.cass | 0;
  if (cass === 0) return [end_lines_hold(pods, WORD_AND, WORD_SUPPLIES)];
  if (pods === 0 && supplies === 0) return [end_lines_cassettes(cass)];
  return [end_lines_hold(pods, WORD_AND, WORD_SUPPLIES), WORD_PLUS.trim() + ' ' + end_lines_cassettes(cass)];
}

// The card of a crate sealed: "Sealed", what it holds (the cassettes on a line of their own when pods or supplies ride too), the yield.
function end_lines_sealed(rep, pods, supplies, out) {
  out.head = WORD_SEALED;
  const has = end_lines_sealed_has(rep, pods, supplies);
  out.lines.push(WORD_EXPEDITION + rep.number + ' · ' + has[0]);
  if (has.length > 1) out.lines.push(has[1]);
  if (rep.places > 0) out.lines.push(end_lines_yield(rep));
}

// The card of a full Bay: the finds stay in the hold, a break would lose the finds, the cassettes ride in the satchel.
function end_lines_kept(rep, satchel, out) {
  out.head = WORD_BAY_FULL[0];
  out.lines.push(WORD_BAY_FULL[1]);
  if (rep.places > 0) out.lines.push(end_lines_yield(rep));
  out.lines.push(WORD_BAY_FULL[2]);
  if (satchel > 0) out.lines.push(end_lines_satchel(satchel));
}

// The sealed screen's outcome block: the headline and its lines (reference's drawSealed). out: { head, lines: [] }. Returns
// nothing. pods: the pods in the sealed crate (0 when none). strike: the strike record (the break's cost). extra: { supplies: 1 when any
// of the sealed crate's three supplies is in it, satchel: the cassettes that ride outside any crate (a break or a full Bay) }.
export function end_lines_outcome(rep, pods, out, strike, extra = {}) {
  const { supplies = 0, satchel = 0 } = extra;
  out.lines.length = 0;
  out.head = '';
  out.gave = end_lines_gave(rep);
  if (rep.kind === REP_BREAK || rep.kind === REP_BREAK_WAITED) {
    out.gave = '';   // the card of a break has no "You ended the expedition" and no days given: those belong to a sent end
    end_lines_break(strike, out, satchel);
  } else if (rep.kind === REP_WAITED) {
    out.head = WORD_NOTHING_EXPLORED;
    out.lines.push(WORD_WORLD_WAITS[0], WORD_WORLD_WAITS[1]);
  } else if (rep.kind === REP_SEALED) end_lines_sealed(rep, pods, supplies, out);
  else if (rep.kind === REP_KEPT) end_lines_kept(rep, satchel, out);
  else if (rep.kind === REP_EMPTY) {
    out.head = WORD_EMPTY_CRATE;
  }
}

// True when the sealed screen says the crate is at the Station: the Companion sits docked, the Station has taken its crates (the Bay is
// empty) and the last report is of a walk that sealed a crate. An empty walk seals none: its screen stays as it is.
export function end_lines_home(game) {
  return game.dock.seated !== 0 && game.bay.count === 0 && game.report.kind === REP_SEALED;
}

// That screen's block: "Home again", "Your crate is at the Station.", and the trip from the report alone: "Expedition 3 · 2 pods"
// (no trip line when the report holds no pod: the record does not know of finds or supplies).
export function end_lines_home_outcome(rep, out) {
  out.head = WORD_HOME_AGAIN;
  out.lines.length = 0;
  out.lines.push(WORD_AT_STATION);
  if (rep.pods > 0) out.lines.push(WORD_EXPEDITION + rep.number + ' · ' + plural(rep.pods, [WORD_POD_ONE, WORD_POD_MANY]));
  else if ((rep.cass | 0) > 0) out.lines.push(WORD_EXPEDITION + rep.number + ' · ' + end_lines_cassettes(rep.cass));
}

// Under the crates: "2 crates sealed · dock to transfer", then what the Station does.
export function end_lines_bay(bay_n) {
  return bay_n + (bay_n === 1 ? WORD_CRATES_SEALED[0] : WORD_CRATES_SEALED[1]) + WORD_CRATES_SEALED[2];
}

export function end_lines_station() {
  return WORD_STATION_TAKES;
}

// What a crate holds, as the Case's label says it: "2 pods · 3 Energy · 1 Data" (the pods first, then each supply that is not none).
export function end_lines_crate_has(bay, at) {
  let text = '';
  const pods = bay.pod_n[at];
  if (pods > 0) text = pods + (pods === 1 ? WORD_CRATE_HAS[0] : WORD_CRATE_HAS[1]);
  const mats = [MAT_E, MAT_D, MAT_S];
  for (let i = 0; i < 3; i++) {
    const count = bay.mat[at * 3 + mats[i]];
    if (count > 0) text += (text === '' ? '' : ' · ') + count + WORD_CRATE_HAS[2 + i];
  }
  const cass = bay.cass_n[at] | 0;
  if (cass > 0) text += (text === '' ? '' : ' · ') + end_lines_cassettes(cass);
  return text;
}

export function end_lines_crate_name(bay, at) {
  return WORD_CRATE_NAME + bay.num[at];
}

export function end_lines_crate_when(bay, at) {
  return WORD_CRATE_WHEN + bay.num[at];
}

// Under the Bay's lines, the world's turn: "Meanwhile, the world turned" and "World turn 1" (the reference's drawTurnLines; the world's own
// lines for a turn are the notes of the message box).
export function end_lines_turn_head() {
  return WORD_MEANWHILE;
}

export function end_lines_turn(days) {
  return WORD_WORLD_TURN + (days + 1);
}
