// Boot, the frame loop and one press: input, then one rule, then what it made to the view. The game is written to the page's storage after
// every action, taken up again when the page loads, and an old save of his can be opened from a file.
import { SET_OK } from './store/set.mjs';
import { hud_images, day_images, face_images, load_files, set_fetch, land_first, build_read, cond_images } from './main-load.mjs';
import { land_begin, land_ahead, land_key_held } from './main-land.mjs';
import {
  boot_open, boot_build_set, boot_progress, boot_game_on, boot_failed, boot_newer, boot_broken, boot_say, boot_reset_notice, boot_press, boot_frame, boot_active,
} from './main-boot.mjs';
import { screen_press } from './main-keys.mjs';
import { page_boot, page_sync, page_dock } from './main-page.mjs';
import { game_new, game_msg_clear, game_set_gait } from './state/game.mjs';
import { restore_write } from './state/restore.mjs';
import { resume_open } from './rules/resume.mjs';
import { expedition_status } from './rules/expedition.mjs';
import { seen_far_fill } from './rules/seen.mjs';
import { status_new } from './rules/status.mjs';
import { map_draw } from './render/map.mjs';
import { mapfile_place } from './store/mapfile.mjs';
import { map_is_open, map_size, map_line_show } from './ui/map.mjs';
import { peek_draw } from './render/peek.mjs';
import { PHASE_PLACE, MAP_CELLS } from './data/expedition.mjs';
import { SET_SEEDS } from './data/sets.mjs';
import { WORD_LAND_NAME } from './data/words.mjs';
import { SAVE_WORDS, WORD_NOT_JSON, WORD_NOT_BAKED, WORD_NOT_HELD, WORD_STORED_UNREAD, WORD_OPENED } from './data/save-words.mjs';
import { save_new } from './store/save/record.mjs';
import { save_convert } from './convert/convert.mjs';
import { codec_write, codec_read } from './store/save/codec.mjs';
import { leftout_line } from './convert/leftout.mjs';
import { SAVE_OK, SAVE_ERR_NEWER, SAVE_ERR_RESET, SAVE_REALM_REV, SAVE_BIOME_V } from './data/save-limits.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM, KEY_CASE, KEY_BACK } from './input/keys.mjs';
import { ACT_UP, ACT_RIGHT, ACT_CONFIRM, ACT_DOCK, ACT_LIFT, MSG_NONE, MSG_TEACH_FRUIT } from './data/codes.mjs';
import { dock_frozen } from './rules/dock.mjs';
import { cargo_build, cargo_hide, cargo_show, cargo_is_open, cargo_is_end } from './ui/cargo.mjs';
// The Log, the tabs both faces share, the cards over the screen, the Log's rows kept beside the save
import { log_build, log_show, log_is_open } from './ui/log.mjs';
import { tabs_build } from './ui/case-tabs.mjs';
import { card_build, card_show, card_is_up, card_note, card_pass } from './ui/card.mjs';
import { CARD_W, CARD_H } from './data/cards.mjs';
import { platform_image_live } from './platform/image-live.mjs';
import { book_side_write, book_side_read } from './store/book-side.mjs';
// the field menu, the end of the expedition
import { menu_build, menu_is_open, menu_show, menu_hide } from './ui/menu.mjs';
// The Probe screen and her page (main-faces.mjs), the Loika the menu's first row names, when and where each was met kept beside the save
import { faces_load, faces_build, faces_is_open, faces_show } from './main-faces.mjs';
import { her_side_write, her_side_read } from './store/her-side.mjs';
import { end_build, end_case_show, end_case_hide, end_tally_running, sealed_show, sealed_hide } from './ui/end.mjs';
import { end_can_send } from './rules/end.mjs';
import { PHASE_SEALED } from './data/end.mjs';
import { camera_new, camera_follow } from './render/camera.mjs';
import { world_new, world_fill, world_draw } from './render/world.mjs';
import { pieces_new } from './render/pieces.mjs';
import { veil_new, veil_make } from './render/veil.mjs';
import { light_set } from './render/light.mjs';
import { screen_build, screen_show, screen_view_changed, screen_peek, screen_root, screen_chip } from './ui/screen.mjs';
import { peek_new, peek_fill } from './rules/peek.mjs';
import { conditions_fill } from './rules/conditions.mjs';
import { cond_line_build, cond_line_blink } from './ui/cond-line.mjs';
import {
  platform_load, platform_view, platform_image, platform_screen, platform_keys, platform_frames,
  platform_now, platform_reduced_motion, platform_store_get, platform_store_set, platform_store_remove, platform_say, platform_file_text,
  platform_arrow_held, platform_random,
} from './platform/browser.mjs';
import {
  APRON, BAR_H, SCREEN_W, SCREEN_H, VIEW_W, VIEW_H, EDGE_M, PLACE_MAX_W, PLACE_MAX_H, TILE, PEEK_MS, REPEAT_DELAY_MS, REPEAT_EVERY_MS,
} from './data/walk.mjs';
import { pan_new, pan_arm, pan_frac, pan_release, pan_tick, pan_end, pan_active } from './input/pan.mjs';
import { name_timer_new, name_timer_tick } from './input/name-timer.mjs';
import { panview_draw } from './render/panview.mjs';
import {
  fxs, fx_build, fx_before_press, fx_press, fx_before_draw, fx_over, fx_screen, fx_frame, fx_tally, fx_veil, fx_keys_wait,
} from './main-fx.mjs';   // effects and sounds

