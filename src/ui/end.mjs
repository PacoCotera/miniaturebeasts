// The faces of the end of an expedition: the tally "Brought home" and what End will do, in the panel of the Case opened from End
// expedition, and the sealed screen after the end (what the days gave, the crate sealed into the Bay or why not). The screens' own state
// (when the tally began), the pictures painted into the view (render/end.mjs, render/cargo.mjs) and the words on LVGL labels from
// ui/end-lines.mjs, set in the reference's type. Only LVGL's own calls, from api.json. As the reference's drawCargo (the end part) and
// drawSealed, positions in the page's own 450 x 600.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { MAT_COUNT, POD_MAX } from '../data/hold.mjs';
import { BAY } from '../data/cargo.mjs';
import {
  TALLY_N, TALLY_MS, TALLY_FROM, TALLY_TO, END_SEAL, REP_NONE, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY, REP_BREAK, REP_BREAK_WAITED,
  PANEL_X, PANEL_ROOM, PREVIEW_Y, PREVIEW_STEP, PREVIEW_ROWS, PREVIEW_LINES,
  TALLY_TITLE_Y, TALLY_COUNT_Y, TALLY_WORD_Y, TALLY_WORD_GAP, TALLY_STEP, TALLY_BRACKETS_TAIL, SEAL_Y, SEAL_STEP, SEAL_ROWS,
  SEALED_X, SEALED_ROOM, SEALED_Y, SEALED_ROW, SEALED_DAYS_GAP, SEALED_HEAD_STEP, SEALED_GAP, SEALED_GAP_ONE,
  SEALED_CRATE_X, SEALED_CRATE_STEP, SEALED_CRATES_H, SEALED_STATION_STEP, SEALED_TURN_STEP,
  CRATE_TEXT_DX, CRATE_NAME_DY, CRATE_NONE_DY, CRATE_MAT_DY, CRATE_MAT_ICON, CRATE_MAT_GAP,
} from '../data/end.mjs';
import {
  WORD_TALLY_TITLE, WORD_WHY_ENDED, WORD_END, WORD_GOAL_DOCK, WORD_GOAL_DOCK_FINDS, WORD_TEACH_DOCK, WORD_NEXT, WORD_MENU, WORD_MENU_TITLE,
} from '../data/end-words.mjs';
import { HUD_CRATE } from '../data/hud.mjs';
import { MID } from './text.mjs';
import { end_branch, end_seals, end_tally, end_tally_shown, end_sleeper } from '../state/hold.mjs';
import { loika_name } from '../data/loika-names.mjs';
import {
  end_lines_preview, end_lines_mend, end_lines_tally_word, end_lines_title, end_lines_outcome, end_lines_home, end_lines_home_outcome,
  end_lines_bay, end_lines_station, end_lines_cassettes,
  end_lines_turn_head,
  end_lines_turn,
} from './end-lines.mjs';
import { lines_goal, lines_message } from './lines.mjs';
import { MSG_NONE } from '../data/codes.mjs';
import {
  WORD_LIFT_TO_EXPLORE, WORD_LIFT_TO_GO_OUT, WORD_DOCKED_LIFT, WORD_DOCKED_LIFT_OUT, WORD_PROBE_BROKEN,
} from '../data/dock-words.mjs';
import { tally_mark, sealed_back, crate_draw, crate_free_draw } from '../render/end.mjs';
import { screen_root, screen_hide_message, message_show } from './screen.mjs';
import {
  bar_make, image_make, type_label_make, label_colour, TYPE_NORMAL, TYPE_BIG, COL_MIST, COL_FOG, COL_BONE, COL_STONE, COL_AMBER, COL_CORAL,
  COL_PEACH, COL_PAPER, COL_SAND, COL_SOIL, COL_BARK,
} from './parts.mjs';
import { topbar_make, topbar_put, topbar_title } from './topbar.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_clip, type_w, type_wrap } from './type.mjs';
import { put, cargo_line_set, cargo_cassettes } from './cargo.mjs';
import { pod_shell } from '../state/pod-shell.mjs';

