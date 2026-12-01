// Boot, the frame loop and one press: input, then one rule, then what it made to the view. Step 1c: walk one baked place, make the Call, take one find.
import { baked_place_load, baked_walk_load, baked_tiles_load, BAKED_OK } from './store/baked.mjs';
import { walkart_load, WALKART_OK } from './store/walkart.mjs';
import { hudart_load, HUDART_OK } from './store/hudart.mjs';
import { HUD_PIECES } from './data/hud.mjs';
import { level_make } from './store/level.mjs';
import { game_new, game_set_pos, game_set_facing } from './state/game.mjs';
import { walk_arrive } from './rules/walk.mjs';
import { press_action } from './rules/press.mjs';
import { seen_far_fill } from './rules/seen.mjs';
import { status_new, status_fill } from './rules/status.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from './input/keys.mjs';
import { camera_new, camera_follow } from './render/camera.mjs';
import { world_make, world_draw } from './render/world.mjs';
import { veil_new, veil_make } from './render/veil.mjs';
import { screen_build, screen_show, screen_view_changed } from './ui/screen.mjs';
import {
  platform_load, platform_view, platform_image, platform_fetch, platform_fetch_json, platform_screen, platform_keys, platform_frames, platform_expose,
} from './platform/browser.mjs';
import {
  APRON, SCREEN_W, SCREEN_H, VIEW_W, VIEW_H, WALK_START_X, WALK_START_Y, WALK_START_FACING, EDGE_M, PLACE_MAX_W, PLACE_MAX_H,
} from './data/walk.mjs';

const BAKED = new URL('../baked/', import.meta.url).href;   // beside src/, whatever the page's own address
const PLACE_ID = 'g7-45-41';   // seed 1, cell 29: the first start the reference offers on seed 1 (step 1a's baked place)

const game = game_new();
const status = status_new();
const cam = camera_new();
const loaded = { place: null, set: null, art: null, world: null, level: null, hud: null };
const scene = { g: game, lv: null, st: status, veil: veil_new() };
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
function view_redraw() {
  const grid = loaded.level.grid;
  seen_far_fill(game, loaded.level, far);
  veil_make(scene.veil, far, grid.w + 2 * EDGE_M, grid.h + 2 * EDGE_M);
  status_fill(status, game, loaded.level);
  camera_follow(cam, loaded.world.pic_w, loaded.world.pic_h, game.x + APRON, game.y + APRON);
  world_draw(view.pixels, loaded.world, loaded.set, loaded.art, cam, scene);
  screen_show(status, loaded.place.type);
  screen_view_changed();
}

// One press: the key is an action, the rule answers, what it made goes to the view.
function on_key(key) {
  const action = keys_action(key);
  if (action === 0 || loaded.world === null) return;
  press_action(game, loaded.level, action);
  view_redraw();
}

// polish 1: each piece of the top bar and bottom line as an image in the module's memory: { dsc, w, h } in the order of data/hud.mjs.
function hud_images(module) {
  const out = [];
  for (let i = 0; i < HUD_PIECES; i++) out.push({ dsc: platform_image(module, loaded.hud.w[i], loaded.hud.h[i], loaded.hud.bgra[i]), w: loaded.hud.w[i], h: loaded.hud.h[i] });
  return out;
}

function check(err, what) {
  if (err !== BAKED_OK) throw new Error(what + ' is not whole (code ' + err + ')');
}

async function load_files() {
  const place = baked_place_load(await platform_fetch_json(BAKED + 'places/' + PLACE_ID + '.json'));
  check(place.err, 'the baked place');
  const walk = baked_walk_load(await platform_fetch_json(BAKED + 'walk.json'));
  check(walk.err, 'the walk table');
  const tiles = baked_tiles_load(await platform_fetch_json(BAKED + 'tiles/ninja-test.json'),
    await platform_fetch(BAKED + 'tiles/ninja-test.atlas48.bin'), await platform_fetch(BAKED + 'tiles/ninja-test.sprites48.bin'));
  check(tiles.err, 'the tile set');
  const art = walkart_load(await platform_fetch_json(BAKED + 'walk-art.json'));
  if (art.err !== WALKART_OK) throw new Error('the walk art is not whole (code ' + art.err + ')');
  const hud = hudart_load(await platform_fetch_json(BAKED + 'hud-art.json'));   // polish 1: the reference's top-bar and bottom-line pieces
  if (hud.err !== HUDART_OK) throw new Error('the HUD art is not whole (code ' + hud.err + ')');
  loaded.hud = hud;
  loaded.place = place.place;
  loaded.level = level_make(place.place.grid, walk.blocked);
  scene.lv = loaded.level;
  loaded.set = tiles.set;
  loaded.art = art.art;
}

async function boot() {
  const module = await platform_load();
  view = platform_view(module, VIEW_W, VIEW_H);
  await load_files();
  loaded.world = world_make(loaded.place, loaded.set);
  palette_set(loaded.art.palette);
  game_set_pos(game, WALK_START_X, WALK_START_Y);
  game_set_facing(game, WALK_START_FACING);
  walk_arrive(game, loaded.level);
  screen_build(view.image, hud_images(module));
  view_redraw();
  const frame = platform_screen(module, document.getElementById('screen'), SCREEN_W, SCREEN_H);
  platform_keys(document.getElementById('pad'), on_key, { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM });
  platform_frames(frame);
  platform_expose(() => ({
    x: game.x, y: game.y, facing: game.facing, why: game.last_why, presses: game.presses, moves: game.moves,
    seen: Array.from(game.seen), walked: game.walked, carry: game.carry, bare: Array.from(game.bare.subarray(0, loaded.level.feat_n)), calls: game.calls,
    check: status.check, msg: status.msg_kind,
  }));
  document.body.dataset.ready = '1';
}

boot();
