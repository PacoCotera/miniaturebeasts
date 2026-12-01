// Boot, the frame loop and one press: input, then one rule, then what it made to the view. Step 1c: walk one baked place, make the Call, take one find.
import { baked_place_load, baked_walk_load, baked_tiles_load, BAKED_OK } from './store/baked.mjs';
import { walkart_load, WALKART_OK } from './store/walkart.mjs';
import { hudart_load, HUDART_OK } from './store/hudart.mjs';
import { HUD_PIECES } from './data/hud.mjs';
import { level_make } from './store/level.mjs';
import { realm_load, REALM_OK } from './store/realm.mjs';
import { world_new, world_add } from './store/world.mjs';
import { game_new, game_light_spend, game_cr_clear, game_cr_add, game_cr_face } from './state/game.mjs';
import { expedition_start, expedition_press, expedition_status } from './rules/expedition.mjs';
import { seen_far_fill } from './rules/seen.mjs';
import { night_her_cancel } from './rules/night.mjs';   // step 6
import { status_new } from './rules/status.mjs';
import { map_draw } from './render/map.mjs';
import { PHASE_PLACE } from './data/expedition.mjs';
import { WORD_LAND_NAME } from './data/words.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM, KEY_CASE, KEY_BACK } from './input/keys.mjs';
import { holdart_load, HOLDART_OK } from './store/holdart.mjs';   // step 4: the slab and the pods
import { ACT_CASE, FEAT_SLAB } from './data/hold.mjs';
import { cargo_build, cargo_hide, cargo_show, cargo_is_open, cargo_is_end, cargo_open, cargo_open_end, cargo_close, cargo_key } from './ui/cargo.mjs';
import { menu_build, menu_is_open, menu_open, menu_close, menu_key, menu_far, menu_show, menu_hide } from './ui/menu.mjs';   // step 7: the field menu, the end of the expedition
import { end_build, end_case_show, end_case_hide, end_tally_open, end_tally_skip, end_tally_running, end_tally_set, sealed_show, sealed_hide } from './ui/end.mjs';
import { end_can_send, end_seals, end_far, end_run } from './rules/end.mjs';
import { PHASE_SEALED, ACT_BACK, ROW_END, ROW_CASE } from './data/end.mjs';
import { slab_x_now, slab_y_now } from './state/hold.mjs';
import { game_msg_clear } from './state/game.mjs';
import { camera_new, camera_follow } from './render/camera.mjs';
import { world_make, world_draw } from './render/world.mjs';
import { veil_new, veil_make } from './render/veil.mjs';
import { light_load, LIGHT_OK } from './store/light.mjs';   // step 2: the day's light tables
import { light_new, light_set } from './render/light.mjs';
import { daystrip_load, DAYSTRIP_OK } from './store/daystrip.mjs';
import { creatureart_load, CREATUREART_OK } from './store/creatureart.mjs';   // step 5: the wild Loikas
import { creatures_load, CREATURES_OK } from './store/creatures.mjs';
import { screen_build, screen_show, screen_view_changed } from './ui/screen.mjs';
import {
  platform_load, platform_view, platform_image, platform_fetch, platform_fetch_json, platform_screen, platform_keys, platform_frames, platform_expose, platform_now,
} from './platform/browser.mjs';
import {
  APRON, SCREEN_W, SCREEN_H, VIEW_W, VIEW_H, EDGE_M, PLACE_MAX_W, PLACE_MAX_H, TILE, ACT_CONFIRM,
} from './data/walk.mjs';

const BAKED = new URL('../baked/', import.meta.url).href;   // beside src/, whatever the page's own address
// Step 3: the places of seed 1 the game holds, a row of three the first start at cell 196 can cross between (cells 195, 196 and 197), and the realm they stand in.
const PLACE_IDS = ['g7-35-52', 'g7-36-52', 'g7-37-52', 'g7-35-53'];   // step 4: and a fourth, cell 211 south of cell 195, where a slab lies with a pod under it

