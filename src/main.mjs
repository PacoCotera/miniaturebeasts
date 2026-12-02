// Boot, the frame loop and one press: input, then one rule, then what it made to the view. The game is written to the page's storage after
// every action, taken up again when the page loads, and an old save of his can be opened from a file.
import { baked_walk_load, baked_tiles_load, BAKED_OK } from './store/baked.mjs';
import { walkart_load, WALKART_OK } from './store/walkart.mjs';
import { hudart_load, HUDART_OK } from './store/hudart.mjs';
import { HUD_PIECES } from './data/hud.mjs';
import { set_build, SET_OK } from './store/set.mjs';
import { game_new, game_here, game_light_spend, game_cr_clear, game_cr_add, game_cr_face } from './state/game.mjs';
import { restore_write } from './state/restore.mjs';
import { resume_open } from './rules/resume.mjs';
import { expedition_press, expedition_status } from './rules/expedition.mjs';
import { seen_far_fill } from './rules/seen.mjs';
import { night_her_cancel } from './rules/night.mjs';
import { status_new } from './rules/status.mjs';
import { map_draw } from './render/map.mjs';
import { peek_draw } from './render/peek.mjs';
import { PHASE_PLACE, MAP_CELLS } from './data/expedition.mjs';
import { SET_NEW_SEED, SET_NEW_PLACES } from './data/sets.mjs';
import { WORD_LAND_NAME } from './data/words.mjs';
import { SAVE_WORDS, WORD_NOT_JSON, WORD_NOT_BAKED, WORD_NOT_HELD, WORD_STORED_UNREAD, WORD_OPENED } from './data/save-words.mjs';
import { save_new } from './store/save/record.mjs';
import { save_convert } from './store/save/convert.mjs';
import { codec_write, codec_read } from './store/save/codec.mjs';
import { leftout_line } from './store/save/leftout.mjs';
import { SAVE_OK, SAVE_REALM_REV, SAVE_BIOME_V } from './data/save-limits.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM, KEY_CASE, KEY_BACK } from './input/keys.mjs';
import { holdart_load, HOLDART_OK } from './store/holdart.mjs';   // the slab and the pods
import { FEAT_SLAB } from './data/hold.mjs';
import { ACT_CONFIRM, ACT_CASE, ACT_BACK } from './data/codes.mjs';
import {
  cargo_build, cargo_hide, cargo_show, cargo_is_open, cargo_is_end, cargo_open, cargo_open_end, cargo_close, cargo_key,
} from './ui/cargo.mjs';
// the field menu, the end of the expedition
import { menu_build, menu_is_open, menu_open, menu_close, menu_key, menu_far, menu_show, menu_hide } from './ui/menu.mjs';
import {
  end_build, end_case_show, end_case_hide, end_tally_open, end_tally_skip, end_tally_running, end_tally_set, sealed_show, sealed_hide,
} from './ui/end.mjs';
import { end_can_send, end_seals, end_far, end_run } from './rules/end.mjs';
import { PHASE_SEALED, ROW_END, ROW_CASE } from './data/end.mjs';
import { slab_x_now, slab_y_now } from './state/hold.mjs';
import { game_msg_clear } from './state/game.mjs';
import { camera_new, camera_follow } from './render/camera.mjs';
import { world_new, world_fill, world_draw } from './render/world.mjs';
import { veil_new, veil_make, veil_cover_load, VEIL_OK } from './render/veil.mjs';
import { light_load, LIGHT_OK } from './store/light.mjs';   // the day's light tables
import { light_new, light_set } from './render/light.mjs';
import { daystrip_load, DAYSTRIP_OK } from './store/daystrip.mjs';
import { creatureart_load, CREATUREART_OK } from './store/creatureart.mjs';   // the wild Loikas
import { screen_build, screen_show, screen_view_changed, screen_peek, screen_root } from './ui/screen.mjs';
import { lookart_load, LOOKART_OK } from './store/lookart.mjs';   // the peek's marks and the wind's
import { peek_new, peek_fill } from './rules/peek.mjs';
import { wind_at } from './rules/wind.mjs';
import { peek_line_build } from './ui/peek-line.mjs';
import { WIND_DIRS } from './data/wind.mjs';
import { WIND_MARK_SIZE } from './data/look.mjs';
import {
  platform_load, platform_view, platform_image, platform_fetch, platform_fetch_json, platform_screen, platform_keys, platform_frames,
  platform_expose, platform_now, platform_store_get, platform_store_set, platform_store_remove, platform_say, platform_file_text,
  platform_arrow_held,
} from './platform/browser.mjs';
import { APRON, BAR_H, SCREEN_W, SCREEN_H, VIEW_W, VIEW_H, EDGE_M, PLACE_MAX_W, PLACE_MAX_H, TILE, PEEK_MS, REPEAT_DELAY_MS, REPEAT_EVERY_MS } from './data/walk.mjs';
import { pan_new, pan_arm, pan_frac, pan_release, pan_tick, pan_end, pan_active } from './input/pan.mjs';
import { panview_draw } from './render/panview.mjs';

