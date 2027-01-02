// Boot, the frame loop and one press: input, then one rule, then what it made to the view. The game is written to the page's storage after
// every action, taken up again when the page loads, and an old save of his can be opened from a file.
import { CARD_W, CARD_H } from './data/cards.mjs';
import { ACT_REST, ACT_DOCK, ACT_LIFT, MSG_NONE } from './data/codes.mjs';
import { PHASE_PLACE } from './data/expedition.mjs';
import { LOAD_OK, LOAD_ERR_NOT_BAKED, LOAD_ERR_NOT_HELD, LOAD_PART_PLACES } from './data/load.mjs';
import { SAVE_OK, SAVE_ERR_NEWER, SAVE_ERR_RESET } from './data/save-limits.mjs';
import { SAVE_WORDS, WORD_NOT_JSON, WORD_STORED_UNREAD, WORD_OPENED } from './data/save-words.mjs';
import {
  BAR_H, SCREEN_W, SCREEN_H, VIEW_W, VIEW_H, EDGE_M, PLACE_MAX_W, PLACE_MAX_H, TILE, PEEK_MS, REPEAT_DELAY_MS, REPEAT_EVERY_MS,
} from './data/walk.mjs';
import { land_word } from './ui/map-card.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM, KEY_CASE, KEY_BACK } from './input/keys.mjs';
import { name_timer_new, name_timer_tick } from './input/name-timer.mjs';
import { rest_hold } from './main-rest.mjs';
import { pan_new, pan_arm, pan_frac, pan_release, pan_tick, pan_end, pan_active } from './input/pan.mjs';
import { game_new, game_msg_clear, game_set_gait } from './state/game.mjs';
import { end_can_send } from './state/hold.mjs';
import { landmark_pay_load } from './rules/signs-marks.mjs';
import { restore_write } from './state/restore.mjs';
import { conditions_fill } from './rules/conditions.mjs';
import { dock_frozen, dock_carries } from './rules/dock.mjs';
import { calm_told } from './rules/ease.mjs';
import { peek_new, peek_fill } from './rules/peek.mjs';
import { resume_open } from './rules/resume.mjs';
import { seen_far_fill } from './rules/seen.mjs';
import { status_new, status_is_teach } from './rules/status.mjs'; import { way_to_cell } from './rules/idle-way.mjs';
import { codec_write, codec_read } from './store/save/codec.mjs';
import { side_take, side_drop } from './main-side.mjs';
import { seed_pick, record_new } from './main-seed.mjs';
import { open_read } from './convert/open.mjs';
import { leftout_line } from './convert/leftout.mjs';
import { camera_draw } from './rules/camera.mjs';
import { light_set, light_cross_draw } from './render/light.mjs';
import { map_draw } from './render/map.mjs';
import { panview_draw } from './render/panview.mjs';
import { port_of } from './render/blit.mjs';
import { peek_draw } from './render/peek.mjs';
import { cues_over } from './render/cues.mjs';
import { veil_make } from './render/veil.mjs';
import { world_draw, reeds_open } from './render/world.mjs';
import { world_new, world_fill } from './render/world-fill.mjs';
import { card_build, card_show, card_is_up, card_note, card_pass } from './ui/card.mjs';
import { cargo_build, cargo_is_end } from './ui/cargo.mjs';
import { tabs_build } from './ui/case-tabs.mjs';
import { cond_line_build, cond_line_blink } from './ui/cond-line.mjs';
import { end_build, end_tally_running } from './ui/end.mjs';
import { log_build } from './ui/log.mjs';
import { map_ask, map_line_show, map_card_show, map_finding, peek_landmark_line } from './ui/map.mjs';
import { map_hold } from './ui/map-layers.mjs';
import { gift_farther } from './rules/call-next.mjs';
import { screen_build, card_icons_build, screen_show, screen_view_changed, screen_peek, screen_root, screen_chip,
  screen_hide_band, screen_docked } from './ui/screen.mjs';
import {
  platform_load, platform_view, platform_view_palette, platform_screen, platform_keys, platform_frames, platform_now,
  platform_reduced_motion, platform_store_get, platform_store_set, platform_store_remove, platform_say, platform_file_text,
  platform_arrow_held, platform_wall, platform_element, platform_ready, platform_local } from './platform/browser.mjs';