const LINE_N = 10;
const CLIP_LINE = 2;   // the scale type_clip and type_w measure by: the reference's 2x text of a line, and the 3x of a headline
const CLIP_HEAD = 3;
const BREAK_LINE = [COL_BONE, COL_PEACH, COL_AMBER];   // the break's lines: the pods, what was lost, what docking does
const BREAK_LINE_SATCHEL = [COL_BONE, COL_BONE, COL_PEACH, COL_AMBER];   // the same with the satchel line under the pods

const tally = { at: 0, tot: new Int16Array(TALLY_N), shown: new Int16Array(TALLY_N) };   // at: the clock's ms when the count began
const lines = [];         // the preview's lines, as strings
const outcome = { head: '', gave: '', lines: [] };
const obj = {
  panel_title: 0, count: [], word: [], seal: [], preview: [],
  top: null, line: 0, row: null, why: 0, gave: 0, head: 0, text: [], bay: 0, station: 0, turn_head: 0, turn: 0,
  crate_name: [], crate_none: [], crate_num: [], crate_icon: [],
};

function hide(label) {
  lv.obj_set_pos(label, 0, SCREEN_H);
}

// Builds the objects: the tally's labels over the Case, and the sealed screen's own bars, lines and crate words. hud: the top bar's pieces
// ({ dsc, width, height } in the order of data/hud.mjs).
export function end_build(hud) {
  const root = screen_root();
  const label = (colour, mode) => type_label_make(root, colour, mode);
  obj.panel_title = label(COL_BARK, TYPE_NORMAL);
  for (let i = 0; i < TALLY_N; i++) {
    obj.count.push(label(COL_SOIL, TYPE_BIG));
    obj.word.push(label(COL_BARK, TYPE_NORMAL));
  }
  for (let i = 0; i < SEAL_ROWS; i++) obj.seal.push(label(COL_BARK, TYPE_NORMAL));
  for (let i = 0; i < PREVIEW_ROWS; i++) obj.preview.push(label(COL_SOIL, TYPE_NORMAL));
  obj.top = topbar_make(root, hud);
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.row = line_make(obj.line);
  report_build(label);
  crates_build(root, label, hud);
  end_case_hide();
  sealed_hide();
}

// The sealed screen's report: why it ended, what it gave, the headline and its lines, the Bay's and the Station's words, the turn.
function report_build(label) {
  obj.why = label(COL_MIST, TYPE_NORMAL);
  obj.gave = label(COL_MIST, TYPE_NORMAL);
  obj.head = label(COL_BONE, TYPE_BIG);
  for (let i = 0; i < LINE_N; i++) obj.text.push(label(COL_FOG, TYPE_NORMAL));
  obj.bay = label(COL_AMBER, TYPE_NORMAL);
  obj.station = label(COL_MIST, TYPE_NORMAL);
  obj.turn_head = label(COL_STONE, TYPE_NORMAL);
  obj.turn = label(COL_MIST, TYPE_NORMAL);
}

// The crates of the Bay: each its name, its "empty" and, for each supply, a count and an icon.
function crates_build(root, label, hud) {
  for (let i = 0; i < BAY; i++) {
    obj.crate_name.push(label(COL_PAPER, TYPE_NORMAL));
    obj.crate_none.push(label(COL_SAND, TYPE_NORMAL));
    for (let k = 0; k < MAT_COUNT; k++) {
      obj.crate_num.push(label(COL_PAPER, TYPE_NORMAL));
      obj.crate_icon.push(image_make(root, hud[HUD_CRATE[k]].dsc, 0, SCREEN_H));
    }
  }
}

// ---------- the Case opened from End expedition ----------
// `reduced` is 1 when the player asks for less motion: the count then stands at its end at once, as the reference's tallyElapsed gives
// TALLY_MS, and the first ✓ ends the expedition.
export function end_tally_open(now, reduced) {
  tally.at = reduced === 1 ? now - TALLY_MS : now;
}

function elapsed(now) {
  const passed = now - tally.at;
  return passed < TALLY_MS ? passed : TALLY_MS;
}