const BAKED = new URL('../baked/', import.meta.url).href;   // beside src/, whatever the page's own address
const STORE_KEY = 'mbrw-companion-save-1';   // the rewrite's own keys: the game on the same site keeps its saves under others
const NOTE_KEY = 'mbrw-companion-leftout-1';

let game = game_new();
const status = status_new();
let cams = [];
const world = world_new();   // what the place in play is drawn from (render/world.mjs)
let world_slot = -1;         // the place it holds, -1 for none
const loaded = { places: [], set: null, art: null, hud: null, look: null, realm: null, strip: null, blocked: null, seeds: [] };
const peek_items = peek_new();   // what the peek marks: the things still to take in the place in play
let held = null;   // the places the rules read (store/set.mjs)
// the save record of the game being played: written from the game after every action, and the home of what the game does not model
let rec = null;
const scene = { g: game, lv: null, st: status, veil: veil_new(), hold_art: null, walk: 0 };   // walk: 1 while the last step was one of a held arrow (the pawn is drawn standing)
const pan = pan_new();   // the edge peek: an arrow held against a refused step slides the view that way (input/pan.mjs)
const far = new Uint8Array((PLACE_MAX_W + 2 * EDGE_M) * (PLACE_MAX_H + 2 * EDGE_M));
let view = null;
let ready = false;
let peeking = 0;   // Call is held long enough: the whole place is shown (render/peek.mjs) until it is let go

// The palette of the place, written where LVGL reads it: blue, green, red, opaque.
function palette_set(rgb) {
  for (let i = 0; i < 256; i++) {
    view.palette[i * 4] = rgb[i * 3 + 2];
    view.palette[i * 4 + 1] = rgb[i * 3 + 1];
    view.palette[i * 4 + 2] = rgb[i * 3];
    view.palette[i * 4 + 3] = 255;
  }
}

// The one place in play is drawn from one record, filled again when he comes into another place.
function world_get(slot) {
  if (world_slot !== slot) {
    world_fill(world, loaded.places[slot], loaded.set);
    world_slot = slot;
  }
  return world;
}

// What a press changed goes to the picture and to the words.
function place_redraw() {
  const lv = held.lv[game.slot];
  const world = world_get(game.slot);
  const cam = cams[game.slot];
  scene.lv = lv;
  light_set(scene.light, status.level);   // the clock's light for this picture
  seen_far_fill(game, lv, far);
  veil_make(scene.veil, far, lv.grid.w + 2 * EDGE_M, lv.grid.h + 2 * EDGE_M);
  camera_follow(cam, world.pic_w, world.pic_h, game.x + APRON, game.y + APRON);
  const out = pan_active(pan) === 1 ? pan_frac(pan, platform_now()) : 0;
  if (out === 0) world_draw(view.pixels, world, loaded.set, loaded.art, cam, scene);
  else panview_draw(view.pixels, world, loaded.set, loaded.art, cam, pan.dir, out, scene, held, loaded.places, loaded.realm, game.slot);
}