import { platform_image_live } from './platform/image-live.mjs';
import {
  boot_open, boot_build_set, boot_progress, boot_game_on, boot_failed, boot_newer, boot_broken, boot_say, boot_reset_notice, boot_press,
  boot_frame, boot_active,
} from './main-boot.mjs';
import { boxes_build, boxes_show, boxes_up, fx_world } from './main-boxes.mjs';
import { faces_build, faces_show, log_pictures } from './main-faces.mjs';
import {
  fxs, fx_build, fx_before_press, fx_press, fx_before_draw, fx_over, fx_screen, fx_frame, fx_tally, fx_veil, fx_keys_wait, fx_map_look,
} from './main-fx.mjs';
import { corner_build, corner_paint } from './main-corner.mjs';
import { screen_press } from './main-keys.mjs';
import { land_begin, land_ahead, land_key_held } from './main-land.mjs';
import { cross_begin, cross_ahead, cross_gaps, cross_run, cross_pressed } from './main-cross.mjs';
import {
  hud_images, day_images, cover_image, face_images, load_files, sets_fetch, cassettes_open, land_first, build_read, cond_images, card_icons,
  load_failure, load_why, load_stopped,
} from './main-load.mjs';
import { page_boot, page_dock, page_after } from './main-page.mjs';
import { loaded_new, scene_new, play_new, goal_fill_name, status_make, pawn_right, pawn_foot, her_foot } from './main-scene.mjs';
import { wipe_build, wipe_before, wipe_after, wipe_paint } from './main-wipe.mjs';
import { wipe_frame } from './ui/wipe.mjs';
import {
  screen_up, screen_hold, HOLD_NONE, HOLD_PEEK, HOLD_MAP, SCREEN_FIELD, SCREEN_MAP, SCREEN_MENU, SCREEN_LOG, SCREEN_RIDING,
  SCREEN_WATCH, SCREEN_HAUNT, arrow_is_press,
} from './main-screen.mjs';
import { sheets_show, sheets_build } from './main-sheets.mjs';
import { watch_face } from './ui/watch.mjs';
import { world_watch_ground_draw } from './render/world-ground.mjs';
const STORE_KEY = 'mbrw-companion-save-1', NOTE_KEY = 'mbrw-companion-leftout-1';   // the rewrite's own keys (the site's game has others)
const play = play_new(game_new());
const status = status_new();
const world = world_new();   // what the place in play is drawn from (render/world.mjs)
let world_slot = -1;         // the place it holds, -1 for none
const loaded = loaded_new();
let card_live = null;   // the cards' one picture in the module (platform/image-live.mjs)
const peek_items = peek_new();   // what the peek marks: the things still to take in the place in play
const scene = scene_new(play.game, status, fxs.fx);
const name_timer = name_timer_new();   // the place's name in the message line runs out (input/name-timer.mjs)
const pan = pan_new();   // the edge peek: an arrow held against a refused step slides the view that way (input/pan.mjs)
const far = new Uint8Array((PLACE_MAX_W + 2 * EDGE_M) * (PLACE_MAX_H + 2 * EDGE_M));
let view = null;

// The one place in play is drawn from one record, filled again when he comes into another place.
function world_get(slot) {
  if (world_slot !== slot) {
    world_fill(world, loaded.places[slot], loaded.set);
    reeds_open(world, loaded.set, play.held.lv[slot], play.game);   // the reeds clear of what he may take or read
    world_slot = slot;
  }
  return world;
}

