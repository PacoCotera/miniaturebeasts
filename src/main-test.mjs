// What the played tests and the stills scripts read and call on the page (window.__mbw), kept out of main.mjs. main.mjs loads this file
// only when the page is served from this machine (the tests' own server, 127.0.0.1): the page on the web host never fetches it and exposes
// nothing. `ctx` is what main.mjs lends it: the game in play as functions, since main.mjs replaces its game when another is begun.
import { FEAT_SLAB } from './data/hold.mjs';
import { CARD_NAMES } from './data/cards.mjs';
import { game_here, game_set_pos, game_light_spend, game_emit, game_events_clear } from './state/game.mjs';
import { slab_x_now, slab_y_now, podw_put, podw_set_id, podw_set_buried } from './state/hold.mjs';
import { IDK_RETURNED, GS_NONE, HOW_GROUND } from './data/hold.mjs';
import { weather_clear, weather_band_set, weather_bank_set } from './state/weather.mjs';
import { piece_set_ch, piece_set_full, piece_set_read, piece_warm_add, piece_tuft_add } from './state/pieces.mjs';
import { hold_mat_add } from './rules/hold.mjs';
import { MAP_W } from './data/expedition.mjs';
import { SCOPE_PLACE } from './data/strike.mjs';
import { dock_set_out } from './state/dock.mjs';
import {
  strike_pass_set, strike_stray_set, strike_stray_clear, strike_ps_set, strike_ps_clear, strike_ms_set, strike_ms_clear, strike_skull_set,
} from './state/strike.mjs';
import { lines_goal } from './ui/lines.mjs';
import { cargo_is_open, cargo_is_end } from './ui/cargo.mjs';
import { log_is_open } from './ui/log.mjs';
import { menu_is_open } from './ui/menu.mjs';
import { map_is_open, map_size, map_cursor } from './ui/map.mjs';
import { card_is_up, card_raise } from './ui/card.mjs';
import { end_tally_open } from './ui/end.mjs';
import { faces_is_open } from './main-faces.mjs';
import { fx_press, fx_look, fx_age } from './main-fx.mjs';
import { pan_frac, pan_active } from './input/pan.mjs';
import { platform_expose, platform_now, platform_reduced_motion, platform_store_get } from './platform/browser.mjs';
import { game_cr_clear, game_cr_add } from './state/creature.mjs';
import { game_cr_face } from './state/creature-turn.mjs';
import { game_cr_ease_set, game_cr_crowd_set } from './state/creature-routine.mjs';
import { cr_spec } from './state/creature-fixture.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

// The slabs of the place in play as [x, y, what is left] each, where they lie now.
function look_slabs(game, held, here) {
  if (game.slot < 0) return [];
  const lv = held.lv[game.slot];
  const out = [];
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_SLAB) continue;
    out.push([slab_x_now(here.slab, s, lv.feat_x[s]), slab_y_now(here.slab, s, lv.feat_y[s]), here.slab.left[s]]);
  }
  return out;
}

// The wild Loikas, the named and the fed, her pods in the place and in the case.
function look_loikas(game, here) {
  return {
    cr: Array.from({ length: here.cr_n }, (_, i) => [here.cr_id[i], here.cr_x[i], here.cr_y[i], here.cr_face[i]]),
    named: Array.from({ length: game.night.met_n }, (_, i) => game.night.met_id[i]),
    fed: Array.from({ length: game.night.fed_n }, (_, i) => game.night.fed_id[i]),
    hers: Array.from({ length: here.pod.n }, (_, i) => [here.pod.loika[i], here.pod.x[i], here.pod.y[i], here.pod.bx[i], here.pod.by[i]])
      .filter((q) => q[0] >= 0),
    case_hers: Array.from({ length: game.hold.pod_n }, (_, i) => game.hold.pod_loika[i]).filter((q) => q >= 0),
    confirm: game.night.confirm,
  };
}

// The dock: seated, the Station's count taken, the Probe's plates between and in an expedition, the carried mibis.
function look_dock(game) {
  return {
    seated: game.dock.seated, dock_seen: game.dock.dock_seen, probe_seen: game.dock.probe_seen, shield: game.dock.shield,
    exp_shield: game.dock.exp_shield, exp_smax: game.dock.exp_smax,
    crates: Array.from({ length: game.bay.n }, (_, i) => [game.bay.num[i], game.bay.pod_n[i]]),
  };
}

