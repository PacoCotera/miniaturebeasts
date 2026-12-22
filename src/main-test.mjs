// What the played tests and the stills scripts read and call on the page (window.__mbw), kept out of main.mjs. main.mjs loads this file
// only when the page is served from this machine (the tests' own server, 127.0.0.1): the page on the web host never fetches it and exposes
// nothing. `ctx` is what main.mjs lends it: the game in play as functions, since main.mjs replaces its game when another is begun.
import { FEAT_SLAB } from './data/hold.mjs';
import { CARD_NAMES } from './data/cards.mjs';
import { MSG_CASSETTE_CARD } from './data/codes.mjs';
import { cassette_set, cassette_put, cassette_take } from './state/cassette.mjs';
import { game_set_msg, game_here, game_set_pos, game_light_spend, game_emit, game_events_clear } from './state/game.mjs';
import { slab_x_now, slab_y_now, podw_put, podw_set_id, podw_set_buried } from './state/hold.mjs';
import { IDK_RETURNED, GS_NONE, HOW_GROUND } from './data/hold.mjs';
import { weather_clear, weather_band_set, weather_bank_set } from './state/weather.mjs';
import { piece_set_ch, piece_set_full, piece_set_read, piece_warm_add, piece_tuft_add } from './state/pieces.mjs';
import { hold_mat_add } from './rules/hold.mjs';
import { MAP_W } from './data/expedition.mjs';
import { SCOPE_PLACE } from './data/strike.mjs';
import { night_is_routine } from './state/night.mjs';
import { dock_set_out, dock_in_new } from './state/dock.mjs';
import { station_in_read } from './platform/station-old-in.mjs';
import { dock_plan_take } from './rules/dock.mjs';
import { own_marks_new } from './state/own-marks.mjs';
import { station_plan_mark, station_plan_target } from './platform/station-old-plan.mjs';
import {
  strike_pass_set, strike_stray_set, strike_stray_clear, strike_ps_set, strike_ps_clear, strike_ms_set, strike_ms_clear, strike_skull_set,
} from './state/strike.mjs';
import { lines_goal } from './ui/lines.mjs';
import { cargo_is_open, cargo_is_end } from './ui/cargo.mjs';
import { log_is_open } from './ui/log.mjs';
import { menu_is_open } from './ui/menu.mjs';
import { map_is_open, map_size, map_cursor, map_picking } from './ui/map.mjs';
import { card_is_up, card_raise } from './ui/card.mjs';
import { end_tally_open } from './ui/end.mjs';
import { faces_is_open } from './main-faces.mjs';
import { fx_press, fx_look, fx_age } from './main-fx.mjs';
import { pan_frac, pan_active } from './input/pan.mjs';
import { platform_expose, platform_now, platform_reduced_motion, platform_store_get } from './platform/browser.mjs';
import { game_cr_clear, game_cr_add, game_cr_remove_at } from './state/creature.mjs';
import { game_cr_face } from './state/creature-turn.mjs';
import { game_cr_ease_set, game_cr_crowd_set } from './state/creature-routine.mjs';
import { cr_spec } from './state/creature-fixture.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

// The slabs of the place in play as [x, y, what is left] each, where they lie now.
function look_slabs(game, held, here) {
  if (game.slot < 0) return [];
  const lv = held.lv[game.slot];
  const out = [];
  for (let feature_i = 0; feature_i < lv.feat_n; feature_i++) {
    if (lv.feat_kind[feature_i] !== FEAT_SLAB) continue;
    out.push([
      slab_x_now(here.slab, feature_i, lv.feat_x[feature_i]),
      slab_y_now(here.slab, feature_i, lv.feat_y[feature_i]),
      here.slab.left[feature_i],
    ]);
  }
  return out;
}