// What a press changed goes to the picture and to the words.
function place_redraw() {
  const lv = play.held.lv[play.game.slot];
  const world = world_get(play.game.slot);
  scene.lv = lv;
  scene.realm = loaded.realm;
  light_set(scene.light, status.level, status.part);   // the clock's light for this picture
  seen_far_fill(play.game, lv, far);
  fx_veil(play.game, far, lv.grid.width, lv.grid.height, platform_now());   // the Call's ring lifts the veil behind itself
  veil_make(scene.veil, far, lv.grid.width + 2 * EDGE_M, lv.grid.height + 2 * EDGE_M);
  const cam = camera_draw(play.game, world.pic_w, world.pic_h);
  const out = pan_active(pan) === 1 ? pan_frac(pan, platform_now()) : 0;
  fx_before_draw(play.game, scene, platform_now(), 1 - platform_reduced_motion());
  if (out === 0 && screen_up() === SCREEN_WATCH) world_watch_ground_draw(view.pixels, port_of(view.pixels, cam), world, loaded.set, scene);
  else if (out === 0) {
    light_cross_draw(scene.light, status, view.pixels, (pixels) => world_draw(port_of(pixels, cam), world, loaded.set, loaded.art, scene));
    fx_over(view.pixels, cam, loaded.fxart, platform_now());
    cues_over(view.pixels, loaded, cam, play.game);
  } else light_cross_draw(scene.light, status, view.pixels,
    (to) => panview_draw(to, { world, cam, dir: pan.dir, frac: out }, loaded, scene, play.held));
}

// The peek: the whole place and what is round it in the view, the wind alone on the bottom line.
function peek_redraw() {
  peek_fill(peek_items, play.game, play.held.lv[play.game.slot]);
  peek_draw(view.pixels, play, loaded, peek_items, scene.pieces_art);
  conditions_fill(status.wx, play.game, play.rec.seed, status.part);
  screen_peek(status, peek_landmark_line(loaded, play.game));
}

// The walk or the map in the view, with the screen's words. The map is the start map, the reach view and the menu's Map over a place.
function world_redraw() {
  const over = screen_up();
  goal_fill_name(status, loaded, play.game);
  if (play.game.phase !== PHASE_PLACE || over === SCREEN_MAP) {
    map_draw(view.pixels, loaded, play.game, map_ask(play.game, fx_map_look(platform_now(), 1 - platform_reduced_motion()), status));
  } else place_redraw();
  const land_name = land_word(play.game, loaded.realm.land[status.cell]);
  screen_show(status, land_name, pawn_foot(play, status), boxes_up(over) === 1 || over === SCREEN_MAP ? 0 : 1, her_foot(play, status));
  if (over === SCREEN_MAP) {
    map_line_show();
    map_card_show(loaded, play.game, map_finding() >= 0 ? way_to_cell(play.game, play.game.her.seen_cell[map_finding()]) : 0);
  }
}

function view_redraw() {
  view_paint();
  // An opened save has no camera until its place is drawn, and her page covers that draw: no world then.
  const world = play.game.cam === null ? 0 : fx_world(play, pan_active(pan));
  const look = {
    cam: world !== 0 ? play.game.cam : null, now: platform_now(), motion: 1 - platform_reduced_motion(), scene, art: loaded.art,
  };
  fx_screen(play.game, look, world, status);
  wipe_paint(look.now);
  if (card_live !== null) card_show(card_live.pixels(), loaded.cards, status.docked);   // a card lies over the screen
}

// The watch view lies on the place's own ground, drawn as the walk draws it and nothing more (place_redraw).
function watch_ground() { if (screen_up() === SCREEN_WATCH && watch_face() === 0) place_redraw(); }

function view_paint() {
  status_make(status, play.game, play.held, platform_wall(), platform_now());
  conditions_fill(status.wx, play.game, play.rec.seed, status.part);
  screen_chip(status.docked = dock_frozen(play.game)); screen_docked(0);   // chip "Docked"; the card goes, the end puts it back
  corner_paint(play.game, loaded);
  status.send = end_can_send(play.game);
  const up = screen_up();
  const menu = up === SCREEN_MENU;   // no teaching line under a menu, an open print card, or the map opened from the reach view
  if ((menu || up === SCREEN_MAP || up === SCREEN_HAUNT) && status_is_teach(status) === 1) status.msg_kind = MSG_NONE;
  // the Probe or her page lies over the whole screen (main-faces.mjs)
  if (faces_show(play.game, loaded.realm, status.part, status.docked) === 1) { screen_hide_band(); screen_view_changed(); return; }
  watch_ground();
  // the Log, Riding, the sealed report or the Case lies over the whole screen (main-sheets.mjs)
  if (sheets_show(view.pixels, play.game, scene, loaded, status) === 1) { screen_hide_band(); screen_view_changed(); return; }
  if (play.game.phase === PHASE_PLACE && play.peeking) peek_redraw();
  else world_redraw();
  boxes_show(up, pawn_right(play), scene.hold_art, loaded.art);
  screen_docked(status.docked, dock_carries(play.game)); screen_view_changed();   // seated: the docked card over the dimmed field
}