// Is the explorer on the right half of the screen? Then the menu's box stands on the left (the reference puts it on the side away from
// him).
function pawn_right() {
  if (game.phase !== PHASE_PLACE) return 0;
  return (game.x + APRON) * TILE + (TILE >> 1) - cams[game.slot].x > (SCREEN_W >> 1) ? 1 : 0;
}

// The screen y of the foot of the explorer's tile (under the top bar), for the message box to keep clear of him; -1 when he is not in a place.
function pawn_foot() {
  if (game.phase !== PHASE_PLACE) return -1;
  return BAR_H + (game.y + APRON + 1) * TILE - cams[game.slot].y;
}

// The peek: the whole place and what is round it in the view, the wind alone on the bottom line.
function peek_redraw() {
  peek_fill(peek_items, game, held.lv[game.slot]);
  peek_draw(view.pixels, game, held, loaded.places, loaded.set, loaded.realm, loaded.art, loaded.look, peek_items);
  screen_peek(status, wind_at(rec.seed, game.cell, status.part));
}

// The walk or the map in the view, with the screen's words.
function world_redraw() {
  if (game.phase === PHASE_PLACE) place_redraw();
  else map_draw(view.pixels, loaded.realm, game, loaded.art);
  screen_show(status, WORD_LAND_NAME[loaded.realm.land[status.cell]], pawn_foot(), menu_is_open() ? 0 : 1);
}

function view_redraw() {
  expedition_status(status, game, held);
  status.send = end_can_send(game);
  if (game.phase === PHASE_SEALED && !cargo_is_open()) {   // the expedition has ended: its report, the crates of the Bay
    cargo_hide();
    end_case_hide();
    sealed_show(view.pixels, scene.hold_art, game, status);
    if (menu_is_open()) menu_show(view.pixels, 0, scene.hold_art); else menu_hide();
    screen_view_changed();
    return;
  }
  sealed_hide();
  if (cargo_is_open()) {   // the Case lies over the world: its face is painted into the same picture, its words on its own labels
    cargo_show(view.pixels, scene.hold_art, loaded.art, game, status.part);
    // from End expedition the tally takes the panel
    if (cargo_is_end()) end_case_show(view.pixels, game, platform_now(), end_can_send(game) === 1);
    else end_case_hide();
    menu_hide();
    screen_view_changed();
    return;
  }
  cargo_hide();
  end_case_hide();
  if (game.phase === PHASE_PLACE && peeking) peek_redraw();
  else world_redraw();
  if (menu_is_open()) menu_show(view.pixels, pawn_right(), scene.hold_art); else menu_hide();
  screen_view_changed();
}

// The game as it stands is written into the page's storage, after every key.
function game_save() {
  restore_write(rec, game, held);
  platform_store_set(STORE_KEY, codec_write(rec));
}

// The menu's keys: the row on the check button is done, back shuts it. End expedition works where the expedition was set out from; away
// from it the message says where the start lies and the menu stays open.
function menu_press(action) {
  if (action === ACT_BACK || action === ACT_CASE) {
    menu_close();
    game_msg_clear(game);
    return;
  }
  const row = menu_key(action, action === ACT_CONFIRM);
  if (row === ROW_CASE) { menu_close(); game_msg_clear(game); cargo_open(); }
  else if (row === ROW_END && menu_far(ROW_END) === 0) { menu_close(); cargo_open_end(); end_tally_open(platform_now()); }
  else if (row === ROW_END) end_far(game);
}

// The Case opened from End expedition: the check button skips the count-up while it counts, then ends the expedition; back goes to the menu
// again.
function end_case_press(action) {
  if (action === ACT_CONFIRM) {
    if (end_seals(game) === 1 && end_tally_skip(platform_now()) === 1) return;
    end_run(game, held);
    cargo_close();
  } else if (action === ACT_BACK || action === ACT_CASE) {
    cargo_close();
    menu_open(game, 0);
  } else cargo_key(game, action);
}