const game = game_new();
const status = status_new();
const cams = [camera_new(), camera_new(), camera_new(), camera_new()];   // a camera for each place's slot
const loaded = { places: [], worlds: [], set: null, art: null, hud: null, realm: null, strip: null };
const held = world_new(null);   // the places the rules read (store/world.mjs)
const scene = { g: game, lv: null, st: status, veil: veil_new(), hold_art: null };
const far = new Uint8Array((PLACE_MAX_W + 2 * EDGE_M) * (PLACE_MAX_H + 2 * EDGE_M));
let view = null;

// The palette of the place, written where LVGL reads it: blue, green, red, opaque.
function palette_set(rgb) {
  for (let i = 0; i < 256; i++) {
    view.palette[i * 4] = rgb[i * 3 + 2];
    view.palette[i * 4 + 1] = rgb[i * 3 + 1];
    view.palette[i * 4 + 2] = rgb[i * 3];
    view.palette[i * 4 + 3] = 255;
  }
}

// What a press changed goes to the picture and to the words.
function place_redraw() {
  const lv = held.lv[game.slot];
  const world = loaded.worlds[game.slot];
  const cam = cams[game.slot];
  scene.lv = lv;
  light_set(scene.light, status.level);   // step 2: the clock's light for this picture
  seen_far_fill(game, lv, far);
  veil_make(scene.veil, far, lv.grid.w + 2 * EDGE_M, lv.grid.h + 2 * EDGE_M);
  camera_follow(cam, world.pic_w, world.pic_h, game.x + APRON, game.y + APRON);
  world_draw(view.pixels, world, loaded.set, loaded.art, cam, scene);
}

// Is the explorer on the right half of the screen? Then the menu's box stands on the left (the reference puts it on the side away from him).
function pawn_right() {
  if (game.phase !== PHASE_PLACE) return 0;
  return (game.x + APRON) * TILE + (TILE >> 1) - cams[game.slot].x > (SCREEN_W >> 1) ? 1 : 0;
}

function view_redraw() {
  expedition_status(status, game, held);
  if (game.phase === PHASE_SEALED && !cargo_is_open()) {   // step 7: the expedition has ended: its report, the crates of the Bay
    cargo_hide();
    end_case_hide();
    sealed_show(view.pixels, scene.hold_art, game);
    if (menu_is_open()) menu_show(view.pixels, 0, scene.hold_art); else menu_hide();
    screen_view_changed();
    return;
  }
  sealed_hide();
  if (cargo_is_open()) {   // step 4: the Case lies over the world: its face is painted into the same picture, its words on its own labels
    cargo_show(view.pixels, scene.hold_art, loaded.art, game);
    if (cargo_is_end()) end_case_show(view.pixels, game, platform_now(), end_can_send(game) === 1);   // step 7: from End expedition the tally takes the panel
    else end_case_hide();
    menu_hide();
    screen_view_changed();
    return;
  }
  cargo_hide();
  end_case_hide();
  if (game.phase === PHASE_PLACE) place_redraw();
  else map_draw(view.pixels, loaded.realm, game, loaded.art);
  screen_show(status, WORD_LAND_NAME[loaded.realm.land[status.cell]]);
  if (menu_is_open()) menu_show(view.pixels, pawn_right(), scene.hold_art); else menu_hide();
  screen_view_changed();
}

// The menu's keys: the row on the check button is done, back shuts it. End expedition works where the expedition was set out from; away from it the message says where the start lies and the menu stays open.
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

// The Case opened from End expedition: the check button skips the count-up while it counts, then ends the expedition; back goes to the menu again.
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

// One press: the key is an action, the rule answers, what it made goes to the view. The Case (step 4) opens and shuts without spending anything; open, the pad moves its brackets. Step 7: back opens the menu
// (End expedition, the Case), and closes whatever is open.
function on_key(key) {
  const action = keys_action(key);
  if (action === 0 || loaded.worlds.length === 0) return;
  const sealed = game.phase === PHASE_SEALED;
  if (menu_is_open()) menu_press(action);
  else if (cargo_is_end()) end_case_press(action);
  else if (cargo_is_open()) {
    if (action === ACT_CASE || action === ACT_BACK) cargo_close(); else cargo_key(game, action);
  } else if (action === ACT_CASE) cargo_open();
  else if (action === ACT_BACK) menu_open(game, sealed ? 1 : 0);
  else if (!sealed) expedition_press(game, held, action);
  view_redraw();
}

