// The faces of the end of an expedition: the tally "Brought home" and what End will do, in the panel of the Case opened from End expedition, and the sealed screen after the end (what the days gave, the crate sealed
// into the Bay or why not). The screens' own state (the tally's clock), the pictures painted into the view (render/end.mjs, render/cargo.mjs) and the words on LVGL labels from ui/end-lines.mjs. Only LVGL's own
// calls, from api.json. As the reference's drawCargo (the end part) and drawSealed, positions in the page's own 450 x 600.
import { lv } from '../lvgl/lv.mjs';
import { SCREEN_W, SCREEN_H, BAR_H, VIEW_H, LINE_H } from '../data/walk.mjs';
import { MAT_COUNT } from '../data/hold.mjs';
import { BAY } from '../data/cargo.mjs';
import { TALLY_N, TALLY_MS, TALLY_FROM, TALLY_TO, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY } from '../data/end.mjs';
import { WORD_TALLY_TITLE, WORD_WHY_ENDED, WORD_END } from '../data/end-words.mjs';
import { HUD_ENERGY, HUD_DATA, HUD_ESSENCE } from '../data/hud.mjs';
import { end_branch, end_seals, end_tally, end_tally_shown, end_sleeper } from '../rules/end.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { end_lines_preview, end_lines_tally_word, end_lines_title, end_lines_outcome, end_lines_bay, end_lines_station, end_lines_turn_head, end_lines_turn } from './end-lines.mjs';
import { tally_mark, sealed_back, crate_draw, crate_free_draw } from '../render/end.mjs';
import { bar_make, label_make, screen_root, screen_hide_message, screen_check_dsc, screen_check_w } from './screen.mjs';
import { put, label_pixel, cargo_line } from './cargo.mjs';

const COL = {
  bone: 0xf1ebdf, stone: 0x5d5974, mist: 0x8d8aa6, fog: 0xc6c4d8, amber: 0xffa83f, paper: 0xf5e6c4, sand: 0xe6c98c, soil: 0x4b3023, bark: 0x7d5435, dim: 0xa09cb8,
};
const LETTER_W = 8;
const PIXEL_W = 16;
const PAD = 8;
const LINE_N = 10;
const WRAP = 43;          // the panel's 350 px in letters

const tally = { at: 0, fixed: -1, tot: new Int16Array(TALLY_N), shown: new Int16Array(TALLY_N) };
const lines = [];         // the preview's lines, as strings
const outcome = { head: '', gave: '', lines: [] };
const obj = {
  check: 0, ok: 0,
  panel_title: 0, count: [], word: [], seal: [], preview: [],
  top: 0, top_title: 0, line: 0, line_back: 0, why: 0, gave: 0, head: 0, text: [], bay: 0, station: 0, turn_head: 0, turn: 0,
  crate_name: [], crate_none: [], crate_num: [], crate_icon: [],
};

// The words of a long line split at a space into rows of at most `room` letters (the reference's wrapText); out receives the rows, at most `max`.
function wrap(text, room, max, out) {
  out.length = 0;
  let row = '';
  const words = text.split(' ');
  for (let i = 0; i < words.length; i++) {
    const next = row === '' ? words[i] : row + ' ' + words[i];
    if (next.length > room && row !== '') { out.push(row); row = words[i]; } else row = next;
  }
  if (row !== '') out.push(row);
  if (out.length > max) out.length = max;
}

const rows = [];

function colour(label, c) {
  lv.obj_set_style_text_color(label, lv.color_hex(c), 0);
}

function hide(label) {
  lv.obj_set_pos(label, 0, SCREEN_H);
}

// Builds the objects: the tally's labels over the Case, and the sealed screen's own bars, lines and crate words. hud: the top bar's pieces ({ dsc, w, h } in the order of data/hud.mjs).
export function end_build(hud) {
  const root = screen_root();
  const line = cargo_line();
  obj.check = lv.image_create(line);
  lv.image_set_src(obj.check, screen_check_dsc());
  obj.ok = label_make(line, 0xf1ebdf);
  obj.panel_title = label_make(root, COL.bark);
  for (let i = 0; i < TALLY_N; i++) {
    obj.count.push(label_pixel(root, COL.soil));
    obj.word.push(label_make(root, COL.bark));
  }
  for (let i = 0; i < 2; i++) obj.seal.push(label_make(root, COL.bark));
  for (let i = 0; i < 3; i++) obj.preview.push(label_make(root, COL.soil));
  obj.top = bar_make(root, SCREEN_H, BAR_H);
  obj.top_title = label_pixel(obj.top, COL.bone);
  obj.line = bar_make(root, SCREEN_H, LINE_H);
  obj.line_back = label_make(obj.line, COL.dim);
  obj.why = label_make(root, COL.mist);
  obj.gave = label_make(root, COL.mist);
  obj.head = label_pixel(root, COL.bone);
  for (let i = 0; i < LINE_N; i++) obj.text.push(label_make(root, COL.fog));
  obj.bay = label_make(root, COL.amber);
  obj.station = label_make(root, COL.mist);
  obj.turn_head = label_make(root, COL.stone);
  obj.turn = label_make(root, COL.mist);
  for (let i = 0; i < BAY; i++) {
    obj.crate_name.push(label_make(root, COL.paper));
    obj.crate_none.push(label_make(root, COL.sand));
    for (let k = 0; k < MAT_COUNT; k++) {
      obj.crate_num.push(label_make(root, COL.paper));
      const icon = lv.image_create(root);
      lv.image_set_src(icon, hud[[HUD_ENERGY, HUD_DATA, HUD_ESSENCE][k]].dsc);
      obj.crate_icon.push(icon);
    }
  }
  end_case_hide();
  sealed_hide();
}