// The wild Loikas, the named and the fed, her pods in the place and in the case.
function look_loikas(game, here) {
  return {
    cr: Array.from({ length: here.cr_n }, (_, i) => [here.cr_id[i], here.cr_x[i], here.cr_y[i], here.cr_face[i]]),
    hide: Array.from({ length: here.cr_n }, (_, i) => here.cr_hide[i]),   // the actions each has left in a hole
    // what a Rupar left: [kind, cell, x, y] each
    dug: Array.from({ length: game.dug.count }, (_, i) => [game.dug.kind[i], game.dug.cell[i], game.dug.x[i], game.dug.y[i]]),
    named: Array.from({ length: game.night.met_n }, (_, i) => game.night.met_id[i])
      .filter((id) => night_is_routine(game.night, id) === 1),
    fed: Array.from({ length: game.night.fed_n }, (_, i) => game.night.fed_id[i]),
    hers: Array.from({ length: here.pod.count }, (_, i) => [here.pod.loika[i], here.pod.x[i], here.pod.y[i], here.pod.bx[i],
      here.pod.by[i]])
      .filter((slot) => slot[0] >= 0),
    case_hers: Array.from({ length: game.hold.pod_n }, (_, i) => game.hold.pod_loika[i]).filter((slot) => slot >= 0),
    confirm: game.night.confirm,
    // the idle beats in hand: [id, kind, plant x, plant y, go (ms), began (ms), his action it began at]
    beats: Array.from({ length: game.beat.used }, (_, slot) => slot).filter((slot) => game.beat.on[slot] === 1).map((slot) => [
      game.beat.id[slot], game.beat.kind[slot], game.beat.plant_x[slot], game.beat.plant_y[slot], game.beat.go[slot],
      game.beat.at[slot], game.beat.act[slot]]),
  };
}

// The dock: seated, the Station's count taken, the Probe's plates between and in an expedition, the carried mibis.
function look_dock(game) {
  return {
    seated: game.dock.seated, dock_seen: game.dock.dock_seen, probe_seen: game.dock.probe_seen, shield: game.dock.shield,
    exp_shield: game.dock.exp_shield, exp_smax: game.dock.exp_smax,
    crates: Array.from({ length: game.bay.count }, (_, i) => [game.bay.num[i], game.bay.pod_n[i]]),
  };
}

// The screens that are open and what they hold.
function look_screens(game) {
  return {
    case_open: cargo_is_open(), pods_in_case: game.hold.pod_n, bay: game.bay.count, exp_n: game.exp_n, report: game.report.kind,
    pages: game.pages,
    menu: menu_is_open(), map_open: map_is_open(), map_size: map_size(), map_cursor: map_cursor(), face: faces_is_open(),
    end_case: cargo_is_end(), map_pick: map_picking(), target: game.target,
    own_marks: Array.from({ length: game.own_marks.count }, (_, i) => [
      game.own_marks.cell[i], game.own_marks.tile_x[i], game.own_marks.tile_y[i], game.own_marks.shape[i]]),
    log_open: log_is_open(), log_rows: game.book.count, card_up: card_is_up(),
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
    check: status.check, msg: status.msg_kind, goal: lines_goal(status), ring: status.wl.ring, ring_her: status.her,
    paws: Array.from({ length: status.paw_n }, (_, k) => [status.paw_x[k], status.paw_y[k], status.paw_age[k]]),
    hold: Array.from(game.hold.mat),
    pods: Array.from({ length: here.pod.count }, (_, i) => [here.pod.x[i], here.pod.y[i], here.pod.out[i], here.pod.hid[i],
    here.pod.bur[i]]),
    slabs: look_slabs(game, held, here),
    ...look_screens(game),
    peek: ctx.play.peeking, pan: pan_active(pan) === 1 ? pan_frac(pan, platform_now()) : 0, pan_dir: pan.dir, walk: scene.walk,
    phase: game.phase, cell: game.cell,
    place_w: game.slot >= 0 ? held.lv[game.slot].grid.width : 0, place_h: game.slot >= 0 ? held.lv[game.slot].grid.height : 0,
    cursor: game.cursor, spent: game.spent, days: game.days, level: status.level,
    crossings: game.crossings, rev: Array.from(game.rev), been: Array.from(game.been),
    ...look_loikas(game, here),
    land: held.slot, land_now: rec.land_now, ahead: status.ahead, ahead_slot: status.ahead_slot, start: game.start_cell,
    seed: rec.seed, places: held.n, saved: (platform_store_get(ctx.store_key) || '').length,
    fx: fx_look(platform_now()),
    ...look_dock(game),
    partner: [game.partner, here.pt_x, here.pt_y, here.pt_stay, status.pt_name, status.check],
  };
}