const STORE_KEY = 'mbrw-companion-save-1';   // the rewrite's own keys: the game on the same site keeps its saves under others
const NOTE_KEY = 'mbrw-companion-leftout-1';
const BOOK_KEY = 'mbrw-companion-book-1';   // the Log's rows, beside the save (store/book-side.mjs)
const HER_KEY = 'mbrw-companion-her-1';   // when and where each Loika was met, beside the save (store/her-side.mjs)

let game = game_new();
const status = status_new();
let cams = [];
const world = world_new();   // what the place in play is drawn from (render/world.mjs)
let world_slot = -1;         // the place it holds, -1 for none
const loaded = { places: [], map: null, map_place: mapfile_place, mapart: null, set: null, art: null, hud: null, look: null, realm: null, strip: null, blocked: null, seeds: [], faces: null, cards: null };
let card_live = null;   // the cards' one picture in the module (platform/image-live.mjs)
const peek_items = peek_new();   // what the peek marks: the things still to take in the place in play
let held = null;   // the places the rules read (store/set.mjs)
// the save record of the game being played: written from the game after every action, and the home of what the game does not model
let rec = null;
const scene = { g: game, lv: null, st: status, veil: veil_new(), hold_art: null, pieces_art: null, pz: pieces_new(), walk: 0 };   // walk: 1 while the last step was one of a held arrow (the pawn is drawn standing)
scene.fx = fxs.fx;   // the effects' record (render/fx.mjs), its clock and motion are set before each draw
scene.now = 0;
scene.motion = 1;
const name_timer = name_timer_new();   // the place's name in the message line runs out (input/name-timer.mjs)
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
  fx_veil(game, far, lv.grid.w, lv.grid.h, platform_now());   // the Call's ring lifts the veil behind itself
  veil_make(scene.veil, far, lv.grid.w + 2 * EDGE_M, lv.grid.h + 2 * EDGE_M);
  camera_follow(cam, world.pic_w, world.pic_h, game.x + APRON, game.y + APRON);
  const out = pan_active(pan) === 1 ? pan_frac(pan, platform_now()) : 0;
  fx_before_draw(game, scene, platform_now(), 1 - platform_reduced_motion());
  if (out === 0) {
    world_draw(view.pixels, world, loaded.set, loaded.art, cam, scene);
    fx_over(view.pixels, cam, loaded.fxart, platform_now());
  } else panview_draw(view.pixels, world, loaded.set, loaded.art, cam, pan.dir, out, scene, held, loaded.places, loaded.realm, game.slot);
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
  peek_draw(view.pixels, game, held, loaded.places, loaded.set, loaded.realm, loaded.art, loaded.look, peek_items, scene.pieces_art);
  conditions_fill(status.wx, game, rec.seed, status.part);
  screen_peek(status);
}