// ✓ while it counts: the count jumps to its end. Returns 1 when it was still counting.
export function end_tally_skip(now) {
  if (elapsed(now) >= TALLY_MS) return 0;
  tally.at = now - TALLY_MS;
  return 1;
}

export function end_tally_running(now) {
  return elapsed(now) < TALLY_MS ? 1 : 0;
}

// What each count of the tally shows now, into out, and how far into the count it is in ms: the
// page's sounds follow it (sound/sound.mjs sound_tally).
export function end_tally_probe(game, now, out) {
  const passed = elapsed(now);
  end_tally(game, tally.tot);
  end_tally_shown(tally.tot, passed, out);
  return passed;
}

export function end_case_hide() {
  hide(obj.panel_title);
  for (let i = 0; i < TALLY_N; i++) { hide(obj.count[i]); hide(obj.word[i]); }
  for (let i = 0; i < SEAL_ROWS; i++) hide(obj.seal[i]);
  for (let i = 0; i < PREVIEW_ROWS; i++) hide(obj.preview[i]);
}

// The preview's words in the panel under the tray: the lines joined, wrapped at the panel's room, at most three rows.
function preview_show() {
  const rows = type_wrap(type_clean(lines.slice(0, PREVIEW_LINES).join(MID)), PANEL_ROOM, PREVIEW_ROWS);
  for (let i = 0; i < PREVIEW_ROWS; i++) {
    if (i < rows.length) put(obj.preview[i], rows[i], PANEL_X, PREVIEW_Y + i * PREVIEW_STEP);
    else hide(obj.preview[i]);
  }
}

// The panel under the tray, after the Case has been painted: where End seals a crate the tally ("Brought home", the counts rising in their
// own stretches, the seal's line small beneath); else what End will do (or where the start lies, away from it). now: the clock in ms;
// sendable: End works from where he stands.
export function end_case_show(view, game, now, sendable) {
  cargo_line_set(sendable ? WORD_END : '');
  const sleeper = end_sleeper(game.hold);
  const sleeper_name = sleeper >= 0 ? loika_name(game.night.name_no, game.hold.pod_loika[sleeper]) : '';
  end_lines_preview(end_branch(game), { pods: game.hold.pod_n, cass: cargo_cassettes(game), supplies: hold_supplies(game.hold) },
    game.bay.count, sleeper_name, lines);
  if (game.dock.exp_shield < game.dock.exp_smax) end_lines_mend(end_branch(game), lines);
  if (end_seals(game) === 0) {
    tally_hide();
    preview_show();
    return 0;
  }
  tally_show(view, game, elapsed(now));
  return 1;
}

function tally_hide() {
  for (let i = 0; i < TALLY_N; i++) { hide(obj.count[i]); hide(obj.word[i]); }
  hide(obj.panel_title);
  for (let i = 0; i < SEAL_ROWS; i++) hide(obj.seal[i]);
}

// "Brought home" with its three counts at passed ms into the count, and the seal's line small beneath.
function tally_show(view, game, passed) {
  for (let i = 0; i < PREVIEW_ROWS; i++) hide(obj.preview[i]);
  end_tally(game, tally.tot);
  end_tally_shown(tally.tot, passed, tally.shown);
  put(obj.panel_title, WORD_TALLY_TITLE, PANEL_X, TALLY_TITLE_Y);
  for (let i = 0; i < TALLY_N; i++) {
    const text = '' + tally.shown[i];
    const x = PANEL_X + i * TALLY_STEP;
    const width = type_w(text, 0, TYPE_BIG);
    put(obj.count[i], text, x, TALLY_COUNT_Y);
    put(obj.word[i], end_lines_tally_word(i, tally.shown[i]), x + width + TALLY_WORD_GAP, TALLY_WORD_Y);
    if (tally.tot[i] > 0 && passed > TALLY_FROM[i] && passed < TALLY_TO[i] + TALLY_BRACKETS_TAIL) tally_mark(view, x, width);
  }
  const seal = type_wrap(type_clean(lines[0]), PANEL_ROOM, SEAL_ROWS);
  for (let i = 0; i < SEAL_ROWS; i++) {
    if (i < seal.length) put(obj.seal[i], seal[i], PANEL_X, SEAL_Y + i * SEAL_STEP);
    else hide(obj.seal[i]);
  }
}