// One press: the key is an action, the rule answers, what it made goes to the view. The Case opens and shuts without spending anything;
// open, the pad moves its brackets. Back opens the menu (End expedition, the Case), and closes whatever is open.
function on_key(key) {
  const action = keys_action(key);
  if (action === 0 || !ready || peeking) return;   // while the place is peeked at, the other keys are consumed
  pan_release(pan, platform_now());   // another key ends the edge peek (it eases back), then acts as usual
  if (menu_is_open()) menu_press(action);
  else if (cargo_is_end()) end_case_press(action);
  else if (cargo_is_open()) case_press(action);
  else field_press(action);
  game_save();
  view_redraw();
}

// Call can be held where the field shows the place alone: no menu, no Case, no sealed report, no map.
function hold_can() {
  return ready && game.phase === PHASE_PLACE && !menu_is_open() && !cargo_is_open() && !peeking ? 1 : 0;
}

// The hold of Call begins (1) or ends (0): the peek shows the place and stops; no action, no light, no save.
function hold_set(on) {
  peeking = on === 1 && hold_can() === 1 ? 1 : 0;
  if (peeking === 1) pan_end(pan);
  view_redraw();
}

// A step of an arrow, the press (mode 0, drawn creeping) or one of its repeats (mode 1, drawn standing). Returns 1 when the walk may go on, 0 when it stops: the step was refused (the arrow held against it is the edge
// peek, the view slides that way: input/pan.mjs), or the keys are consumed by the peek. A step across a place's edge goes on walking in the next place. Any other screen takes the arrow as a press every time.
function arrow_step(key, mode) {
  if (!ready || peeking) return 0;
  const watch = hold_can();
  const cell = game.cell;
  const x = game.x;
  const y = game.y;
  if (watch === 1) scene.walk = mode;
  on_key(key);
  if (watch === 0) return 1;
  if (game.phase !== PHASE_PLACE) return 0;
  if (game.cell === cell && game.x === x && game.y === y) { pan_arm(pan, key - KEY_UP, game.cell, platform_now()); return 0; }
  return 1;
}

// The arrow comes up: the edge peek it holds eases back.
function arrow_up(key) { if (pan.dir === key - KEY_UP) pan_release(pan, platform_now()); }

// Is the place the edge peek began in still alone in the view?
function pan_here() {
  return game.phase === PHASE_PLACE && game.cell === pan.cell && !menu_is_open() && !cargo_is_open() && !peeking ? 1 : 0;
}

// Each frame while the edge peek is on: its clock, then the view as it stands.
function pan_frame(now) {
  if (pan_active(pan) === 0) return;
  pan_tick(pan, now, platform_arrow_held(pan.dir + KEY_UP), pan_here());
  view_redraw();
}

// The Case, open over the world: its key shuts it, the pad moves its brackets.
function case_press(action) {
  if (action === ACT_CASE || action === ACT_BACK) cargo_close(); else cargo_key(game, action);
}

// No screen open: the Case key opens the Case, back the menu; any other key is the expedition's, which a sealed one does not take.
function field_press(action) {
  const sealed = game.phase === PHASE_SEALED;
  if (action === ACT_CASE) cargo_open();
  else if (action === ACT_BACK) menu_open(game, sealed ? 1 : 0);
  else if (!sealed) expedition_press(game, held, action);
}

// polish 1: each piece of the top bar and bottom line as an image in the module's memory: { dsc, w, h } in the order of data/hud.mjs.
function hud_images(module) {
  const out = [];
  const hud = loaded.hud;
  for (let i = 0; i < HUD_PIECES; i++) out.push({ dsc: platform_image(module, hud.w[i], hud.h[i], hud.bgra[i]), w: hud.w[i], h: hud.h[i] });
  return out;
}