// The game as it stands as the codec's text: written into the page's storage after every key, and carried by the dock to the Station.
function save_text() {
  restore_write(play.rec, play.game, play.held);
  return codec_write(play.rec);
}
function game_save() { platform_store_set(STORE_KEY, save_text()); }

// A card is up (dusk, night, dawn): any key passes it and is spent on it (the card has no foot saying which key).
function card_key() {
  if (dock_frozen(play.game) === 1) return;   // seated mid-expedition only the Dock control does anything
  card_pass();
  view_redraw();
}

// Does something before the screens take the key? The wait, a failure or a notice (main-boot.mjs); the place peeked at (the other keys
// are consumed); the page's Dock control (the seat, not a walk); a card; a place this arrow may step into that is not in yet (the key
// waits for it, main-land.mjs). Returns 1 when the key is spent.
function key_taken(key, action) {
  if (boot_press(action) === 1) return 1;
  if (!play.ready || play.peeking) return 1;
  if (action === ACT_DOCK || action === ACT_LIFT) { page_dock(action); return 1; }
  if (dock_frozen(play.game) === 1 || card_is_up() === 1) { card_key(); return 1; }
  return land_key_held(key, action);
}

// One press: the key is an action, the rule answers, what it made goes to the view. The Case opens and shuts without spending anything;
// open, the pad moves its brackets. Back opens the menu (End expedition, the Case), and closes whatever is open (main-keys.mjs).
function on_key(key) {
  const action = keys_action(key);
  if (action === 0 || fx_keys_wait(play.game, platform_now()) === 1 || key_taken(key, action) === 1) return;   // keys wait
  pan_release(pan, platform_now());   // another key ends the edge peek (it eases back), then acts as usual
  press_run(action);
}

// The action goes to its rule and what it made to the view. A rest at camp's next slice is such an action too, one a frame (ACT_REST).
function press_run(action) {
  const { spent, days } = play.game;
  const rests = play.game.rest.ends;
  fx_before_press(play.game, far, platform_now());
  wipe_before(play.game);
  screen_press(play.game, play.held, loaded.realm, action);
  if (play.game.cross.slot >= 0) { cross_run().then(game_changed); return; }   // a step into the land beyond the map's edge
  wipe_after(play.game, platform_now(), 1 - platform_reduced_motion());
  fx_press(play.game, play.game.slot >= 0 ? play.held.lv[play.game.slot] : null, platform_now(), 1 - platform_reduced_motion());
  // a rest at camp ended in this press: if the clock crossed into dusk or night, or the night passed, its painting (a walk or a wait
  // raises none; the day's line says it)
  const rested = play.game.rest.ends !== rests && play.game.rest.camp === 1;   // at camp only: a wait away from it raises none
  if (rested) card_note(play.game, play.game.rest.from, days);
  game_changed();
}

// The game changed: it is written, drawn, and the Dock control is set as it stands.
function game_changed() {
  cross_pressed(play); game_save();   // the marks a set-out clears are cleared before the save is written
  land_ahead(); cross_ahead(play);   // the places round the new one, and a land beyond the map's edge in range, are fetched now
  view_redraw();
  page_after(play.game);
}

const hold_can = () => (screen_hold(play) === HOLD_NONE || dock_frozen(play.game) === 1 ? 0 : 1);   // where the screen says, never docked
// The hold of Call begins (1) or ends (0): the map's next layers or the peek; no action, no light; look around reads a Windstep's eight.
function hold_set(on) {
  const hold = screen_hold(play);
  if (hold === HOLD_MAP && on === 1) map_hold();
  play.peeking = on === 1 && hold === HOLD_PEEK ? 1 : 0;
  if (play.peeking === 1) { pan_end(pan); gift_farther(play.game, play.game.world); }   // look around reads a Windstep's or a knoll's eight
  view_redraw();
}

// The place a held arrow waited for is in (main-land.mjs): the arrow is pressed again and the picture drawn.
function land_resume(key) {
  on_key(key);
  view_redraw();
}