// ---------- the sealed screen ----------
export function sealed_hide() {
  topbar_put(obj.top, SCREEN_H);
  hide(obj.line);
  sealed_words_hide();
}

// The report's words and the crates' numbers below the screen's edge: the bar and the bottom line stay as they are.
function sealed_words_hide() {
  hide(obj.why);
  hide(obj.gave);
  hide(obj.head);
  for (let i = 0; i < LINE_N; i++) hide(obj.text[i]);
  hide(obj.bay);
  hide(obj.station);
  hide(obj.turn_head);
  hide(obj.turn);
  for (let i = 0; i < BAY; i++) {
    hide(obj.crate_name[i]);
    hide(obj.crate_none[i]);
    for (let k = 0; k < MAT_COUNT; k++) { hide(obj.crate_num[i * MAT_COUNT + k]); hide(obj.crate_icon[i * MAT_COUNT + k]); }
  }
}

// The word a bare crate's tile says in place of its supplies: "empty" for the walk that brought nothing, or its cassettes for a crate that
// holds them and nothing else (no pod, no supply); '' for a crate with something to count.
function crate_bare_label(bay, i, holds) {
  if (!holds) return 'empty';
  const mats = bay.mat[i * MAT_COUNT] + bay.mat[i * MAT_COUNT + 1] + bay.mat[i * MAT_COUNT + 2];
  return bay.cass_n[i] > 0 && bay.pod_n[i] === 0 && mats === 0 ? end_lines_cassettes(bay.cass_n[i]) : '';
}

// 1 when any of the three supplies is in the case, else 0.
function hold_supplies(hold) {
  return hold.mat[0] + hold.mat[1] + hold.mat[2] > 0 ? 1 : 0;
}

// 1 when any of the three supplies is in the crate the report names (still in the Bay), else 0.
function crate_supplies(game, rep) {
  if (rep.sealed < 0 || rep.sealed >= game.bay.count) return 0;
  const at = rep.sealed * MAT_COUNT;
  return game.bay.mat[at] + game.bay.mat[at + 1] + game.bay.mat[at + 2] > 0 ? 1 : 0;
}

// One crate icon of the screen: crate `i` of the Bay, or the empty crate of a walk that brought nothing (spot.none), or a free place, at
// spot { x, y, none }. hart: the pods' pictures.
function crate_show(view, hart, game, i, spot) {
  const { x, y, none } = spot;
  const holds = i < game.bay.count;
  if (!holds && !none) {
    crate_free_draw(view, x, y);
    return;
  }
  const grounds = new Array(POD_MAX).fill(0);
  const pods = holds ? game.bay.pod_n[i] : 0;
  for (let pod = 0; pod < pods && pod < POD_MAX; pod++) {
    const at = i * POD_MAX + pod;
    grounds[pod] = pod_shell(game.bay.pod_loika[at], game.bay.pod_sp[at], game.bay.pod_ground[at]);
  }
  crate_draw(view, x, y, hart.pod_one, { holds: holds ? 1 : 0, pods, grounds });
  put(obj.crate_name[i], 'E' + (holds ? game.bay.num[i] : game.report.number), x + CRATE_TEXT_DX, y + CRATE_NAME_DY);
  const bare = crate_bare_label(game.bay, i, holds);
  if (bare !== '') { put(obj.crate_none[i], bare, x + CRATE_TEXT_DX, y + CRATE_NONE_DY); return; }
  let mx = x + CRATE_TEXT_DX;
  for (let k = 0; k < MAT_COUNT; k++) {
    const count = game.bay.mat[i * MAT_COUNT + k];
    lv.obj_set_pos(obj.crate_icon[i * MAT_COUNT + k], mx, y + CRATE_MAT_DY);
    put(obj.crate_num[i * MAT_COUNT + k], '' + count, mx + CRATE_MAT_ICON, y + CRATE_MAT_DY);
    mx += CRATE_MAT_ICON + type_w('' + count, 0) + CRATE_MAT_GAP;
  }
}