// the day strip's pictures as images in the module's memory (image descriptor handles).
function day_images(module) {
  const make = (p) => platform_image(module, p.w, p.h, p.bgra);
  return { frame: make(loaded.strip.frame), overlay: make(loaded.strip.overlay), strips: loaded.strip.strips.map(make) };
}

function check(err, what) {
  if (err !== BAKED_OK) throw new Error(what + ' is not whole (code ' + err + ')');
}

// What every game shares: the tile set, the art, the light. The places of a seed are loaded when a game starts (set_fetch).
async function load_files() {
  const walk = baked_walk_load(await platform_fetch_json(BAKED + 'walk.json'));
  check(walk.err, 'the walk table');
  loaded.blocked = walk.blocked;
  const tiles = baked_tiles_load(await platform_fetch_json(BAKED + 'tiles/ninja-test.json'),
    await platform_fetch(BAKED + 'tiles/ninja-test.atlas48.bin'), await platform_fetch(BAKED + 'tiles/ninja-test.sprites48.bin'));
  check(tiles.err, 'the tile set');
  const art = walkart_load(await platform_fetch_json(BAKED + 'walk-art.json'));
  if (art.err !== WALKART_OK) throw new Error('the walk art is not whole (code ' + art.err + ')');
  const hud = hudart_load(await platform_fetch_json(BAKED + 'hud-art.json'));   // polish 1: the reference's top-bar and bottom-line pieces
  if (hud.err !== HUDART_OK) throw new Error('the HUD art is not whole (code ' + hud.err + ')');
  loaded.hud = hud;
  const look = lookart_load(await platform_fetch_json(BAKED + 'look-art.json'));   // the peek's marks and the wind's
  if (look.err !== LOOKART_OK) throw new Error('the look art is not whole (code ' + look.err + ')');
  loaded.look = look;
  const hold_art = holdart_load(await platform_fetch_json(BAKED + 'hold-art.json'));   // the slab and the pods
  if (hold_art.err !== HOLDART_OK) throw new Error('the slab and pod art is not whole (code ' + hold_art.err + ')');
  scene.hold_art = hold_art.art;
  loaded.set = tiles.set;
  loaded.art = art.art;
  // the wild Loika's pictures (and the colour the palette lacked)
  const cr_art = creatureart_load(await platform_fetch_json(BAKED + 'creature-art.json'), loaded.art.palette);
  if (cr_art.err !== CREATUREART_OK) throw new Error('the creature art is not whole (code ' + cr_art.err + ')');
  loaded.art.loika = cr_art.art.loika;
  loaded.art.loika_dusk = cr_art.art.dusk;
  loaded.art.loika_night = cr_art.art.night;
  const light = light_load(await platform_fetch_json(BAKED + 'light.json'));
  if (light.err !== LIGHT_OK) throw new Error('the light tables are not whole (code ' + light.err + ')');
  scene.light = light_new(light.tables);
  if (veil_cover_load(await platform_fetch(BAKED + 'veil-cover.bin')) !== VEIL_OK) throw new Error('the veil table is not whole');
  const strip = daystrip_load(await platform_fetch_json(BAKED + 'day-strip.json'));
  if (strip.err !== DAYSTRIP_OK) throw new Error('the day strip is not whole (code ' + strip.err + ')');
  loaded.strip = strip;
  // the seeds an old save can be opened on
  try { loaded.seeds = (await platform_fetch_json(BAKED + 'seeds/index.json')).seeds; } catch (e) { loaded.seeds = []; }
}

// The places of a seed, as the rules read them: { err, world, places } from store/set.mjs. The new game's seed lives in baked/, the others
// in baked/seeds/<seed>/.
async function set_fetch(seed) {
  const dir = seed === SET_NEW_SEED ? BAKED : BAKED + 'seeds/' + seed + '/';
  const ids = seed === SET_NEW_SEED ? SET_NEW_PLACES : (await platform_fetch_json(dir + 'index.json')).places;
  const [realm, creatures, places] = await Promise.all([
    platform_fetch_json(dir + 'realm.json'), platform_fetch_json(dir + 'creatures.json'),
    Promise.all(ids.map((id) => platform_fetch_json(dir + 'places/' + id + '.json'))),
  ]);
  return set_build({ realm, creatures, places, blocked: loaded.blocked, sprites: loaded.set.sprites });
}