// A step of an arrow, the press (mode 0, drawn creeping) or one of its repeats (mode 1, drawn standing). Returns 1 when the walk may
// go on, 0 when it stops: the step was refused (the arrow held against it is the edge peek, the view slides that way: input/pan.mjs),
// or the keys are consumed by the peek. A step across a place's edge goes on walking in the next place. Any other screen takes the
// arrow as a press every time.
function arrow_step(key, mode) {
  if (arrow_is_press() === 1) { on_key(key); return 0; }   // a boot screen or a card takes the arrow as a press
  if (!play.ready || play.peeking || fx_keys_wait(play.game, platform_now()) === 1 || dock_frozen(play.game) === 1) return 0;
  const watch = screen_hold(play) === HOLD_PEEK ? 1 : 0;
  const start = { cell: play.game.cell, x: play.game.x, y: play.game.y, told: calm_told(play.game) };
  if (watch === 1) scene.walk = mode;
  game_set_gait(play.game, mode);   // a tapped arrow creeps, a held arrow's repeat walks: the louder step (rules/ease.mjs)
  on_key(key);
  if (step_stops(start) === 1) return 0;
  return watch === 0 ? 1 : walk_after(key, start);
}

// A step ends a held walk when a card came up, keys wait, or the partner's calm was told for the first time (he reads it).
function step_stops(start) {
  if (card_is_up() === 1 || fx_keys_wait(play.game, platform_now()) === 1) return 1;
  return calm_told(play.game) !== start.told ? 1 : 0;
}

// A held walk after its step goes on while the step moved her; a step that did not is refused, and the held arrow arms the edge peek.
function walk_after(key, start) {
  const game = play.game;
  if (game.phase !== PHASE_PLACE) return 0;
  if (game.cell === start.cell && game.x === start.x && game.y === start.y) {
    pan_arm(pan, key - KEY_UP, game.cell, platform_now());
    return 0;
  }
  return 1;
}

// The arrow comes up: the edge peek it holds eases back.
function arrow_up(key) { if (pan.dir === key - KEY_UP) pan_release(pan, platform_now()); }

// Is the place the edge peek began in still alone in the view?
function pan_here() {
  const up = screen_up();
  const here = play.game.phase === PHASE_PLACE && play.game.cell === pan.cell;
  return here && !dock_frozen(play.game) && !play.peeking && (up === SCREEN_FIELD || up === SCREEN_LOG || up === SCREEN_RIDING) ? 1 : 0;
}

// Each frame while the edge peek is on: its clock, then the view as it stands.
function pan_frame(now) {
  if (pan_active(pan) === 0) return;
  pan_tick(pan, now, platform_arrow_held(pan.dir + KEY_UP), pan_here());
  view_redraw();
}

// A game on a seed's places, started from a record (a new game's record has nothing in it yet). Returns how it ended (main-load.mjs):
// LOAD_OK when it is on, else the failure that stopped it, and nothing has changed.
async function game_begin(seed, record) {
  if (!loaded.seeds.includes(seed)) return load_failure(LOAD_ERR_NOT_BAKED, LOAD_PART_PLACES, 0, '');
  const got = await sets_fetch(loaded, seed, record);   // the Meadows' set and the land in play's, the record's (main-cross.mjs)
  if (got.fail.code !== LOAD_OK) return got.fail;
  const set = got.own;
  // the places the record names and the places a first start offers; the rest come as the walk wants them (main-land.mjs)
  const land = await land_first(set, record);
  if (land.code !== LOAD_OK) return land;
  const side = side_take(record, set.world.realm);   // a game saved before format 17 kept its Log and her met rows beside the save
  const next = game_new();
  if (resume_open(record, next, set.world) !== SAVE_OK) return load_failure(LOAD_ERR_NOT_HELD, LOAD_PART_PLACES, 0, '');
  await cassettes_open(next, seed);   // the realm's cassettes: every kind's set, made from the seed
  play.game = next;
  scene.game = play.game;
  play.held = set.world;
  play.rec = record;
  loaded.realm = play.held.realm;
  loaded.places = set.places;
  loaded.map = set.map;
  world_slot = -1;
  land_begin(set, play, land_resume, cross_gaps);
  cross_begin([got.home, set], { play, scene, loaded, resume: land_resume });
  if (landmark_pay_load(next) > 0 || side === 1) game_save();   // landmarks found before they paid pay once now; saved, with the side keys
  if (side === 1) side_drop();   // written before the two old keys go, so a reload loses nothing
  return got.fail;
}