// The emit tool: the hold takes n of supply k and the take's event goes through the event-to-effect table as a press's would (what a slab
// left, a pod taken, a feeding).
function emit_tool(ctx, event, k, count) {
  const { game, held } = ctx.play;
  if (count > 0) hold_mat_add(game, k, count);
  game_events_clear(game);
  game_emit(game, event.kind, event.first, event.second);
  fx_press(game, held.lv[game.slot], platform_now(), 1 - platform_reduced_motion());
  ctx.redraw();
}

// The place's wild Loikas stood where a recording of the reference has them ([id, x, y, face] each), to compare how she is drawn
// at the reference's own positions. A row may add her ease and the stay's count ([id, x, y, face, ease, crowd]), for the stills
// of the bottom line's ease words. A row may end with her kind and her state ([id, x, y, face, ease, crowd, sp, st]: a Rupar eating).
function stand_tool(ctx, list) {
  const { game } = ctx.play;
  game_cr_clear(game);
  for (const place of list) {
    const i = game_cr_add(game, cr_spec({ id: place[0], x: place[1], y: place[2], sp: place[6] || 0, st: place[7] || 0 }));
    game_cr_face(game, i, place[3]);
    if (place.length > 4) {
      game_cr_ease_set(game, i, place[4], 0);
      game_cr_crowd_set(game, i, place[5]);
    }
  }
  ctx.redraw();
}