// The screens that are open and what they hold.
function look_screens(game) {
  return {
    case_open: cargo_is_open(), pods_in_case: game.hold.pod_n, bay: game.bay.n, exp_n: game.exp_n, report: game.report.kind,
    pages: game.pages,
    menu: menu_is_open(), map_open: map_is_open(), map_size: map_size(), map_cursor: map_cursor(), face: faces_is_open(),
    end_case: cargo_is_end(),
    log_open: log_is_open(), log_rows: game.book.n, card_up: card_is_up(),
    hold_pods: game.hold.pod_n,
  };
}

// What the played tests read from the page: the game as it stands, as plain numbers and lists.
function look_state(ctx) {
  const { game, held, rec } = ctx.play;
  const { status, scene, pan } = ctx;
  const here = game_here(game);
  const bare_n = game.slot >= 0 ? held.lv[game.slot].feat_n : 0;
  return {
    x: game.x, y: game.y, facing: game.facing, why: game.last_why, presses: game.presses, moves: game.moves,
    seen: Array.from(here.seen), walked: here.walked, carry: game.carry, bare: Array.from(here.bare.subarray(0, bare_n)), calls: game.calls,
    check: status.check, msg: status.msg_kind, goal: lines_goal(status),
    hold: Array.from(game.hold.mat),
    pods: Array.from({ length: here.pod.n }, (_, i) => [here.pod.x[i], here.pod.y[i], here.pod.out[i], here.pod.hid[i], here.pod.bur[i]]),
    slabs: look_slabs(game, held, here),
    ...look_screens(game),
    peek: ctx.play.peeking, pan: pan_active(pan) === 1 ? pan_frac(pan, platform_now()) : 0, pan_dir: pan.dir, walk: scene.walk,
    phase: game.phase, cell: game.cell,
    cursor: game.cursor, spent: game.spent, days: game.days, level: status.level,
    crossings: game.crossings, rev: Array.from(game.rev), been: Array.from(game.been),
    ...look_loikas(game, here),
    seed: rec.seed, places: held.n, saved: (platform_store_get(ctx.store_key) || '').length,
    fx: fx_look(platform_now()),
    ...look_dock(game),
  };
}

// The emit tool: the hold takes n of supply k and the take's event goes through the event-to-effect table as a press's would (what a slab
// left, a pod taken, a feeding).
function emit_tool(ctx, kind, a, b, k, n) {
  const { game, held } = ctx.play;
  if (n > 0) hold_mat_add(game, k, n);
  game_events_clear(game);
  game_emit(game, kind, a, b);
  fx_press(game, held.lv[game.slot], platform_now(), 1 - platform_reduced_motion());
  ctx.redraw();
}

// The place's wild Loikas stood where a recording of the reference has them ([id, x, y, face] each), to compare how she is drawn at the
// reference's own positions. A row may add her ease and the stay's count ([id, x, y, face, ease, crowd]), for the stills of the bottom
// line's ease words.
function stand_tool(ctx, list) {
  const { game } = ctx.play;
  game_cr_clear(game);
  for (const c of list) {
    const i = game_cr_add(game, cr_spec({ id: c[0], x: c[1], y: c[2] }));
    game_cr_face(game, i, c[3]);
    if (c.length > 4) {
      game_cr_ease_set(game, i, c[4], 0);
      game_cr_crowd_set(game, i, c[5]);
    }
  }
  ctx.redraw();
}

// The map's own strike and the skulls of a weather still: the warned strike (none unless `aimed` names a cell) and the cells that hold one.
function map_strike_tool(strike, still) {
  strike_ms_clear(strike);
  if (still.aimed !== undefined) strike_ms_set(strike, still.aimed, (still.acts || 0) + 1);
  for (const cell of still.skull || []) strike_skull_set(strike, cell);
}

// The band and the bank laid where a still wants them ({ band: [x, dir, t], bank: [x, y, at], warned: [x, y], stray: [x, y], aimed: cell,
// skull: [cells], acts }; a missing part clears it, the skulls only add), as the reference page's own state is set for the same still.
// warned: a strike of this place waiting for the next action; stray: one aimed at that tile of it; aimed: the map's warned strike on that
// cell; skull: the cells the Probe broke in.
function weather_tool(ctx, w) {
  const { game } = ctx.play;
  weather_clear(game.weather);
  strike_ps_clear(game.strike, game.cell);
  strike_stray_clear(game.strike);
  map_strike_tool(game.strike, w);
  if (w.warned) strike_ps_set(game.strike, game.cell, w.warned[0], w.warned[1], (w.acts || 0) + 1, 0);
  if (w.stray) strike_stray_set(game.strike, (w.acts || 0) + 1, SCOPE_PLACE, game.cell, w.stray[0], w.stray[1]);
  if (w.band) weather_band_set(game.weather, w.band[0], w.band[1], w.band[2]);
  if (w.bank) weather_bank_set(game.weather, w.bank[0], w.bank[1], 0, 0, w.bank[2]);
  game.acts = w.acts || 0;
  ctx.redraw();
}