// A game on a seed's places, started from a record (a new game's record has nothing in it yet). Returns '' when it is on, else the words of
// what stopped it, and nothing has changed.
async function game_begin(seed, record) {
  if (seed !== SET_NEW_SEED && !loaded.seeds.includes(seed)) return WORD_NOT_BAKED;
  const set = await set_fetch(seed);
  if (set.err !== SET_OK) return WORD_NOT_BAKED;
  const next = game_new();
  if (resume_open(record, next, set.world) !== SAVE_OK) return WORD_NOT_HELD;
  game = next;
  scene.g = game;
  held = set.world;
  rec = record;
  loaded.realm = held.realm;
  loaded.places = set.places;
  world_slot = -1;
  cams = Array.from({ length: MAP_CELLS }, camera_new);
  return '';
}

function record_new(seed) {
  const record = save_new();
  record.seed = seed;
  record.began = Date.now();
  record.realm_rev = SAVE_REALM_REV;
  record.biome_v = SAVE_BIOME_V;
  return record;
}

// The page opens on what this browser kept of the last game, if it reads; else on a new game. A game that does not read is kept as it is,
// beside.
async function boot_game() {
  const text = platform_store_get(STORE_KEY);
  if (text !== null) {
    const back = codec_read(text);
    if (back.err === SAVE_OK && await game_begin(back.record.seed, back.record) === '') {
      const line = platform_store_get(NOTE_KEY);
      platform_say('leftout', line === null ? '' : line);
      return;
    }
    platform_store_set(STORE_KEY + '.unread', text);
    platform_store_remove(NOTE_KEY);
    platform_say('leftout', WORD_STORED_UNREAD);
  }
  const why = await game_begin(SET_NEW_SEED, record_new(SET_NEW_SEED));
  if (why !== '') throw new Error('the new game does not start: ' + why);
}

// An old save of his, as the text of the file he picked: converted (read-only, the file is never written), the game started from it, kept
// as the page's own game, and one line says what was left out.
async function open_old(text) {
  let old = null;
  try { old = JSON.parse(text); } catch (e) { old = null; }
  if (old === null || typeof old !== 'object') { platform_say('leftout', WORD_NOT_JSON); return; }
  const out = save_convert(old, Date.now());
  if (out.err !== SAVE_OK) { platform_say('leftout', SAVE_WORDS[out.err]); return; }
  const why = await game_begin(out.record.seed, out.record);
  if (why !== '') { platform_say('leftout', why); return; }
  const line = leftout_line(out.record, out.dropped, held);
  platform_say('leftout', WORD_OPENED + line);
  platform_store_set(NOTE_KEY, WORD_OPENED + line);
  game_save();
  view_redraw();
}

// The pad's buttons and the codes they send.
const PAD_KEYS = {
  up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM, case: KEY_CASE, back: KEY_BACK,
};

async function boot() {
  const module = await platform_load();
  view = platform_view(module, VIEW_W, VIEW_H);
  await load_files();
  await boot_game();
  palette_set(loaded.art.palette);
  const hud = hud_images(module);
  screen_build(view.image, hud, day_images(module));
  peek_line_build(screen_root(), Array.from({ length: WIND_DIRS }, (_, d) => platform_image(module, WIND_MARK_SIZE, WIND_MARK_SIZE, loaded.look.wind[d])));
  cargo_build(hud);
  menu_build();
  end_build(hud);
  view_redraw();
  const frame = platform_screen(module, document.getElementById('screen'), SCREEN_W, SCREEN_H);
  platform_keys(document.getElementById('pad'), on_key, PAD_KEYS, { ms: PEEK_MS, can_hold: hold_can, on_hold: hold_set },
    { delay: REPEAT_DELAY_MS, every: REPEAT_EVERY_MS, on_step: arrow_step, on_up: arrow_up });
  platform_file_text(document.getElementById('open-save'), open_old);
  // the tally counts up on the clock, the edge peek slides on it
  platform_frames((now) => { if (cargo_is_end() && end_tally_running(now) === 1) view_redraw(); pan_frame(now); frame(now); });
  ready = true;
  platform_expose(look_state, test_tools());
  document.body.dataset.ready = '1';
}