// The walk or the map in the view, with the screen's words. The map is the start map and the reach view before a place, and the menu's Map
// over a place.
function world_redraw() {
  if (game.phase !== PHASE_PLACE || map_is_open() === 1) map_draw(view.pixels, loaded, game, map_size());
  else place_redraw();
  screen_show(status, WORD_LAND_NAME[loaded.realm.land[status.cell]], pawn_foot(), menu_is_open() || map_is_open() ? 0 : 1);
  if (map_is_open() === 1) map_line_show();
}

// Is the field's view the place alone (no menu, Case, Log, peek or sealed report over it)?
function fx_world() {
  return game.phase === PHASE_PLACE && game.slot >= 0 && peeking === 0 && pan_active(pan) === 0 && !menu_is_open() && !map_is_open() && !log_is_open() && !cargo_is_open() ? 1 : 0;
}

function view_redraw() {
  view_paint();
  fx_screen(game, fx_world() === 1 ? cams[game.slot] : null, platform_now(), 1 - platform_reduced_motion(), fx_world(), status, scene, loaded.art);   // the counters, the chips over a thing taken, the wild one's name tag
  if (card_live !== null) card_show(card_live.pixels(), loaded.cards);   // a card up lies over the whole screen
}

function view_paint() {
  expedition_status(status, game, held);
  conditions_fill(status.wx, game, rec.seed, status.part);
  screen_chip(dock_frozen(game));   // the chip "Docked" in the top bar while the field is frozen
  status.send = end_can_send(game);
  if (menu_is_open() && status.msg_kind === MSG_TEACH_FRUIT) status.msg_kind = MSG_NONE;   // no teaching line under a menu
  if (faces_show(game, loaded.realm, status.part) === 1) { screen_view_changed(); return; }   // the Probe or her page lies over the whole screen (main-faces.mjs)
  if (log_is_open()) {   // the Log: its page is painted into the same picture, its words and pictures on its own objects
    sealed_hide();
    cargo_hide();
    end_case_hide();
    menu_hide();
    log_show(view.pixels, game, loaded.realm.land);
    screen_view_changed();
    return;
  }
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
  platform_store_set(BOOK_KEY, book_side_write(game.book, rec.began));
  platform_store_set(HER_KEY, her_side_write(game.her, rec.began));
}

// A card is up (dusk, night, dawn): the check button passes it, every other key is spent on it.
function card_key(action) {
  if (action !== ACT_CONFIRM) return;
  card_pass();
  view_redraw();
}

// Does something before the screens take the key? The wait, a failure or a notice (main-boot.mjs); the place peeked at (the other keys are consumed); the page's Dock control (the seat, not a walk);
// a card; a place this arrow may step into that is not in yet (the key waits for it, main-land.mjs). Returns 1 when the key is spent.
function key_taken(key, action) {
  if (boot_press(action) === 1) return 1;
  if (!ready || peeking) return 1;
  if (action === ACT_DOCK || action === ACT_LIFT) { page_dock(action); return 1; }
  if (card_is_up() === 1) { card_key(action); return 1; }
  return land_key_held(key, action >= ACT_UP && action <= ACT_RIGHT ? 1 : 0);
}