// The place with only its Loikas, each as she was made (her haunts, her hearing and her routine kept): the recorder's fixture for the
// Loika replays (parity/record-ref-5.mjs keeps the cell's wild Loikas and takes every other kind out), so a creature of another kind
// does not stand on the way a Loika walks or on the tile he steps to.
function alone_tool(ctx) {
  const { game } = ctx.play;
  const here = game_here(game);
  for (let i = here.cr_n - 1; i >= 0; i--) if (here.cr_sp[i] !== LOIKA_KIND) game_cr_remove_at(game, game.cell, i);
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
function weather_tool(ctx, weather) {
  const { game } = ctx.play;
  weather_clear(game.weather);
  strike_ps_clear(game.strike, game.cell);
  strike_stray_clear(game.strike);
  map_strike_tool(game.strike, weather);
  if (weather.warned) strike_ps_set(game.strike, {
    cell: game.cell, x: weather.warned[0], y: weather.warned[1], at: (weather.acts || 0) + 1, peak: 0,
  });
  if (weather.stray) strike_stray_set(game.strike, {
    at: (weather.acts || 0) + 1, scope: SCOPE_PLACE, cell: game.cell, x: weather.stray[0], y: weather.stray[1],
  });
  if (weather.band) weather_band_set(game.weather, weather.band[0], weather.band[1], weather.band[2]);
  if (weather.bank) weather_bank_set(game.weather, { x: weather.bank[0], y: weather.bank[1], dx: 0, dy: 0, at: weather.bank[2] });
  game.acts = weather.acts || 0;
  ctx.redraw();
}

// A returned pod lying hidden and buried on tile (x, y) of the place in play, as the first visit to its place leaves it
// (rules/dock-return.mjs): the played test of the buried pod puts one where a Call can reach it.
function bury_tool(ctx, x, y) {
  const { game } = ctx.play;
  const pod = game_here(game).pod;
  podw_put(pod, x, y, 0, HOW_GROUND);
  podw_set_id(pod, pod.count - 1, { sp: LOIKA_KIND, idk: IDK_RETURNED, ida: 0, idb: 1, name: 0, gs: GS_NONE });
  podw_set_buried(pod, pod.count - 1, 1, 1);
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
  strike_stray_set(game.strike, { at: game.acts + 1, scope: SCOPE_PLACE, cell: game.cell, x: game.x, y: game.y });
  ctx.redraw();
}

// What a place keeps of its pieces, set from the lists of pieces_tool.
function pieces_set(here, spec) {
  const each = (list, put) => { if (list) for (const cell of list) put(cell); };
  each(spec.ch, (cell) => piece_set_ch(here.piece, cell[0], cell[1]));
  each(spec.full, (cell) => piece_set_full(here.piece, cell[0], cell[1]));
  each(spec.read, (cell) => piece_set_read(here.piece, cell[0], cell[1]));
  each(spec.warm, (id) => piece_warm_add(here.piece, id));
  each(spec.tuft, (cell) => piece_tuft_add(here.piece, here.fruit, cell[0], cell[1]));
}

// The place's pieces set where a still wants them ({ lift: every tile lifted, calm: no weather, at: [x, y] the explorer's tile, ch: [[slot,
// charge]], full: [[slot, 0 | 1]], read: [[slot, turn]], warm: [stone numbers], tuft: [[x, y]] }), as the reference page's own state
// is set for the same still.
function pieces_tool(ctx, spec) {
  const game = ctx.play.game;
  const here = game_here(game);
  if (spec.lift) here.seen.fill(0xffffffff);
  if (spec.calm) weather_clear(game.weather);
  if (spec.at) {
    game_set_pos(game, spec.at[0], spec.at[1]);
    game.cam.ix = -1;   // the next picture is the camera's first look in this place
  }
  pieces_set(here, spec);
  ctx.redraw();
  const lv = ctx.play.held.lv[game.slot];
  // the place's list, to say which slot is which piece
  return Array.from({ length: lv.feat_n }, (_, feature_i) => [
    lv.feat_kind[feature_i], lv.feat_id[feature_i], lv.feat_x[feature_i], lv.feat_y[feature_i],
  ]);
}

// The plan a Station would leave at home, taken at lift, for the stills: the two acts of station-old-plan.mjs on a document the way the
// Station keeps it, read into dock_in as the adapter does and taken by dock_plan_take. `spec` is
// `{ marks: [[cell, x, y, shape]], target }`.
// The served test page has no Station to dock at, so this is the same path without the shared file.
function plan_tool(ctx, spec) {
  const doc = { wid: 'w1', st: { wid: 'w1', dockN: 1 }, companionId: 'c0', marks: [], target: -1 };
  const marks = own_marks_new();
  for (const mark of spec.marks || []) station_plan_mark(doc, marks, { cell: mark[0], x: mark[1], y: mark[2], shape: mark[3] });
  if (spec.target !== undefined) station_plan_target(doc, spec.target);
  const inn = dock_in_new();
  station_in_read(doc, 'c0', inn);
  dock_plan_take(ctx.play.game, inn);
  ctx.redraw();
}

// What the stills scripts call on the page.
function test_tools(ctx) {
  return {
    // the tally began ms ago and runs on the clock from there (-1: leave it)
    tally: (ms) => { if (ms >= 0) end_tally_open(platform_now() - ms, 0); ctx.redraw(); },
    // the dusk, night or dawn card is up, as a press that crosses into it raises it
    card: (name) => { card_raise(CARD_NAMES.indexOf(name)); ctx.redraw(); },
    // a cassette's card is up (the realm's one cassette is set to Hazel's looks), as ✓ on a cassette at a bed raises it
    cassette_card: (words, rare = false) => {
      const game = ctx.play.game;
      cassette_set(game.cassette, [{ owner: 0, looks: words, rare }]); game_set_msg(game, MSG_CASSETTE_CARD, 0, 0); ctx.redraw();
    },
    // the realm's set is rows [{ owner, looks, rare }], each on its tile [x, y] (null: not laid); `carried` lists those in the satchel
    // of the place the explorer is in, as the rule lays one at its owner's bed
    cassettes: (rows, tiles, carried = []) => {
      const game = ctx.play.game;
      cassette_set(game.cassette, rows);
      tiles.forEach((tile, k) => { if (tile) cassette_put(game.cassette, k, game.cell, tile[0], tile[1]); });
      carried.forEach((k) => cassette_take(game.cassette, k));   // these ride in the satchel, in the Case
      ctx.redraw();
    },
    spend: (amount) => { game_light_spend(ctx.play.game, amount); ctx.redraw(); },   // the day's light passes without an act
    age: (ms) => { fx_age(ms); ctx.redraw(); },   // what is showing is made ms older
    emit: (kind, first, second, k, count) => emit_tool(ctx, { kind, first, second }, k, count),
    stand: (list) => stand_tool(ctx, list),
    alone: () => alone_tool(ctx),
    weather: (weather) => weather_tool(ctx, weather),
    bury: (x, y) => bury_tool(ctx, x, y),
    dark: () => dark_tool(ctx),
    pieces: (spec) => pieces_tool(ctx, spec),
    plan: (spec) => plan_tool(ctx, spec),
  };
}

// ctx: { play: main's record of the game in play (main-scene.mjs), status, scene, pan, redraw: () => void, store_key: the save's key }
export function test_expose(ctx) {
  platform_expose(() => look_state(ctx), test_tools(ctx));
}