// A returned pod lying hidden and buried on tile (x, y) of the place in play, as the first visit to its place leaves it
// (rules/dock-return.mjs): the played test of the buried pod puts one where a Call can reach it.
function bury_tool(ctx, x, y) {
  const { game } = ctx.play;
  const p = game_here(game).pod;
  podw_put(p, x, y, 0, HOW_GROUND);
  podw_set_id(p, p.n - 1, LOIKA_KIND, IDK_RETURNED, 0, 1, 0, GS_NONE);
  podw_set_buried(p, p.n - 1, 1, 1);
  ctx.redraw();
}

// One plate left, the band over his column, the pass warned and a stray aimed at his tile for the next action: the next press takes the
// last
// plate (the played test of the dark Probe).
function dark_tool(ctx) {
  const { game } = ctx.play;
  dock_set_out(game.dock, 1, 3);
  weather_clear(game.weather);
  weather_band_set(game.weather, (game.cell % MAP_W) - 1, 1, 0);
  strike_pass_set(game.strike, 1);
  strike_stray_set(game.strike, game.acts + 1, SCOPE_PLACE, game.cell, game.x, game.y);
  ctx.redraw();
}

// What a place keeps of its pieces, set from the lists of pieces_tool.
function pieces_set(here, w) {
  const each = (list, put) => { if (list) for (const c of list) put(c); };
  each(w.ch, (c) => piece_set_ch(here.piece, c[0], c[1]));
  each(w.full, (c) => piece_set_full(here.piece, c[0], c[1]));
  each(w.read, (c) => piece_set_read(here.piece, c[0], c[1]));
  each(w.warm, (id) => piece_warm_add(here.piece, id));
  each(w.tuft, (c) => piece_tuft_add(here.piece, here.fruit, c[0], c[1]));
}

// The place's pieces set where a still wants them ({ lift: every tile lifted, calm: no weather, at: [x, y] the explorer's tile, ch: [[slot, charge]], full: [[slot, 0 | 1]], read: [[slot, turn]], warm: [stone numbers], tuft: [[x, y]] }), as the reference page's own state is set for the same still.
function pieces_tool(ctx, w) {
  const game = ctx.play.game;
  const here = game_here(game);
  if (w.lift) here.seen.fill(0xffffffff);
  if (w.calm) weather_clear(game.weather);
  if (w.at) {
    game_set_pos(game, w.at[0], w.at[1]);
    ctx.play.cams[game.slot].ix = -1;   // the next picture is the camera's first look in this place
  }
  pieces_set(here, w);
  ctx.redraw();
  const lv = ctx.play.held.lv[game.slot];
  // the place's list, to say which slot is which piece
  return Array.from({ length: lv.feat_n }, (_, s) => [lv.feat_kind[s], lv.feat_id[s], lv.feat_x[s], lv.feat_y[s]]);
}

// What the stills scripts call on the page.
function test_tools(ctx) {
  return {
    // the tally began ms ago and runs on the clock from there (-1: leave it)
    tally: (ms) => { if (ms >= 0) end_tally_open(platform_now() - ms, 0); ctx.redraw(); },
    // the dusk, night or dawn card is up, as a press that crosses into it raises it
    card: (name) => { card_raise(CARD_NAMES.indexOf(name)); ctx.redraw(); },
    spend: (n) => { game_light_spend(ctx.play.game, n); ctx.redraw(); },   // the day's light passes without an act
    age: (ms) => { fx_age(ms); ctx.redraw(); },   // what is showing is made ms older
    emit: (kind, a, b, k, n) => emit_tool(ctx, kind, a, b, k, n),
    stand: (list) => stand_tool(ctx, list),
    weather: (w) => weather_tool(ctx, w),
    bury: (x, y) => bury_tool(ctx, x, y),
    dark: () => dark_tool(ctx),
    pieces: (w) => pieces_tool(ctx, w),
  };
}

// ctx: { play: main's record of the game in play (main-scene.mjs), status, scene, pan, redraw: () => void, store_key: the save's key }
export function test_expose(ctx) {
  platform_expose(() => look_state(ctx), test_tools(ctx));
}