// The slabs of the place in play as [x, y, what is left] each, where they lie now.
function look_slabs(here) {
  if (game.slot < 0) return [];
  const lv = held.lv[game.slot];
  const out = [];
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] !== FEAT_SLAB) continue;
    out.push([slab_x_now(here.slab, s, lv.feat_x[s]), slab_y_now(here.slab, s, lv.feat_y[s]), here.slab.left[s]]);
  }
  return out;
}

// What the played tests read from the page: the game as it stands, as plain numbers and lists.
function look_state() {
  const here = game_here(game);
  const bare_n = game.slot >= 0 ? held.lv[game.slot].feat_n : 0;
  return {
    x: game.x, y: game.y, facing: game.facing, why: game.last_why, presses: game.presses, moves: game.moves,
    seen: Array.from(here.seen), walked: here.walked, carry: game.carry, bare: Array.from(here.bare.subarray(0, bare_n)), calls: game.calls,
    check: status.check, msg: status.msg_kind,
    hold: Array.from(game.hold.mat), case_open: cargo_is_open(), pods_in_case: game.hold.pod_n,
    pods: Array.from({ length: here.pod.n }, (_, i) => [here.pod.x[i], here.pod.y[i], here.pod.out[i]]),
    slabs: look_slabs(here),
    bay: game.bay.n, exp_n: game.exp_n, report: game.report.kind, pages: game.pages, menu: menu_is_open(), end_case: cargo_is_end(),
    hold_pods: game.hold.pod_n,
    peek: peeking, pan: pan_active(pan) === 1 ? pan_frac(pan, platform_now()) : 0, pan_dir: pan.dir, walk: scene.walk, phase: game.phase, cell: game.cell, cursor: game.cursor, spent: game.spent, days: game.days, level: status.level,
    crossings: game.crossings, rev: Array.from(game.rev), been: Array.from(game.been),
    // the wild Loikas of the place
    cr: Array.from({ length: here.cr_n }, (_, i) => [here.cr_id[i], here.cr_x[i], here.cr_y[i], here.cr_face[i]]),
    // who is named, who is fed today
    named: Array.from({ length: game.night.met_n }, (_, i) => game.night.met_id[i]),
    fed: Array.from({ length: game.night.fed_n }, (_, i) => game.night.fed_id[i]),
    // her pods lying in the place
    hers: Array.from({ length: here.pod.n }, (_, i) => [here.pod.loika[i], here.pod.x[i], here.pod.y[i], here.pod.bx[i], here.pod.by[i]])
      .filter((q) => q[0] >= 0),
    // her pod in the case; a take-her-up confirm waiting
    case_hers: Array.from({ length: game.hold.pod_n }, (_, i) => game.hold.pod_loika[i]).filter((q) => q >= 0), confirm: game.night.confirm,
    seed: rec.seed, places: held.n, saved: (platform_store_get(STORE_KEY) || '').length,
  };
}

// What the stills scripts call on the page.
function test_tools() {
  return {
    // the tally stands at ms into its count
    tally: (ms) => { end_tally_set(ms); view_redraw(); },
    // the day's light passes without an act
    spend: (n) => { game_light_spend(game, n); view_redraw(); },
    // the place's wild Loikas stood where a recording of the reference has them ([id, x, y, face] each), to compare how she is
    // drawn at the reference's own positions
    stand: (list) => {
      game_cr_clear(game);
      for (const c of list) game_cr_face(game, game_cr_add(game, c[0], c[1], c[2], 0, 0, 0), c[3]);
      view_redraw();
    },
  };
}

boot();