function game_new_world() {
  const seed = seed_pick();
  return game_begin(seed, record_new(seed));
}

const OPEN_PLAY = 0;
const OPEN_NEWER = 1;
const OPEN_BROKEN = 2;
const OPEN_FAILED = 3;   // a file of the save's seed did not come: the failure screen is up

// The page opens on what this browser kept of the last game, if it reads; else on a new game when none was kept. A save of a newer page, or
// one that cannot be shown, is never touched: the failure screen says so (main-boot.mjs) and a new world starts only when he has chosen it
// twice, the old save copied whole beside. A file of the places that did not come is the failure screen's. Returns OPEN_*.
async function boot_game() {
  const text = platform_store_get(STORE_KEY);
  if (text !== null) {
    const back = codec_read(text);
    if (back.err === SAVE_ERR_NEWER) return OPEN_NEWER;
    if (back.err !== SAVE_OK) return OPEN_BROKEN;
    const fail = await game_begin(back.record.seed, back.record);
    if (load_stopped(fail)) { boot_failed(fail); return OPEN_FAILED; }
    if (fail.code !== LOAD_OK) return OPEN_BROKEN;
    const line = platform_store_get(NOTE_KEY);
    platform_say('leftout', line === null ? '' : line);
    return OPEN_PLAY;
  }
  const fail = await game_new_world();
  if (fail.code !== LOAD_OK) { boot_failed(fail); return OPEN_FAILED; }
  return OPEN_PLAY;
}

// A new game after a save was kept aside (the failure screen's second ✓). Returns how it ended.
async function new_world() {
  platform_store_remove(NOTE_KEY);
  platform_say('leftout', WORD_STORED_UNREAD);
  const fail = await game_new_world();
  if (fail.code === LOAD_OK) await game_start();
  return fail;
}

// A save of his, as the text of the file he picked: the old game's, converted (read-only, the file is never written), or this game's own,
// read as the page reads its stored one. The game is started from it, kept as the page's own game, and one line says what was left out.
async function open_old(text) {
  if (!play.ready || boot_active() === 1) return;
  let old = null;
  try { old = JSON.parse(text); } catch { old = null; }
  if (old === null || typeof old !== 'object') { platform_say('leftout', WORD_NOT_JSON); return; }
  const out = open_read(text, platform_wall());
  if (out.err !== SAVE_OK) {
    platform_say('leftout', SAVE_WORDS[out.err]);
    if (out.err === SAVE_ERR_RESET) boot_reset_notice();   // a version the reference resets: its release notice comes up
    return;
  }
  const fail = await game_begin(out.record.seed, out.record);
  if (fail.code !== LOAD_OK) { platform_say('leftout', load_why(fail)); return; }
  const line = out.own === 1 ? '' : leftout_line(out.record, out.dropped, play.held);   // a save of this game leaves nothing out
  platform_say('leftout', WORD_OPENED + line);
  platform_store_set(NOTE_KEY, WORD_OPENED + line);
  game_changed();
  boot_say(WORD_OPENED + line);   // what was left out, where the reference puts its notice
}

// The pad's buttons and the codes they send.
const PAD_KEYS = {
  up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM, case: KEY_CASE, back: KEY_BACK,
};

let lvgl = null;   // the module, for the pictures the screens are made of
const load_prog = { done: 0 };   // the parts read, for the wait's pips

