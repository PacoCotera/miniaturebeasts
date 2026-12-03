// The faces of the end of an expedition: the tally "Brought home" and what End will do, in the panel of the Case opened from End expedition, and the sealed screen after the end (what the days gave, the crate sealed
// into the Bay or why not). The screens' own state (the tally's clock), the pictures painted into the view (render/end.mjs, render/cargo.mjs) and the words on LVGL labels from ui/end-lines.mjs, set in the
// reference's type. Only LVGL's own calls, from api.json. As the reference's drawCargo (the end part) and drawSealed, positions in the page's own 450 x 600.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { MAT_COUNT } from '../data/hold.mjs';
import { BAY } from '../data/cargo.mjs';
import { TALLY_N, TALLY_MS, TALLY_FROM, TALLY_TO, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY, REP_BREAK, REP_BREAK_WAITED } from '../data/end.mjs';
import {
  WORD_TALLY_TITLE, WORD_WHY_ENDED, WORD_END, WORD_GOAL_DOCK, WORD_GOAL_DOCK_FINDS, WORD_TEACH_DOCK, WORD_NEXT, WORD_MENU, WORD_MENU_TITLE,
} from '../data/end-words.mjs';
import { HUD_CRATE } from '../data/hud.mjs';
import { MID } from './text.mjs';
import { end_branch, end_seals, end_tally, end_tally_shown, end_sleeper } from '../state/read-end.mjs';
import { loika_name } from '../data/loika-names.mjs';
import {
  end_lines_preview, end_lines_tally_word, end_lines_title, end_lines_outcome, end_lines_bay, end_lines_station, end_lines_turn_head, end_lines_turn,
} from './end-lines.mjs';
import { lines_goal, lines_message } from './lines.mjs';
import { MSG_NONE } from '../data/codes.mjs';
import { WORD_LIFT_TO_EXPLORE, WORD_DOCKED_LIFT } from '../data/dock-words.mjs';
import { tally_mark, sealed_back, crate_draw, crate_free_draw } from '../render/end.mjs';
import { screen_root, screen_hide_message, message_show } from './screen.mjs';
import {
  bar_make, image_make, type_label_make, label_colour, TYPE_NORMAL, TYPE_BIG, COL_MIST, COL_FOG, COL_BONE, COL_STONE, COL_AMBER, COL_CORAL, COL_PEACH, COL_PAPER, COL_SAND, COL_SOIL, COL_BARK,
} from './parts.mjs';
import { topbar_make, topbar_put, topbar_sealed } from './topbar.mjs';
import { line_make, line_show } from './line.mjs';
import { type_clean, type_clip, type_w, type_wrap } from './type.mjs';
import { put, cargo_line_set } from './cargo.mjs';

const LINE_N = 10;
const BREAK_LINE = [COL_BONE, COL_PEACH, COL_AMBER];   // the break's lines: the pods, what was lost, what docking does
const WRAP = 350;         // the panel's room for words, in pixels
const SEALED_ROOM = 410;  // every line of the sealed screen is clipped at 410 px

const tally = { at: 0, fixed: -1, tot: new Int16Array(TALLY_N), shown: new Int16Array(TALLY_N) };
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