// One press: the key is an action, the rule answers, what it made goes to the view. The Case opens and shuts without spending anything;
// open, the pad moves its brackets. Back opens the menu (End expedition, the Case), and closes whatever is open (main-keys.mjs).
function on_key(key) {
  const action = keys_action(key);
  if (action === 0 || fx_keys_wait(platform_now()) === 1 || key_taken(key, action) === 1) return;   // a plate lost: keys wait
  pan_release(pan, platform_now());   // another key ends the edge peek (it eases back), then acts as usual
  const spent = game.spent;
  const days = game.days;
  fx_before_press(game, far);
  screen_press(game, held, loaded.realm, action);
  fx_press(game, game.slot >= 0 ? held.lv[game.slot] : null, platform_now(), 1 - platform_reduced_motion());   // its events, through the event-to-effect table
  if (!menu_is_open() && !log_is_open() && !cargo_is_open()) card_note(game, spent, days);   // the clock crossed into dusk or night, or the night passed: its card
  dock_changed();
}

// The game changed: it is written, drawn, and the Dock control is set as it stands.
function dock_changed() {
  game_save();
  land_ahead();   // the places round the new one are fetched now, so the next step finds them
  view_redraw();
  page_sync();
}

// Is a screen of the field's own (the menu, the map, the Case, the Log, the Probe or her page) over the place?
function screen_over() {
  return menu_is_open() || map_is_open() || cargo_is_open() || log_is_open() || faces_is_open() ? 1 : 0;
}

// Call can be held where the field shows the place alone: no menu, no Case, no sealed report, no map.
function hold_can() {
  return ready && boot_active() === 0 && game.phase === PHASE_PLACE && screen_over() === 0 && !card_is_up() && !peeking ? 1 : 0;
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
  if (boot_active() === 1) { on_key(key); return 0; }   // a screen of main-boot.mjs is up: the arrow is a press it refuses
  if (!ready || peeking || fx_keys_wait(platform_now()) === 1) return 0;   // the keys wait after a plate lost
  const watch = hold_can();
  const cell = game.cell;
  const x = game.x;
  const y = game.y;
  if (watch === 1) scene.walk = mode;
  game_set_gait(game, mode);   // a tapped arrow creeps, a held arrow's repeat walks: the louder step (rules/ease.mjs)
  on_key(key);
  if (card_is_up() === 1 || fx_keys_wait(platform_now()) === 1) return 0;   // a card came up, or a plate was lost: the held arrow stops
  if (watch === 0) return 1;
  if (game.phase !== PHASE_PLACE) return 0;
  if (game.cell === cell && game.x === x && game.y === y) { pan_arm(pan, key - KEY_UP, game.cell, platform_now()); return 0; }
  return 1;
}

// The arrow comes up: the edge peek it holds eases back.
function arrow_up(key) { if (pan.dir === key - KEY_UP) pan_release(pan, platform_now()); }

// Is the place the edge peek began in still alone in the view?
function pan_here() {
  return game.phase === PHASE_PLACE && game.cell === pan.cell && !menu_is_open() && !map_is_open() && !cargo_is_open() && !faces_is_open() && !peeking ? 1 : 0;
}

// Each frame while the edge peek is on: its clock, then the view as it stands.
function pan_frame(now) {
  if (pan_active(pan) === 0) return;
  pan_tick(pan, now, platform_arrow_held(pan.dir + KEY_UP), pan_here());
  view_redraw();
}

// A game on a seed's places, started from a record (a new game's record has nothing in it yet). Returns '' when it is on, else the words of
// what stopped it, and nothing has changed.
async function game_begin(seed, record) {
  if (!loaded.seeds.includes(seed)) return WORD_NOT_BAKED;
  const set = await set_fetch(loaded, seed);
  if (set.err !== SET_OK) return WORD_NOT_BAKED;
  await land_first(set, record);   // the places the record names and the places a first start offers; the rest come as the walk wants them (main-land.mjs)
  const next = game_new();
  if (resume_open(record, next, set.world) !== SAVE_OK) return WORD_NOT_HELD;
  const her_text = platform_store_get(HER_KEY);
  if (her_text !== null) her_side_read(her_text, record.began, next.her);   // when and where each Loika was met, kept beside the save
  game = next;
  scene.g = game;
  held = set.world;
  rec = record;
  const book_text = platform_store_get(BOOK_KEY);
  if (book_text !== null) book_side_read(book_text, rec.began, game.book);   // the Log's rows of this game, kept beside the save
  loaded.realm = held.realm;
  loaded.places = set.places;
  loaded.map = set.map;
  world_slot = -1;
  land_begin(set, { game: () => game, key: on_key, redraw: view_redraw });
  cams = Array.from({ length: MAP_CELLS }, camera_new);
  return '';
}