// ---------- the Case opened from End expedition ----------
export function end_tally_open(now) {
  tally.at = now;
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

export function end_case_hide() {
  hide(obj.check);
  hide(obj.ok);
  hide(obj.panel_title);
  for (let i = 0; i < TALLY_N; i++) { hide(obj.count[i]); hide(obj.word[i]); }
  for (let i = 0; i < 2; i++) hide(obj.seal[i]);
  for (let i = 0; i < 3; i++) hide(obj.preview[i]);
}

// The panel under the tray, after the Case has been painted: where End seals a crate the tally ("Brought home", the counts rising in their own stretches, the seal's line small beneath); else what End will do
// (or where the start lies, away from it). now: the clock in ms; sendable: End works from where he stands.
export function end_case_show(view, g, now, sendable) {
  const e = elapsed(now);
  const branch = end_branch(g);
  if (sendable) {
    put(obj.ok, WORD_END, PAD + screen_check_w() + 5, (LINE_H - 8) >> 1);
    lv.obj_set_pos(obj.check, PAD, 12);
  } else {
    hide(obj.check);
    hide(obj.ok);
  }
  const sleeper = end_sleeper(g.hold);
  end_lines_preview(branch, g.hold.pod_n, g.bay.n, sleeper >= 0 ? loika_name(g.hold.pod_loika[sleeper]) : '', lines);
  if (end_seals(g) === 0) {
    for (let i = 0; i < TALLY_N; i++) { hide(obj.count[i]); hide(obj.word[i]); }
    hide(obj.panel_title);
    hide(obj.seal[0]);
    hide(obj.seal[1]);
    wrap(lines.slice(0, 2).join(' · '), WRAP, 3, rows);
    for (let i = 0; i < 3; i++) {
      if (i < rows.length) put(obj.preview[i], rows[i], 50, 424 + i * 22);
      else hide(obj.preview[i]);
    }
    return 0;
  }
  for (let i = 0; i < 3; i++) hide(obj.preview[i]);
  end_tally(g, tally.tot);
  end_tally_shown(tally.tot, e, tally.shown);
  put(obj.panel_title, WORD_TALLY_TITLE, 50, 415);
  for (let i = 0; i < TALLY_N; i++) {
    const text = '' + tally.shown[i];
    const x = 50 + i * 120;
    put(obj.count[i], text, x, 430);
    put(obj.word[i], end_lines_tally_word(i, tally.shown[i]), x + text.length * PIXEL_W + 8, 440);
    if (tally.tot[i] > 0 && e > TALLY_FROM[i] && e < TALLY_TO[i] + 200) tally_mark(view, x, text.length * PIXEL_W);
  }
  wrap(lines[0], WRAP, 2, rows);
  for (let i = 0; i < 2; i++) {
    if (i < rows.length) put(obj.seal[i], rows[i], 50, 459 + i * 16);
    else hide(obj.seal[i]);
  }
  return 1;
}

// ---------- the sealed screen ----------
export function sealed_hide() {
  hide(obj.top);
  hide(obj.line);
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
    mx += 16 + ('' + n).length * 9 + 6;
  }
}

// Paints the sealed screen: the ground, the lines of the outcome, the Bay's three places, the Bay's line. Returns nothing; the words stand on the labels.
export function sealed_show(view, hart, g) {
  sealed_hide();
  sealed_back(view);
  screen_hide_message();
  const rep = g.report;
  lv.obj_set_pos(obj.top, 0, 0);
  put(obj.top_title, end_lines_title(rep.n), PAD + 2, (BAR_H - 16) >> 1);
  lv.obj_set_pos(obj.line, 0, BAR_H + VIEW_H);
  put(obj.line_back, '<- menu', SCREEN_W - PAD - 7 * LETTER_W, (LINE_H - 8) >> 1);
  end_lines_outcome(rep, rep.sealed >= 0 ? g.bay.pod_n[rep.sealed] : 0, outcome);
  let y = 46;
  put(obj.why, WORD_WHY_ENDED, 22, y);
  y += 24;
  if (outcome.gave !== '') { put(obj.gave, outcome.gave, 22, y); y += 24; }
  y += 4;
  put(obj.head, outcome.head, 22, y - 2);
  colour(obj.head, rep.kind === REP_KEPT ? COL.amber : COL.bone);
  y += 34;
  for (let i = 0; i < outcome.lines.length && i < LINE_N; i++) { put(obj.text[i], outcome.lines[i], 22, y); y += 24; }
  y += rep.kind === REP_SEALED && outcome.lines.length < 2 ? 2 : (rep.kind === REP_SEALED ? 0 : 10);
  const none = (rep.kind === REP_EMPTY || rep.kind === REP_WAITED) && g.bay.n < BAY;
  if (g.bay.n > 0 || none) {
    for (let i = 0; i < BAY; i++) crate_show(view, hart, g, i, 24 + i * 140, y, none && i === g.bay.n);
    y += 84;
  }
  if (g.bay.n > 0) {
    put(obj.bay, end_lines_bay(g.bay.n), 22, y);
    y += 24;
    put(obj.station, end_lines_station(), 22, y);
    y += 34;
  } else y += 10;
  if (rep.kind !== REP_WAITED) {   // the world turned meanwhile (its own lines, for a night passed at the end, are the notes of the message box)
    put(obj.turn_head, end_lines_turn_head(), 22, y);
    put(obj.turn, end_lines_turn(g.days), 22, y + 22);
  }
}