// Builds the objects: the tally's labels over the Case, and the sealed screen's own bars, lines and crate words. hud: the top bar's pieces ({ dsc, w, h } in the order of data/hud.mjs).
export function end_build(hud) {
  const root = screen_root();
  const label = (colour, mode) => type_label_make(root, colour, mode);
  obj.panel_title = label(COL_BARK, TYPE_NORMAL);
  for (let i = 0; i < TALLY_N; i++) {
    obj.count.push(label(COL_SOIL, TYPE_BIG));
    obj.word.push(label(COL_BARK, TYPE_NORMAL));
  }
  for (let i = 0; i < 2; i++) obj.seal.push(label(COL_BARK, TYPE_NORMAL));
  for (let i = 0; i < 3; i++) obj.preview.push(label(COL_SOIL, TYPE_NORMAL));
  obj.top = topbar_make(root, hud, SCREEN_H);
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.row = line_make(obj.line);
  obj.why = label(COL_MIST, TYPE_NORMAL);
  obj.gave = label(COL_MIST, TYPE_NORMAL);
  obj.head = label(COL_BONE, TYPE_BIG);
  for (let i = 0; i < LINE_N; i++) obj.text.push(label(COL_FOG, TYPE_NORMAL));
  obj.bay = label(COL_AMBER, TYPE_NORMAL);
  obj.station = label(COL_MIST, TYPE_NORMAL);
  obj.turn_head = label(COL_STONE, TYPE_NORMAL);
  obj.turn = label(COL_MIST, TYPE_NORMAL);
  for (let i = 0; i < BAY; i++) {
    obj.crate_name.push(label(COL_PAPER, TYPE_NORMAL));
    obj.crate_none.push(label(COL_SAND, TYPE_NORMAL));
    for (let k = 0; k < MAT_COUNT; k++) {
      obj.crate_num.push(label(COL_PAPER, TYPE_NORMAL));
      obj.crate_icon.push(image_make(root, hud[HUD_CRATE[k]].dsc, 0, SCREEN_H));
    }
  }
  end_case_hide();
  sealed_hide();
}

// ---------- the Case opened from End expedition ----------
// `reduced` is 1 when the player asks for less motion: the count then stands at its end at once, as the reference's tallyElapsed gives TALLY_MS, and the first ✓ ends the expedition.
export function end_tally_open(now, reduced) {
  tally.at = reduced === 1 ? now - TALLY_MS : now;
  tally.fixed = -1;
}

// For the stills: the tally stands at `ms` into its count (-1: it runs on the clock).
export function end_tally_set(ms) {
  tally.fixed = ms;
}

function elapsed(now) {
  if (tally.fixed >= 0) return tally.fixed;
  const e = now - tally.at;
  return e < TALLY_MS ? e : TALLY_MS;
}

// ✓ while it counts: the count jumps to its end. Returns 1 when it was still counting.
export function end_tally_skip(now) {
  if (elapsed(now) >= TALLY_MS) return 0;
  tally.at = now - TALLY_MS;
  tally.fixed = -1;
  return 1;
}

export function end_tally_running(now) {
  return elapsed(now) < TALLY_MS ? 1 : 0;
}

// What each count of the tally shows now, into out, and how far into the count it is in ms: the page's sounds follow it (sound/sound.mjs sound_tally).
export function end_tally_probe(g, now, out) {
  const e = elapsed(now);
  end_tally(g, tally.tot);
  end_tally_shown(tally.tot, e, out);
  return e;
}

export function end_case_hide() {
  hide(obj.panel_title);
  for (let i = 0; i < TALLY_N; i++) { hide(obj.count[i]); hide(obj.word[i]); }
  for (let i = 0; i < 2; i++) hide(obj.seal[i]);
  for (let i = 0; i < 3; i++) hide(obj.preview[i]);
}

// The preview's words in the panel under the tray: the lines joined, wrapped at the panel's room, at most three rows.
function preview_show() {
  const rows = type_wrap(type_clean(lines.slice(0, 2).join(MID)), WRAP, 3);
  for (let i = 0; i < 3; i++) {
    if (i < rows.length) put(obj.preview[i], rows[i], 50, 424 + i * 22);
    else hide(obj.preview[i]);
  }
}