// polish 1: each piece of the top bar and bottom line as an image in the module's memory: { dsc, w, h } in the order of data/hud.mjs.
function hud_images(module) {
  const out = [];
  for (let i = 0; i < HUD_PIECES; i++) out.push({ dsc: platform_image(module, loaded.hud.w[i], loaded.hud.h[i], loaded.hud.bgra[i]), w: loaded.hud.w[i], h: loaded.hud.h[i] });
  return out;
}

// step 2: the day strip's pictures as images in the module's memory (image descriptor handles).
function day_images(module) {
  const make = (p) => platform_image(module, p.w, p.h, p.bgra);
  return { frame: make(loaded.strip.frame), overlay: make(loaded.strip.overlay), strips: loaded.strip.strips.map(make) };
}

function check(err, what) {
  if (err !== BAKED_OK) throw new Error(what + ' is not whole (code ' + err + ')');
}

async function load_files() {
  const walk = baked_walk_load(await platform_fetch_json(BAKED + 'walk.json'));
  check(walk.err, 'the walk table');
  const realm = realm_load(await platform_fetch_json(BAKED + 'realm.json'));
  if (realm.err !== REALM_OK) throw new Error('the realm is not whole (code ' + realm.err + ')');
  loaded.realm = realm.realm;
  held.realm = realm.realm;
  for (let i = 0; i < PLACE_IDS.length; i++) {
    const place = baked_place_load(await platform_fetch_json(BAKED + 'places/' + PLACE_IDS[i] + '.json'));
    check(place.err, 'the baked place ' + PLACE_IDS[i]);
    loaded.places.push(place.place);
    world_add(held, place.place.cell, level_make(place.place.grid, walk.blocked), place.place.type);
  }
  const tiles = baked_tiles_load(await platform_fetch_json(BAKED + 'tiles/ninja-test.json'),
    await platform_fetch(BAKED + 'tiles/ninja-test.atlas48.bin'), await platform_fetch(BAKED + 'tiles/ninja-test.sprites48.bin'));
  check(tiles.err, 'the tile set');
  const art = walkart_load(await platform_fetch_json(BAKED + 'walk-art.json'));
  if (art.err !== WALKART_OK) throw new Error('the walk art is not whole (code ' + art.err + ')');
  const hud = hudart_load(await platform_fetch_json(BAKED + 'hud-art.json'));   // polish 1: the reference's top-bar and bottom-line pieces
  if (hud.err !== HUDART_OK) throw new Error('the HUD art is not whole (code ' + hud.err + ')');
  loaded.hud = hud;
  const hold_art = holdart_load(await platform_fetch_json(BAKED + 'hold-art.json'));   // step 4: the slab and the pods
  if (hold_art.err !== HOLDART_OK) throw new Error('the slab and pod art is not whole (code ' + hold_art.err + ')');
  scene.hold_art = hold_art.art;
  loaded.set = tiles.set;
  loaded.art = art.art;
  const cr_art = creatureart_load(await platform_fetch_json(BAKED + 'creature-art.json'), loaded.art.palette);   // step 5: the wild Loika's pictures (and the colour the palette lacked)
  if (cr_art.err !== CREATUREART_OK) throw new Error('the creature art is not whole (code ' + cr_art.err + ')');
  loaded.art.loika = cr_art.art.loika;
  loaded.art.loika_dusk = cr_art.art.dusk;
  loaded.art.loika_night = cr_art.art.night;
  const cr_rec = await platform_fetch_json(BAKED + 'creatures.json');
  for (let i = 0; i < loaded.places.length; i++) {   // who lives in each place, and what the haunt rules read of it
    const made = creatures_load(loaded.places[i], tiles.set.sprites, cr_rec);
    if (made.err !== CREATURES_OK) throw new Error('the creatures of ' + PLACE_IDS[i] + ' are not whole (code ' + made.err + ')');
    held.lv[i].cw = made.cw;
  }
  const light = light_load(await platform_fetch_json(BAKED + 'light.json'));   // step 2
  if (light.err !== LIGHT_OK) throw new Error('the light tables are not whole (code ' + light.err + ')');
  scene.light = light_new(light.tables);
  const strip = daystrip_load(await platform_fetch_json(BAKED + 'day-strip.json'));
  if (strip.err !== DAYSTRIP_OK) throw new Error('the day strip is not whole (code ' + strip.err + ')');
  loaded.strip = strip;
}