// The game is on: its screen, its pictures, the keys it takes. Called when a game stands in `game` and the files are read, at the start
// or after a save was kept aside.
async function game_start() {
  platform_view_palette(view.palette, loaded.art.palette);
  const hud = hud_images(lvgl, loaded);
  const cover = cover_image(lvgl, loaded);   // the box over a screen is painted on it (ui/screen.mjs)
  screen_build(view.image, cover.dsc, hud, day_images(lvgl, loaded), corner_build(lvgl, loaded));
  card_icons_build(card_icons(lvgl, loaded));
  fx_build(lvgl, loaded, scene, hud);   // the chips that float, the counters, the mute
  const cond = cond_images(lvgl, loaded, scene);   // the bottom line's right end: the bolts, the fog's and wind's marks, the bolt's yellow
  cond_line_build(screen_root(), cond, cond.yellow);
  const faces = face_images(lvgl, loaded);   // the part-of-day pictures, the Log's sketch
  cargo_build(hud, faces.one);
  boxes_build(cover, hud); wipe_build(cover);   // both paint on the cover
  end_build(hud);
  tabs_build();
  log_build(hud, { ...faces, kind: log_pictures(lvgl, loaded) });   // and the entry picture of each kind with a page
  sheets_build(hud, faces, lvgl, loaded);
  faces_build(lvgl, loaded, scene, hud, faces.two);   // the Probe and her page (the part-of-day pictures of the margin for where she keeps)
  card_live = platform_image_live(lvgl, CARD_W, CARD_H);
  card_build(card_live.dsc);
  view_redraw();
  boot_game_on();
  play.ready = 1;
  land_ahead(); cross_ahead(play);   // a game opens as it changes: land beyond a border in range is fetched now
  await page_boot(play, on_key, game_changed, save_text, () => dock_frozen(play.game));   // switch, Dock, Station; docked taps do nothing
  await tests_open();
  platform_ready();
}

// The played tests' hooks (main-test.mjs) are loaded only on a page served from this machine; the web host's page never fetches them.
async function tests_open() {
  if (platform_local() === 0) return;
  const tests = await import('./main-test.mjs');
  tests.test_expose({ play, status, scene, pan, redraw: view_redraw, store_key: STORE_KEY });
}

// What follows the files: the game's own open (a failure screen when the save is not to be played).
async function boot_after_files() {
  const how = await boot_game();
  if (how === OPEN_FAILED) return;
  if (how === OPEN_NEWER) boot_newer();
  else if (how === OPEN_BROKEN) boot_broken(STORE_KEY);
  else await game_start();
}

// One frame of the game on screen: the rest at camp's next slice, what moves on the clock (the tally, the effects, the Loikas' beats, the
// sweeps, the edge peek, the bottom line's blink, the place's name), and the picture drawn again when one did.
function game_frame(now) {
  const motion = 1 - platform_reduced_motion();
  if (play.game.rest.on === 1) press_run(ACT_REST);
  fx_tally(play.game, now, motion, cargo_is_end());
  const tally = cargo_is_end() === 1 && end_tally_running(now) === 1;
  const swept = wipe_frame(now);
  const moved = tally ? 0
    : fx_frame(play.game, now, motion, fx_world(play, pan_active(pan)), play.game.slot >= 0 ? play.held.lv[play.game.slot] : null);
  if (tally || moved === 1 || swept === 1) view_redraw();
  pan_frame(now);
  cond_line_blink(now, motion);
  if (name_timer_tick(name_timer, play.game.msg_kind, now, play.game.msg_a) === 1) {
    game_msg_clear(play.game);
    view_redraw();
  }
}

async function boot() {
  lvgl = await platform_load();
  view = platform_view(lvgl, VIEW_W, VIEW_H);
  boot_open(lvgl, { new_world });   // the wait is up before any file is read
  const frame = platform_screen(lvgl, platform_element('screen'), SCREEN_W, SCREEN_H);
  platform_keys(platform_element('pad'), on_key, PAD_KEYS, { ms: PEEK_MS, can_hold: hold_can, on_hold: hold_set },
    { delay: REPEAT_DELAY_MS, every: REPEAT_EVERY_MS, on_step: arrow_step, on_up: arrow_up, rest: rest_hold(play, status, on_key) });
  platform_file_text(platform_element('open-save'), open_old);
  // the wait's pips follow the files, the tally counts up on the clock, the edge peek slides on it
  platform_frames((now) => {
    boot_frame(now);
    if (play.ready) game_frame(now); else boot_progress(load_prog);
    frame(now);
  });
  boot_build_set(await build_read());
  const fail = await load_files(loaded, scene, load_prog);
  if (fail.code !== LOAD_OK) { boot_failed(fail); return; }
  await boot_after_files();
}

boot();