// The panel under the tray, after the Case has been painted: where End seals a crate the tally ("Brought home", the counts rising in their own stretches, the seal's line small beneath); else what End will do
// (or where the start lies, away from it). now: the clock in ms; sendable: End works from where he stands.
export function end_case_show(view, g, now, sendable) {
  const e = elapsed(now);
  const branch = end_branch(g);
  cargo_line_set(sendable ? WORD_END : '');
  const sleeper = end_sleeper(g.hold);
  end_lines_preview(branch, g.hold.pod_n, g.bay.n, sleeper >= 0 ? loika_name(g.night.name_no, g.hold.pod_loika[sleeper]) : '', lines);
  if (end_seals(g) === 0) {
    for (let i = 0; i < TALLY_N; i++) { hide(obj.count[i]); hide(obj.word[i]); }
    hide(obj.panel_title);
    hide(obj.seal[0]);
    hide(obj.seal[1]);
    preview_show();
    return 0;
  }
  for (let i = 0; i < 3; i++) hide(obj.preview[i]);
  end_tally(g, tally.tot);
  end_tally_shown(tally.tot, e, tally.shown);
  put(obj.panel_title, WORD_TALLY_TITLE, 50, 415);
  for (let i = 0; i < TALLY_N; i++) {
    const text = '' + tally.shown[i];
    const x = 50 + i * 120;
    const w = type_w(text, 0, TYPE_BIG);
    put(obj.count[i], text, x, 432);
    put(obj.word[i], end_lines_tally_word(i, tally.shown[i]), x + w + 8, 440);
    if (tally.tot[i] > 0 && e > TALLY_FROM[i] && e < TALLY_TO[i] + 200) tally_mark(view, x, w);
  }
  const seal = type_wrap(type_clean(lines[0]), WRAP, 2);
  for (let i = 0; i < 2; i++) {
    if (i < seal.length) put(obj.seal[i], seal[i], 50, 459 + i * 16);
    else hide(obj.seal[i]);
  }
  return 1;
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

// A line of the sealed screen at x 22, clipped at 410 px.
function say(label, text, y) {
  put(label, type_clip(type_clean(text), SEALED_ROOM, 2), 22, y);
}

// One crate icon of the screen: crate `at` of the Bay (or the empty crate `none` of a walk that brought nothing, or a free place), at (x, y). hart: the pods' pictures.
function crate_show(view, hart, g, i, x, y, none) {
  const holds = i < g.bay.n;
  if (!holds && !none) {
    crate_free_draw(view, x, y);
    return;
  }
  const grounds = [0, 0, 0];
  const pods = holds ? g.bay.pod_n[i] : 0;
  for (let p = 0; p < pods && p < 3; p++) grounds[p] = g.bay.pod_ground[i * 3 + p];
  crate_draw(view, x, y, hart.pod_one, grounds, pods, holds ? 1 : 0);
  put(obj.crate_name[i], 'E' + (holds ? g.bay.num[i] : g.report.n), x + 6, y + 6);
  if (!holds) { put(obj.crate_none[i], 'empty', x + 6, y + 36); return; }
  let mx = x + 6;
  for (let k = 0; k < MAT_COUNT; k++) {
    const n = g.bay.mat[i * 3 + k];
    lv.obj_set_pos(obj.crate_icon[i * MAT_COUNT + k], mx, y + 32);
    put(obj.crate_num[i * MAT_COUNT + k], '' + n, mx + 16, y + 32);
    mx += 16 + type_w('' + n, 0) + 6;
  }
}

// The goal in the top bar's room: the dock's once a crate lies in the Bay, else the first walk's own (st: the status record).
function goal_forms(g, st) {
  let pods = g.hold.pod_n > 0 ? 1 : 0;
  for (let i = 0; i < g.bay.n; i++) if (g.bay.pod_n[i] > 0) pods = 1;
  const full = g.bay.n > 0 ? (pods === 1 ? WORD_GOAL_DOCK : WORD_GOAL_DOCK_FINDS) : lines_goal(st);
  if (full === '') return [];
  return [type_clean(full), type_clean(full.split(MID)[0])];
}

// The sealed screen's bottom line and message box. The check button is "Next expedition" (the next one starts only undocked: while docked it says to lift, as the reference's startBlock); under the crates the line
// says how many wait; the box says what the dock last said ("The Station has them · 2 pods"), else points at the Dock key while a crate waits.
function sealed_words(g, st) {
  const bay_words = g.bay.n > 0 ? type_clean(end_lines_bay(g.bay.n)) : '';
  if (g.dock.seated !== 0) line_show(obj.row, type_clean(WORD_LIFT_TO_EXPLORE), type_clean(WORD_MENU), true, [type_clean(WORD_DOCKED_LIFT)], '');
  else line_show(obj.row, type_clean(WORD_NEXT), type_clean(WORD_MENU), false, bay_words === '' ? [] : [bay_words], '');
  if (st.msg_kind !== MSG_NONE) message_show(type_clean(lines_message(st, '')), -1, 0);
  else if (g.bay.n > 0) message_show(type_clean(WORD_TEACH_DOCK), -1, 0);
  else screen_hide_message();
}

// Paints the sealed screen: the ground, the lines of the outcome, the Bay's three places, the Bay's line, its bars and the teaching line over the bottom line. st: the status record (the goal, the turn).
export function sealed_show(view, hart, g, st) {
  sealed_hide();
  sealed_back(view);
  const rep = g.report;
  topbar_put(obj.top, 0);
  topbar_sealed(obj.top, type_clean(end_lines_title(rep.n)), goal_forms(g, st), g.days + 1);
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
  sealed_words(g, st);
  end_lines_outcome(rep, rep.sealed >= 0 ? g.bay.pod_n[rep.sealed] : 0, outcome, g.strike);
  const broke = rep.kind === REP_BREAK || rep.kind === REP_BREAK_WAITED;
  let y = 46;
  if (!broke) {   // a break's card has neither "You ended the expedition." nor the days given
    say(obj.why, WORD_WHY_ENDED, y);
    y += 24;
    if (outcome.gave !== '') { say(obj.gave, outcome.gave, y); y += 24; }
    y += 4;
  }
  put(obj.head, type_clip(type_clean(outcome.head), SEALED_ROOM, 3), 22, y);
  label_colour(obj.head, broke ? COL_CORAL : (rep.kind === REP_KEPT ? COL_AMBER : COL_BONE));
  y += 34;
  for (let i = 0; i < outcome.lines.length && i < LINE_N; i++) {
    say(obj.text[i], outcome.lines[i], y);
    label_colour(obj.text[i], broke ? BREAK_LINE[i] : COL_FOG);   // the break's three lines are bone, peach and amber
    y += 24;
  }
  y += rep.kind === REP_SEALED && outcome.lines.length < 2 ? 2 : (rep.kind === REP_SEALED ? 0 : 10);
  const none = (rep.kind === REP_EMPTY || rep.kind === REP_WAITED || rep.kind === REP_BREAK_WAITED) && g.bay.n < BAY;
  if (g.bay.n > 0 || none) {
    for (let i = 0; i < BAY; i++) crate_show(view, hart, g, i, 24 + i * 140, y, none && i === g.bay.n);
    y += 84;
  }
  if (g.bay.n > 0) {
    say(obj.bay, end_lines_bay(g.bay.n), y);
    y += 24;
    say(obj.station, end_lines_station(), y);
    y += 34;
  } else y += 10;
  // the world turned meanwhile (its own lines, for a night passed at the end, are the notes of the message box)
  if (rep.kind !== REP_WAITED && rep.kind !== REP_BREAK_WAITED) {
    say(obj.turn_head, end_lines_turn_head(), y);
    say(obj.turn, end_lines_turn(g.days), y + 22);
  }
}

// The sealed screen under its menu: the ground and the crates are painted as ever (the menu dims them), the words of the report are
// not shown, the bar is titled "Menu" (the reference draws the title over the screen's own) and the bottom line is the menu's: ok and
// back, clean words.
export function sealed_menu_show(view, hart, g, st, ok, back) {
  sealed_show(view, hart, g, st);
  sealed_words_hide();
  topbar_sealed(obj.top, type_clean(WORD_MENU_TITLE), [], g.days + 1);
  line_show(obj.row, type_clean(ok), type_clean(back), false, [], '');
}