async function boot() {
  const module = await platform_load();
  view = platform_view(module, VIEW_W, VIEW_H);
  await load_files();
  for (let i = 0; i < loaded.places.length; i++) loaded.worlds.push(world_make(loaded.places[i], loaded.set));
  palette_set(loaded.art.palette);
  expedition_start(game, held);
  screen_build(view.image, hud_images(module), day_images(module));
  cargo_build();
  menu_build();
  end_build(hud_images(module));
  view_redraw();
  const frame = platform_screen(module, document.getElementById('screen'), SCREEN_W, SCREEN_H);
  platform_keys(document.getElementById('pad'), on_key, { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM, case: KEY_CASE, back: KEY_BACK });
  platform_frames((now) => { if (cargo_is_end() && end_tally_running(now) === 1) view_redraw(); frame(now); });   // the tally counts up on the clock
  platform_expose(() => ({
    x: game.x, y: game.y, facing: game.facing, why: game.last_why, presses: game.presses, moves: game.moves,
    seen: Array.from(game.seen), walked: game.walked, carry: game.carry, bare: Array.from(game.bare.subarray(0, game.slot >= 0 ? held.lv[game.slot].feat_n : 0)), calls: game.calls,
    check: status.check, msg: status.msg_kind,
    hold: Array.from(game.hold.mat), case_open: cargo_is_open(), pods_in_case: game.hold.pod_n,   // step 4
    pods: Array.from({ length: game.pod.n }, (_, i) => [game.pod.x[i], game.pod.y[i], game.pod.out[i]]),
    slabs: game.slot < 0 ? [] : Array.from({ length: held.lv[game.slot].feat_n }, (_, s) => (held.lv[game.slot].feat_kind[s] === FEAT_SLAB ? [slab_x_now(game.slab, s, held.lv[game.slot].feat_x[s]), slab_y_now(game.slab, s, held.lv[game.slot].feat_y[s]), game.slab.left[s]] : null)).filter((q) => q !== null),
    bay: game.bay.n, exp_n: game.exp_n, report: game.report.kind, pages: game.pages, menu: menu_is_open(), end_case: cargo_is_end(), hold_pods: game.hold.pod_n,
    phase: game.phase, cell: game.cell, cursor: game.cursor, spent: game.spent, days: game.days, level: status.level, crossings: game.crossings, rev: Array.from(game.rev), been: Array.from(game.been),
    cr: Array.from({ length: game.cr_n }, (_, i) => [game.cr_id[i], game.cr_x[i], game.cr_y[i], game.cr_face[i]]),   // step 5: the wild Loikas of the place
    named: Array.from({ length: game.night.met_n }, (_, i) => game.night.met_id[i]), fed: Array.from({ length: game.night.fed_n }, (_, i) => game.night.fed_id[i]),   // step 6: who is named, who is fed today
    hers: Array.from({ length: game.pod.n }, (_, i) => [game.pod.loika[i], game.pod.x[i], game.pod.y[i], game.pod.bx[i], game.pod.by[i]]).filter((q) => q[0] >= 0),   // her pods lying in the place
    case_hers: Array.from({ length: game.hold.pod_n }, (_, i) => game.hold.pod_loika[i]).filter((q) => q >= 0), confirm: game.night.confirm,   // her pod in the case; a take-her-up confirm waiting
  }), {
    tally: (ms) => { end_tally_set(ms); view_redraw(); },   // step 7, for the stills: the tally stands at ms into its count
    spend: (n) => { game_light_spend(game, n); view_redraw(); },   // step 2, for the stills: the day's light passes without an act
    // step 5, for the stills: the place's wild Loikas stood where a recording of the reference has them ([id, x, y, face] each), to compare how she is drawn at the reference's own positions
    stand: (list) => { game_cr_clear(game); for (const c of list) game_cr_face(game, game_cr_add(game, c[0], c[1], c[2], 0, 0, 0), c[3]); view_redraw(); },
  });
  document.body.dataset.ready = '1';
}

boot();