// The goal in the top bar's room: the dock's once a crate lies in the Bay, else the first walk's own (st: the status record).
function goal_forms(game, st) {
  let pods = game.hold.pod_n > 0 ? 1 : 0;
  for (let i = 0; i < game.bay.count; i++) if (game.bay.pod_n[i] > 0) pods = 1;
  const full = game.bay.count > 0 ? (pods === 1 ? WORD_GOAL_DOCK : WORD_GOAL_DOCK_FINDS) : lines_goal(st);
  if (full === '') return [];
  return [type_clean(full), type_clean(full.split(MID)[0])];
}

// The sealed screen's bottom line and message box. The check button is "Next expedition" (the next one starts only undocked: while docked
// it says to lift, as the reference's startBlock); under the crates the line says how many wait; the box says what the dock last said ("The
// Station has them · 2 pods"), else points at the Dock key while a crate waits.
function sealed_words(game, st) {
  const bay_words = game.bay.count > 0 ? type_clean(end_lines_bay(game.bay.count)) : '';
  if (game.dock.seated !== 0) {
    const home = end_lines_home(game);
    line_show(obj.row, {
      ok: type_clean(home ? WORD_LIFT_TO_GO_OUT : WORD_LIFT_TO_EXPLORE), back: type_clean(WORD_MENU), dim: true,
      forms: [type_clean(home ? WORD_DOCKED_LIFT_OUT : WORD_DOCKED_LIFT)],
    });
  } else if (game.dock.broken !== 0)
    line_show(obj.row, { ok: type_clean(WORD_NEXT), back: type_clean(WORD_MENU), dim: true, forms: [type_clean(WORD_PROBE_BROKEN)] });
  else line_show(obj.row, { ok: type_clean(WORD_NEXT), back: type_clean(WORD_MENU), forms: bay_words === '' ? [] : [bay_words] });
  if (st.msg_kind !== MSG_NONE) message_show(type_clean(lines_message(st, '')), -1, 0);
  else if (game.bay.count > 0) message_show(type_clean(WORD_TEACH_DOCK), -1, 0);
  else screen_hide_message();
}

// What each card of the report differs in (the reference's drawSealed): the headline's colour, the colour of each of its lines,
// the gap under them (gap_one: under a card of one line), whether it opens with "You ended the expedition." and what the days gave,
// whether it shows the empty crate of a walk that brought nothing, and whether the world's turn is told under it.
const FOG_LINES = new Array(LINE_N).fill(COL_FOG);
const CARD_PLAIN = { head: COL_BONE, lines: FOG_LINES, gap: SEALED_GAP, gap_one: SEALED_GAP, ended: 1, none: 0, turn: 1 };
const CARD = [];
CARD[REP_NONE] = CARD_PLAIN;
// nothing explored: nothing is sealed, so no crate is drawn (the walk was never noted as a trip)
CARD[REP_WAITED] = { ...CARD_PLAIN, turn: 0 };
CARD[REP_SEALED] = { ...CARD_PLAIN, gap: 0, gap_one: SEALED_GAP_ONE };
CARD[REP_KEPT] = { ...CARD_PLAIN, head: COL_AMBER };
CARD[REP_EMPTY] = { ...CARD_PLAIN, none: 1 };
// the Station has the crate: no crate of the Bay is drawn, the lines are the report's own
const CARD_HOME = { ...CARD_PLAIN, gap: 0, gap_one: SEALED_GAP_ONE };
CARD[REP_BREAK] = { ...CARD_PLAIN, head: COL_CORAL, lines: BREAK_LINE, ended: 0 };
CARD[REP_BREAK_WAITED] = { ...CARD[REP_BREAK], turn: 0 };