// A new world on a seed the reference's new world picks from (its playtest list, and nowhere else).
async function game_new_world() {
  const seed = SET_SEEDS[Math.floor(platform_random() * SET_SEEDS.length)];
  const why = await game_begin(seed, record_new(seed));
  if (why !== '') throw new Error('the new game does not start: ' + why);
}

function record_new(seed) {
  const record = save_new();
  record.seed = seed;
  record.began = Date.now();
  record.realm_rev = SAVE_REALM_REV;
  record.biome_v = SAVE_BIOME_V;
  return record;
}

const OPEN_PLAY = 0;
const OPEN_NEWER = 1;
const OPEN_BROKEN = 2;

// The page opens on what this browser kept of the last game, if it reads; else on a new game when none was kept. A save of a newer page, or one that cannot be shown, is never touched: the failure screen says
// so (main-boot.mjs) and a new world starts only when he has chosen it twice, the old save copied whole beside. Returns OPEN_*.
async function boot_game() {
  const text = platform_store_get(STORE_KEY);
  if (text !== null) {
    const back = codec_read(text);
    if (back.err === SAVE_ERR_NEWER) return OPEN_NEWER;
    if (back.err !== SAVE_OK || await game_begin(back.record.seed, back.record) !== '') return OPEN_BROKEN;
    const line = platform_store_get(NOTE_KEY);
    platform_say('leftout', line === null ? '' : line);
    return OPEN_PLAY;
  }
  await game_new_world();
  return OPEN_PLAY;
}

// A new game after a save was kept aside (the failure screen's second ✓).
async function new_world() {
  platform_store_remove(NOTE_KEY);
  platform_say('leftout', WORD_STORED_UNREAD);
  await game_new_world();
  await game_start();
}

// An old save of his, as the text of the file he picked: converted (read-only, the file is never written), the game started from it, kept
// as the page's own game, and one line says what was left out.
async function open_old(text) {
  if (!ready || boot_active() === 1) return;
  let old = null;
  try { old = JSON.parse(text); } catch (e) { old = null; }
  if (old === null || typeof old !== 'object') { platform_say('leftout', WORD_NOT_JSON); return; }
  const out = save_convert(old, Date.now());
  if (out.err !== SAVE_OK) {
    platform_say('leftout', SAVE_WORDS[out.err]);
    if (out.err === SAVE_ERR_RESET) boot_reset_notice();   // a version the reference resets: its release notice comes up
    return;
  }
  let why = '';
  try { why = await game_begin(out.record.seed, out.record); } catch (e) { why = e.message; }
  if (why !== '') { platform_say('leftout', why); return; }
  const line = leftout_line(out.record, out.dropped, held);
  platform_say('leftout', WORD_OPENED + line);
  platform_store_set(NOTE_KEY, WORD_OPENED + line);
  dock_changed();
  boot_say(WORD_OPENED + line);   // what was left out, where the reference puts its notice
}

// The pad's buttons and the codes they send.
const PAD_KEYS = {
  up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM, case: KEY_CASE, back: KEY_BACK,
};

let lvgl = null;   // the module, for the pictures the screens are made of
const load_prog = { part: '', done: 0 };

// The game is on: its screen, its pictures, the keys it takes. Called when a game stands in `game` and the files are read, at the start or after a save was kept aside.
async function game_start() {
  palette_set(loaded.art.palette);
  const hud = hud_images(lvgl, loaded);
  screen_build(view.image, hud, day_images(lvgl, loaded));
  fx_build(lvgl, loaded, scene, hud);   // the chips that float, the counters, the mute
  const cond = cond_images(lvgl, loaded, scene);   // the bolts, the fog's mark, the wind's marks and the bolt's yellow, for the bottom line's right end
  cond_line_build(screen_root(), cond, cond.yellow);
  const faces = face_images(lvgl, loaded);   // the part-of-day pictures, the Log's sketch
  cargo_build(hud, faces.one);
  menu_build();
  end_build(hud);
  tabs_build();
  log_build(hud, faces);
  faces_build(lvgl, loaded, scene, hud);   // the Probe and her page
  card_live = platform_image_live(lvgl, CARD_W, CARD_H);
  card_build(card_live.dsc);   // built last: it lies over every other object
  view_redraw();
  boot_game_on();
  ready = true;
  land_ahead();
  await page_boot({ game: () => game, ready: () => (ready ? 1 : 0), changed: dock_changed, key: on_key });   // the switch, the Dock control and, where it is served, the Station
  await tests_open();
  document.body.dataset.ready = '1';
}

// The played tests' hooks (main-test.mjs) are loaded only on a page served from this machine; the web host's page never fetches them.
async function tests_open() {
  if (location.hostname !== '127.0.0.1' && location.hostname !== 'localhost') return;
  const tests = await import('./main-test.mjs');
  tests.test_expose({
    live: () => ({ game, held, rec, status, scene, pan }),
    peeking: () => peeking,
    redraw: view_redraw,
    cam_first: () => { cams[game.slot].ix = -1; },   // the next picture is the camera's first look in this place
    store_key: STORE_KEY,
  });
}

// What follows the files: the game's own open (a failure screen when the save is not to be played).
async function boot_after_files() {
  let how = OPEN_PLAY;
  try { how = await boot_game(); } catch (e) { boot_failed('places', e.message); return; }   // the places of the save's seed did not come
  if (how === OPEN_NEWER) boot_newer();
  else if (how === OPEN_BROKEN) boot_broken(STORE_KEY);
  else await game_start();
}

async function boot() {
  lvgl = await platform_load();
  view = platform_view(lvgl, VIEW_W, VIEW_H);
  boot_open(lvgl, { new_world });   // the wait is up before any file is read
  const frame = platform_screen(lvgl, document.getElementById('screen'), SCREEN_W, SCREEN_H);
  platform_keys(document.getElementById('pad'), on_key, PAD_KEYS, { ms: PEEK_MS, can_hold: hold_can, on_hold: hold_set },
    { delay: REPEAT_DELAY_MS, every: REPEAT_EVERY_MS, on_step: arrow_step, on_up: arrow_up });
  platform_file_text(document.getElementById('open-save'), open_old);
  // the wait's pips follow the files, the tally counts up on the clock, the edge peek slides on it
  platform_frames((now) => {
    boot_frame(now);
    if (ready) {
      fx_tally(game, now, 1 - platform_reduced_motion(), cargo_is_end() ? 1 : 0);
      if (cargo_is_end() && end_tally_running(now) === 1) view_redraw();
      else if (fx_frame(game, now, 1 - platform_reduced_motion(), fx_world()) === 1) view_redraw();
      pan_frame(now);
      cond_line_blink(now, 1 - platform_reduced_motion());
      if (name_timer_tick(name_timer, game.msg_kind, now) === 1) {
        game_msg_clear(game);
        view_redraw();
      }
    } else boot_progress(load_prog);
    frame(now);
  });
  boot_build_set(await build_read());
  try { await load_files(loaded, scene, load_prog); } catch (e) { boot_failed(load_prog.part, e.message); return; }
  try { await faces_load(loaded, scene); } catch (e) { boot_failed('the Probe and her page', e.message); return; }
  await boot_after_files();
}

boot();