// The sealed screen's lines in order, down from the first: { label, text, scale (of the clip), colour (set when the card says),
// step (to the next row) }, and the Bay's crates as a row of their own
// ({ crates: 1 when the empty crate of this walk takes the first free place, else 0, step }).
function sealed_rows(game, rep) {
  let card = end_lines_home(game) ? CARD_HOME : CARD[rep.kind];
  if (card.lines === BREAK_LINE && outcome.lines.length > BREAK_LINE.length) card = { ...card, lines: BREAK_LINE_SATCHEL };
  const rows = [];
  outcome_rows(card, rows);
  bay_rows(game, card, rows);
  // the world turned meanwhile (its own lines, for a night passed at the end, are the notes of the message box)
  if (card.turn === 1) {
    rows.push(line_row(obj.turn_head, end_lines_turn_head(), SEALED_TURN_STEP));
    rows.push(line_row(obj.turn, end_lines_turn(game.days), 0));
  }
  return rows;
}

function line_row(label, text, step, colour) {
  return { label, text, step, colour, scale: CLIP_LINE };
}

// The outcome block: what ended it (his choice) and what the days gave, the headline, its lines.
function outcome_rows(card, rows) {
  if (card.ended === 1) {
    rows.push(line_row(obj.why, WORD_WHY_ENDED, SEALED_ROW));
    if (outcome.gave !== '') rows.push(line_row(obj.gave, outcome.gave, SEALED_ROW));
    rows[rows.length - 1].step += SEALED_DAYS_GAP;
  }
  rows.push({ label: obj.head, text: outcome.head, step: SEALED_HEAD_STEP, colour: card.head, scale: CLIP_HEAD });
  const count = Math.min(outcome.lines.length, LINE_N);
  for (let i = 0; i < count; i++) rows.push(line_row(obj.text[i], outcome.lines[i], SEALED_ROW, card.lines[i]));
  rows[rows.length - 1].step += outcome.lines.length < 2 ? card.gap_one : card.gap;
}

// The Bay: three crates (an empty bay with nothing to show draws none) and under them its line and the Station's.
function bay_rows(game, card, rows) {
  const none = card.none === 1 && game.bay.count < BAY;
  if (game.bay.count > 0 || none) rows.push({ crates: none ? 1 : 0, step: SEALED_CRATES_H });
  if (game.bay.count === 0) {
    rows[rows.length - 1].step += SEALED_GAP;
    return;
  }
  rows.push(line_row(obj.bay, end_lines_bay(game.bay.count), SEALED_ROW));
  rows.push(line_row(obj.station, end_lines_station(), SEALED_STATION_STEP));
}

// Paints the sealed screen: the ground, the lines of the outcome, the Bay's three places, the Bay's line, its bars and the teaching line
// over the bottom line. st: the status record (the goal, the turn).
export function sealed_show(view, hart, game, st) {
  sealed_hide();
  sealed_back(view);
  const rep = game.report;
  topbar_put(obj.top, 0);
  topbar_title(obj.top, type_clean(end_lines_title(rep.number)), goal_forms(game, st), game.days + 1);
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
  sealed_words(game, st);
  end_lines_outcome(rep, rep.pods, outcome, game.strike, { supplies: crate_supplies(game, rep), satchel: cargo_cassettes(game) });
  if (end_lines_home(game)) end_lines_home_outcome(rep, outcome);
  let y = SEALED_Y;
  for (const row of sealed_rows(game, rep)) {
    if (row.crates === undefined) {
      if (row.colour !== undefined) label_colour(row.label, row.colour);
      put(row.label, type_clip(type_clean(row.text), SEALED_ROOM, row.scale), SEALED_X, y);
    } else {
      for (let i = 0; i < BAY; i++) {
        crate_show(view, hart, game, i, { x: SEALED_CRATE_X + i * SEALED_CRATE_STEP, y, none: row.crates === 1 && i === game.bay.count });
      }
    }
    y += row.step;
  }
}

// The sealed screen under its menu: the screen is shown as ever (the menu's cover dims and covers it, and does not ask the
// screen to change), the bar is titled "Menu" (the reference draws the title over the screen's own) and the bottom line is the
// menu's: ok and back, clean words.
export function sealed_menu_show(view, hart, game, st, words) {
  sealed_show(view, hart, game, st);
  topbar_title(obj.top, type_clean(WORD_MENU_TITLE), [], game.days + 1);
  line_show(obj.row, { ok: type_clean(words.ok), back: type_clean(words.back), forms: [] });
}
